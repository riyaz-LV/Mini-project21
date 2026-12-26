import crypto from 'crypto';
import express, { type Express, type NextFunction, type Request, type Response } from 'express';
import {
  appendAuditLog,
  generateDepartmentCode,
  getDb,
  hasDuplicateCertificateConstraint,
  hashPassword,
  saveDb,
  toSafeUser,
  verifyPassword,
} from './store.ts';
import type { SafeUser, UserRole } from './types.ts';
import {
  STANDARD_DEPARTMENTS,
  STANDARD_PURPOSES,
  normalizePurpose,
  normalizeRegisterNo,
  validateApplication,
} from './validation.ts';

interface SignedSessionPayload {
  userId: number;
  csrfToken: string;
  iat: number;
  exp: number;
}

const SESSION_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours
const SESSION_SIGNING_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length > 0
    ? process.env.SESSION_SECRET.trim()
    : crypto.randomBytes(32).toString('hex');
const revokedTokens = new Map<string, number>();

interface AuthenticatedRequest extends Request {
  authUser?: SafeUser;
  authToken?: string;
  authTokenExp?: number;
  csrfToken?: string;
}

function pruneRevokedTokens(): void {
  const now = Date.now();
  for (const [token, exp] of revokedTokens.entries()) {
    if (exp < now) revokedTokens.delete(token);
  }
}

function signSessionPayload(payload: SignedSessionPayload): string {
  const body = Buffer.from(JSON.stringify(payload), 'utf-8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SIGNING_SECRET)
    .update(body)
    .digest('base64url');
  return `${body}.${sig}`;
}

function verifySessionToken(token: string): SignedSessionPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  if (!body || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SIGNING_SECRET)
    .update(body)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf-8')) as Partial<SignedSessionPayload>;
    if (
      typeof parsed.userId !== 'number' ||
      typeof parsed.csrfToken !== 'string' ||
      typeof parsed.iat !== 'number' ||
      typeof parsed.exp !== 'number'
    ) {
      return null;
    }
    return parsed as SignedSessionPayload;
  } catch {
    return null;
  }
}

function createSession(userId: number): { token: string; csrfToken: string } {
  const csrfToken = crypto.randomBytes(24).toString('hex');
  const now = Date.now();
  const payload: SignedSessionPayload = {
    userId,
    csrfToken,
    iat: now,
    exp: now + SESSION_TTL_MS,
  };
  return { token: signSessionPayload(payload), csrfToken };
}

function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }
  const token = header.slice('Bearer '.length).trim();
  pruneRevokedTokens();
  if (revokedTokens.has(token)) {
    res.status(401).json({ error: 'Your session has ended. Please sign in again.' });
    return;
  }
  const session = verifySessionToken(token);
  if (!session || session.exp < Date.now()) {
    res.status(401).json({ error: 'Your session has expired. Please sign in again.' });
    return;
  }
  const db = getDb();
  const user = db.users.find((u) => u.id === session.userId);
  if (!user) {
    res.status(401).json({ error: 'User account not found.' });
    return;
  }

  const method = req.method.toUpperCase();
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
    const providedCsrf = req.headers['x-csrf-token'];
    if (typeof providedCsrf !== 'string' || !providedCsrf) {
      res.status(403).json({ error: 'Missing CSRF security token.' });
      return;
    }
    const a = Buffer.from(providedCsrf);
    const b = Buffer.from(session.csrfToken);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      res.status(403).json({ error: 'Invalid CSRF security token.' });
      return;
    }
  }

  req.authUser = toSafeUser(user);
  req.authToken = token;
  req.authTokenExp = session.exp;
  req.csrfToken = session.csrfToken;
  next();
}

function requireRole(...roles: UserRole[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.authUser) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (!roles.includes(req.authUser.role)) {
      res.status(403).json({ error: 'You do not have permission to perform this action.' });
      return;
    }
    next();
  };
}

export function createApiApp(): Express {
  const app = express();

  app.disable('x-powered-by');
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    next();
  });
  app.use(express.json({ limit: '1mb' }));

  // Initialize database on startup
  getDb();

  app.get('/api/health', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store, max-age=0');
    res.json({
      ok: true,
      runtime: process.env.VERCEL ? 'vercel-serverless' : 'node-server',
      sessionSecretConfigured: Boolean(process.env.SESSION_SECRET?.trim()),
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/meta', (_req, res) => {
    res.setHeader('Cache-Control', 'public, max-age=3600, s-maxage=86400');
    res.json({
      collegeName: 'E.G.S. Pillay Engineering College',
      collegeLocation: 'Nagapattinam, Tamil Nadu — Autonomous · Affiliated to Anna University',
      departments: STANDARD_DEPARTMENTS,
      purposes: STANDARD_PURPOSES,
      academicYears: ['2025-2026', '2026-2027', '2027-2028'],
    });
  });

  app.post('/api/auth/login', (req, res) => {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!email || !password) {
      res.status(400).json({ error: 'Please enter both email address and password.' });
      return;
    }

    const db = getDb();
    const user = db.users.find((u) => u.email.toLowerCase() === email);
    if (!user || !verifyPassword(password, user.password_hash)) {
      res.status(401).json({ error: 'Invalid email address or password.' });
      return;
    }

    const { token, csrfToken } = createSession(user.id);
    const profile =
      user.role === 'student'
        ? db.student_profiles.find((p) => p.user_id === user.id) ?? null
        : null;

    appendAuditLog(db, {
      user_id: user.id,
      user_name: user.name,
      user_role: user.role,
      action: 'USER_LOGIN',
      target_type: 'user',
      target_id: String(user.id),
      details: `${user.role} signed in successfully.`,
    });
    saveDb(db);

    res.json({
      token,
      csrfToken,
      user: toSafeUser(user),
      profile,
    });
  });

  app.post('/api/auth/demo-login', (req, res) => {
    const role = req.body?.role;
    const roleEmailMap: Record<string, string> = {
      student: 'student@college.edu',
      incharge: 'incharge@college.edu',
      admin: 'admin@college.edu',
    };
    const email = typeof role === 'string' ? roleEmailMap[role] : undefined;
    if (!email) {
      res.status(400).json({ error: 'Select a valid demo role: student, incharge, or admin.' });
      return;
    }
    const db = getDb();
    const user = db.users.find((u) => u.email.toLowerCase() === email);
    if (!user) {
      res.status(404).json({ error: 'Demo account is not available.' });
      return;
    }

    const { token, csrfToken } = createSession(user.id);
    const profile =
      user.role === 'student'
        ? db.student_profiles.find((p) => p.user_id === user.id) ?? null
        : null;

    appendAuditLog(db, {
      user_id: user.id,
      user_name: user.name,
      user_role: user.role,
      action: 'DEMO_LOGIN',
      target_type: 'user',
      target_id: String(user.id),
      details: `Signed in via demo role access (${user.role}).`,
    });
    saveDb(db);

    res.json({
      token,
      csrfToken,
      user: toSafeUser(user),
      profile,
    });
  });

  app.post('/api/auth/register', (req, res) => {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const registerNo =
      typeof req.body?.register_no === 'string' ? normalizeRegisterNo(req.body.register_no) : '';
    const department =
      typeof req.body?.department === 'string' ? req.body.department.trim() : '';
    const batchYear =
      typeof req.body?.batch_year === 'string' && req.body.batch_year.trim()
        ? req.body.batch_year.trim()
        : '2023-2027';
    const semester =
      typeof req.body?.semester === 'string' && req.body.semester.trim()
        ? req.body.semester.trim()
        : 'V';
    const section =
      typeof req.body?.section === 'string' && req.body.section.trim()
        ? req.body.section.trim().toUpperCase()
        : 'A';
    const guardianName =
      typeof req.body?.guardian_name === 'string' ? req.body.guardian_name.trim() : '';
    const phone = typeof req.body?.phone === 'string' ? req.body.phone.trim() : '';

    if (name.length < 3 || !/^[A-Za-z][A-Za-z\s.'-]{1,80}$/.test(name)) {
      res.status(400).json({ error: 'Enter a valid full name (letters and spaces only).' });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'Enter a valid email address.' });
      return;
    }
    if (password.length < 8) {
      res.status(400).json({ error: 'Password must be at least 8 characters long.' });
      return;
    }
    if (!/^[A-Z0-9]{6,16}$/.test(registerNo)) {
      res
        .status(400)
        .json({ error: 'Register number must be 6–16 letters or digits (e.g., 23CSE072).' });
      return;
    }
    if (!department) {
      res.status(400).json({ error: 'Please select your department.' });
      return;
    }

    const db = getDb();
    if (db.users.some((u) => u.email.toLowerCase() === email)) {
      res.status(409).json({ error: 'An account with this email address already exists.' });
      return;
    }
    if (
      db.student_profiles.some((p) => normalizeRegisterNo(p.register_no) === registerNo) ||
      db.users.some((u) => u.register_no && normalizeRegisterNo(u.register_no) === registerNo)
    ) {
      res.status(409).json({ error: 'This register number is already registered.' });
      return;
    }

    const now = new Date().toISOString();
    const userId = db.meta.nextUserId++;
    const newUser = {
      id: userId,
      name,
      email,
      password_hash: hashPassword(password),
      role: 'student' as UserRole,
      department,
      register_no: registerNo,
      created_at: now,
    };
    const newProfile = {
      id: db.meta.nextProfileId++,
      user_id: userId,
      register_no: registerNo,
      full_name: name,
      department,
      batch_year: batchYear,
      semester,
      section,
      guardian_name: guardianName,
      phone,
      created_at: now,
    };

    db.users.push(newUser);
    db.student_profiles.push(newProfile);
    appendAuditLog(db, {
      user_id: userId,
      user_name: name,
      user_role: 'student',
      action: 'STUDENT_REGISTERED',
      target_type: 'user',
      target_id: String(userId),
      details: `New student registered: ${registerNo} (${department}).`,
    });
    saveDb(db);

    const { token, csrfToken } = createSession(userId);
    res.status(201).json({
      token,
      csrfToken,
      user: toSafeUser(newUser),
      profile: newProfile,
    });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
    const db = getDb();
    const profile =
      req.authUser!.role === 'student'
        ? db.student_profiles.find((p) => p.user_id === req.authUser!.id) ?? null
        : null;
    res.json({
      user: req.authUser,
      profile,
      csrfToken: req.csrfToken,
    });
  });

  app.post('/api/auth/logout', (req, res) => {
    const header = req.headers.authorization;
    if (header && header.startsWith('Bearer ')) {
      const token = header.slice('Bearer '.length).trim();
      const session = verifySessionToken(token);
      if (session) {
        revokedTokens.set(token, session.exp);
        try {
          const db = getDb();
          const user = db.users.find((u) => u.id === session.userId);
          if (user) {
            appendAuditLog(db, {
              user_id: user.id,
              user_name: user.name,
              user_role: user.role,
              action: 'USER_LOGOUT',
              target_type: 'user',
              target_id: String(user.id),
              details: `${user.role} signed out.`,
            });
            saveDb(db);
          }
        } catch {
          // Always let logout succeed cleanly
        }
      }
    }
    res.json({ ok: true });
  });

  app.put('/api/student/profile', requireAuth, requireRole('student'), (req: AuthenticatedRequest, res) => {
    const db = getDb();
    const profile = db.student_profiles.find((p) => p.user_id === req.authUser!.id);
    if (!profile) {
      res.status(404).json({ error: 'Student profile not found.' });
      return;
    }

    const guardianName =
      typeof req.body?.guardian_name === 'string' ? req.body.guardian_name.trim() : profile.guardian_name;
    const phone = typeof req.body?.phone === 'string' ? req.body.phone.trim() : profile.phone;
    const semester =
      typeof req.body?.semester === 'string' && req.body.semester.trim()
        ? req.body.semester.trim()
        : profile.semester;
    const section =
      typeof req.body?.section === 'string' && req.body.section.trim()
        ? req.body.section.trim().toUpperCase()
        : profile.section;

    if (phone && !/^\d{10}$/.test(phone)) {
      res.status(400).json({ error: 'Phone number must be 10 digits.' });
      return;
    }

    profile.guardian_name = guardianName;
    profile.phone = phone;
    profile.semester = semester;
    profile.section = section;
    saveDb(db);

    res.json({ profile });
  });

  app.post('/api/requests/validate', requireAuth, requireRole('student'), (req: AuthenticatedRequest, res) => {
    const db = getDb();
    const profile = db.student_profiles.find((p) => p.user_id === req.authUser!.id) ?? null;

    const result = validateApplication(req.body ?? {}, {
      profile,
      existingCertificates: db.certificates,
      existingRequests: db.bonafide_requests,
    });

    res.json(result);
  });

  app.post('/api/requests', requireAuth, requireRole('student'), (req: AuthenticatedRequest, res) => {
    const db = getDb();
    const profile = db.student_profiles.find((p) => p.user_id === req.authUser!.id) ?? null;

    const payload = {
      student_name: typeof req.body?.student_name === 'string' ? req.body.student_name.trim() : '',
      register_no: typeof req.body?.register_no === 'string' ? normalizeRegisterNo(req.body.register_no) : '',
      department: typeof req.body?.department === 'string' ? req.body.department.trim() : '',
      academic_year: typeof req.body?.academic_year === 'string' ? req.body.academic_year.trim() : '',
      purpose: typeof req.body?.purpose === 'string' ? req.body.purpose.trim() : '',
      letter_details: typeof req.body?.letter_details === 'string' ? req.body.letter_details.trim() : '',
    };

    const validation = validateApplication(payload, {
      profile,
      existingCertificates: db.certificates,
      existingRequests: db.bonafide_requests,
    });

    if (validation.hasDuplicateCertificate) {
      db.meta.duplicateBlockedCount += 1;
      appendAuditLog(db, {
        user_id: req.authUser!.id,
        user_name: req.authUser!.name,
        user_role: 'student',
        action: 'DUPLICATE_BLOCKED_ON_SUBMIT',
        target_type: 'certificate',
        target_id: validation.existingCertificate?.certificate_no ?? 'UNKNOWN',
        details: `Blocked duplicate application for ${payload.register_no} (${payload.purpose}, ${payload.academic_year}).`,
      });
      saveDb(db);
      res.status(409).json({
        error: 'Certificate already issued for this purpose and academic year.',
        validation,
      });
      return;
    }

    if (!validation.valid) {
      res.status(400).json({
        error: validation.errors[0]?.message ?? 'Please fix the highlighted validation errors.',
        validation,
      });
      return;
    }

    const now = new Date().toISOString();
    const id = db.meta.nextRequestId++;
    const requestCode = `REQ-2026-${String(id).padStart(4, '0')}`;
    const newRequest = {
      id,
      request_code: requestCode,
      student_user_id: req.authUser!.id,
      student_name: payload.student_name,
      register_no: payload.register_no,
      department: payload.department,
      academic_year: payload.academic_year,
      purpose: payload.purpose,
      purpose_normalized: normalizePurpose(payload.purpose),
      letter_details: payload.letter_details,
      status: 'Pending Incharge' as const,
      incharge_remarks: null,
      admin_remarks: null,
      incharge_reviewed_by: null,
      incharge_reviewed_at: null,
      admin_reviewed_by: null,
      admin_reviewed_at: null,
      error_flags: validation.warnings,
      created_at: now,
      updated_at: now,
    };

    db.bonafide_requests.unshift(newRequest);
    appendAuditLog(db, {
      user_id: req.authUser!.id,
      user_name: req.authUser!.name,
      user_role: 'student',
      action: 'APPLICATION_SUBMITTED',
      target_type: 'bonafide_request',
      target_id: requestCode,
      details: `Submitted request for ${payload.purpose} (${payload.academic_year}).`,
    });
    saveDb(db);

    res.status(201).json({
      request: newRequest,
      validation,
    });
  });

  app.get('/api/requests', requireAuth, (req: AuthenticatedRequest, res) => {
    const db = getDb();
    const user = req.authUser!;
    const statusFilter = typeof req.query.status === 'string' ? req.query.status.trim() : '';
    const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';

    let rows = db.bonafide_requests.slice();

    if (user.role === 'student') {
      rows = rows.filter((r) => r.student_user_id === user.id);
    } else if (user.role === 'incharge') {
      rows = rows.filter((r) => r.department.toLowerCase() === user.department.toLowerCase());
    }

    if (statusFilter && statusFilter !== 'All') {
      rows = rows.filter((r) => r.status === statusFilter);
    }

    if (search) {
      rows = rows.filter(
        (r) =>
          r.student_name.toLowerCase().includes(search) ||
          r.register_no.toLowerCase().includes(search) ||
          r.purpose.toLowerCase().includes(search) ||
          r.request_code.toLowerCase().includes(search) ||
          r.academic_year.toLowerCase().includes(search)
      );
    }

    const enriched = rows.map((r) => {
      const cert =
        db.certificates.find((c) => c.request_id === r.id) ??
        hasDuplicateCertificateConstraint(db, r.register_no, r.purpose, r.academic_year);
      const profile = db.student_profiles.find((p) => p.user_id === r.student_user_id) ?? null;
      return {
        ...r,
        linked_certificate_no: db.certificates.find((c) => c.request_id === r.id)?.certificate_no ?? null,
        duplicate_certificate_no:
          r.status !== 'Issued' && cert ? cert.certificate_no : null,
        student_profile: profile
          ? {
              batch_year: profile.batch_year,
              semester: profile.semester,
              section: profile.section,
              guardian_name: profile.guardian_name,
              phone: profile.phone,
            }
          : null,
      };
    });

    res.json({ requests: enriched });
  });

  app.post(
    '/api/requests/:id/incharge-decision',
    requireAuth,
    requireRole('incharge'),
    (req: AuthenticatedRequest, res) => {
      const id = Number(req.params.id);
      const decision = req.body?.decision;
      const remarks = typeof req.body?.remarks === 'string' ? req.body.remarks.trim() : '';

      if (decision !== 'approve' && decision !== 'reject') {
        res.status(400).json({ error: 'Decision must be either approve or reject.' });
        return;
      }

      const db = getDb();
      const target = db.bonafide_requests.find((r) => r.id === id);
      if (!target) {
        res.status(404).json({ error: 'Application not found.' });
        return;
      }
      if (target.department.toLowerCase() !== req.authUser!.department.toLowerCase()) {
        res.status(403).json({ error: 'You can only review applications from your assigned department.' });
        return;
      }
      if (target.status !== 'Pending Incharge') {
        res.status(400).json({ error: `Cannot review application in "${target.status}" status.` });
        return;
      }
      if (decision === 'reject' && remarks.length < 5) {
        res.status(400).json({ error: 'Please enter clear rejection remarks (minimum 5 characters).' });
        return;
      }

      const now = new Date().toISOString();
      target.incharge_remarks = remarks || 'Verified student record and forwarded to Admin.';
      target.incharge_reviewed_by = req.authUser!.name;
      target.incharge_reviewed_at = now;
      target.updated_at = now;
      target.status = decision === 'approve' ? 'Pending Admin' : 'Rejected';

      appendAuditLog(db, {
        user_id: req.authUser!.id,
        user_name: req.authUser!.name,
        user_role: 'incharge',
        action: decision === 'approve' ? 'INCHARGE_APPROVED' : 'INCHARGE_REJECTED',
        target_type: 'bonafide_request',
        target_id: target.request_code,
        details:
          decision === 'approve'
            ? `Forwarded ${target.request_code} (${target.register_no}) to Admin.`
            : `Rejected ${target.request_code}: ${target.incharge_remarks}`,
      });
      saveDb(db);

      res.json({ request: target });
    }
  );

  app.post(
    '/api/requests/:id/admin-decision',
    requireAuth,
    requireRole('admin'),
    (req: AuthenticatedRequest, res) => {
      const id = Number(req.params.id);
      const decision = req.body?.decision;
      const remarks = typeof req.body?.remarks === 'string' ? req.body.remarks.trim() : '';

      if (decision !== 'approve' && decision !== 'reject') {
        res.status(400).json({ error: 'Decision must be either approve or reject.' });
        return;
      }

      const db = getDb();
      const target = db.bonafide_requests.find((r) => r.id === id);
      if (!target) {
        res.status(404).json({ error: 'Application not found.' });
        return;
      }
      if (target.status !== 'Pending Admin') {
        res.status(400).json({ error: 'Only applications in "Pending Admin" status can be processed by Admin.' });
        return;
      }

      if (decision === 'reject') {
        if (remarks.length < 5) {
          res.status(400).json({ error: 'Please enter clear rejection remarks (minimum 5 characters).' });
          return;
        }
        const now = new Date().toISOString();
        target.status = 'Rejected';
        target.admin_remarks = remarks;
        target.admin_reviewed_by = req.authUser!.name;
        target.admin_reviewed_at = now;
        target.updated_at = now;

        appendAuditLog(db, {
          user_id: req.authUser!.id,
          user_name: req.authUser!.name,
          user_role: 'admin',
          action: 'ADMIN_REJECTED',
          target_type: 'bonafide_request',
          target_id: target.request_code,
          details: `Rejected ${target.request_code}: ${remarks}`,
        });
        saveDb(db);
        res.json({ request: target, certificate: null });
        return;
      }

      const duplicate = hasDuplicateCertificateConstraint(
        db,
        target.register_no,
        target.purpose,
        target.academic_year
      );
      if (duplicate) {
        db.meta.duplicateBlockedCount += 1;
        appendAuditLog(db, {
          user_id: req.authUser!.id,
          user_name: req.authUser!.name,
          user_role: 'admin',
          action: 'DUPLICATE_BLOCKED_ON_ISSUE',
          target_type: 'certificate',
          target_id: duplicate.certificate_no,
          details: `Prevented duplicate issuance for ${target.register_no} (${target.purpose}, ${target.academic_year}). Existing certificate: ${duplicate.certificate_no}.`,
        });
        saveDb(db);
        res.status(409).json({
          error: 'Certificate already issued for this purpose and academic year.',
          existingCertificate: duplicate,
        });
        return;
      }

      const now = new Date().toISOString();
      const certId = db.meta.nextCertificateId++;
      const deptCode = generateDepartmentCode(target.department);
      const yearPart = target.academic_year.slice(0, 4);
      const certificateNo = `SB-${yearPart}-${deptCode}-${String(certId).padStart(4, '0')}`;

      const newCertificate = {
        id: certId,
        certificate_no: certificateNo,
        request_id: target.id,
        student_user_id: target.student_user_id,
        student_name: target.student_name,
        register_no: normalizeRegisterNo(target.register_no),
        department: target.department,
        academic_year: target.academic_year,
        purpose: target.purpose,
        purpose_normalized: target.purpose_normalized,
        issue_date: now.slice(0, 10),
        issued_by: req.authUser!.name,
        status: 'Active' as const,
      };

      target.status = 'Issued';
      target.admin_remarks = remarks || 'Verified and issued official Bonafide Certificate.';
      target.admin_reviewed_by = req.authUser!.name;
      target.admin_reviewed_at = now;
      target.updated_at = now;

      db.certificates.unshift(newCertificate);
      appendAuditLog(db, {
        user_id: req.authUser!.id,
        user_name: req.authUser!.name,
        user_role: 'admin',
        action: 'CERTIFICATE_ISSUED',
        target_type: 'certificate',
        target_id: certificateNo,
        details: `Issued ${certificateNo} for ${target.register_no} (${target.purpose}, ${target.academic_year}).`,
      });
      saveDb(db);

      res.status(201).json({
        request: target,
        certificate: newCertificate,
      });
    }
  );

  app.get('/api/certificates', requireAuth, (req: AuthenticatedRequest, res) => {
    const db = getDb();
    const user = req.authUser!;
    let certs = db.certificates.slice();

    if (user.role === 'student') {
      certs = certs.filter((c) => c.student_user_id === user.id);
    } else if (user.role === 'incharge') {
      certs = certs.filter((c) => c.department.toLowerCase() === user.department.toLowerCase());
    }

    const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
    if (search) {
      certs = certs.filter(
        (c) =>
          c.certificate_no.toLowerCase().includes(search) ||
          c.student_name.toLowerCase().includes(search) ||
          c.register_no.toLowerCase().includes(search) ||
          c.purpose.toLowerCase().includes(search) ||
          c.academic_year.toLowerCase().includes(search)
      );
    }

    res.json({ certificates: certs });
  });

  app.get('/api/certificates/:certificateNo', requireAuth, (req: AuthenticatedRequest, res) => {
    const db = getDb();
    const cert = db.certificates.find((c) => c.certificate_no === req.params.certificateNo);
    if (!cert) {
      res.status(404).json({ error: 'Certificate not found.' });
      return;
    }

    const user = req.authUser!;
    if (user.role === 'student' && cert.student_user_id !== user.id) {
      res.status(403).json({ error: 'You can only view your own issued certificates.' });
      return;
    }
    if (user.role === 'incharge' && cert.department.toLowerCase() !== user.department.toLowerCase()) {
      res.status(403).json({ error: 'You can only view certificates for your department.' });
      return;
    }

    const linkedRequest = db.bonafide_requests.find((r) => r.id === cert.request_id) ?? null;
    const studentProfile =
      db.student_profiles.find((p) => p.user_id === cert.student_user_id) ?? null;

    res.json({
      certificate: cert,
      request: linkedRequest,
      student_profile: studentProfile,
    });
  });

  app.get('/api/admin/duplicate-check', requireAuth, requireRole('admin', 'incharge'), (req, res) => {
    const registerNo = typeof req.query.register_no === 'string' ? req.query.register_no : '';
    const purpose = typeof req.query.purpose === 'string' ? req.query.purpose : '';
    const academicYear = typeof req.query.academic_year === 'string' ? req.query.academic_year : '';

    if (!registerNo || !purpose || !academicYear) {
      res.status(400).json({ error: 'Register number, purpose, and academic year are required.' });
      return;
    }

    const db = getDb();
    const existing = hasDuplicateCertificateConstraint(db, registerNo, purpose, academicYear);
    res.json({
      isDuplicate: Boolean(existing),
      message: existing
        ? 'Certificate already issued for this purpose and academic year.'
        : 'No previously issued certificate found for this combination.',
      certificate: existing,
    });
  });

  app.get('/api/admin/audit-logs', requireAuth, requireRole('admin'), (_req, res) => {
    const db = getDb();
    res.json({ logs: db.audit_logs.slice(0, 100) });
  });

  app.get('/api/dashboard/summary', requireAuth, (req: AuthenticatedRequest, res) => {
    const db = getDb();
    const user = req.authUser!;

    let requests = db.bonafide_requests;
    let certs = db.certificates;

    if (user.role === 'student') {
      requests = requests.filter((r) => r.student_user_id === user.id);
      certs = certs.filter((c) => c.student_user_id === user.id);
    } else if (user.role === 'incharge') {
      requests = requests.filter((r) => r.department.toLowerCase() === user.department.toLowerCase());
      certs = certs.filter((c) => c.department.toLowerCase() === user.department.toLowerCase());
    }

    const statusCounts = {
      total: requests.length,
      pendingIncharge: requests.filter((r) => r.status === 'Pending Incharge').length,
      pendingAdmin: requests.filter((r) => r.status === 'Pending Admin').length,
      issued: requests.filter((r) => r.status === 'Issued').length,
      rejected: requests.filter((r) => r.status === 'Rejected').length,
      activeCertificates: certs.filter((c) => c.status === 'Active').length,
      duplicatesBlocked: db.meta.duplicateBlockedCount,
      warningsDetected: requests.reduce(
        (sum, r) => sum + r.error_flags.filter((f) => f.severity === 'warning').length,
        0
      ),
    };

    const byDepartmentMap = new Map<string, number>();
    const byPurposeMap = new Map<string, number>();
    for (const r of db.bonafide_requests) {
      byDepartmentMap.set(r.department, (byDepartmentMap.get(r.department) ?? 0) + 1);
      byPurposeMap.set(r.purpose, (byPurposeMap.get(r.purpose) ?? 0) + 1);
    }

    const byDepartment = Array.from(byDepartmentMap.entries())
      .map(([department, count]) => ({ department, count }))
      .sort((a, b) => b.count - a.count);

    const byPurpose = Array.from(byPurposeMap.entries())
      .map(([purpose, count]) => ({ purpose, count }))
      .sort((a, b) => b.count - a.count);

    res.json({
      summary: statusCounts,
      reports:
        user.role === 'admin'
          ? {
              byDepartment,
              byPurpose,
              totalStudents: db.users.filter((u) => u.role === 'student').length,
              totalIncharges: db.users.filter((u) => u.role === 'incharge').length,
            }
          : null,
    });
  });

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    console.error('API error:', err);
    res.status(500).json({ error: 'Internal server error. Please try again.' });
  });

  return app;
}
