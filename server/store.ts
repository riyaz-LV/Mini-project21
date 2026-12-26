import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type {
  AuditLogRecord,
  BonafideRequest,
  CertificateRecord,
  DatabaseSchema,
  SafeUser,
  UserRecord,
  UserRole,
} from './types.ts';
import { normalizePurpose, normalizeRegisterNo } from './validation.ts';

const DATA_DIR = process.env.VERCEL
  ? path.resolve('/tmp', 'smart_bonafide_data')
  : path.resolve(process.cwd(), 'data');
const STORE_PATH = path.join(DATA_DIR, 'smart_bonafide_store.json');

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

export function toSafeUser(user: UserRecord): SafeUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    department: user.department,
    register_no: user.register_no,
    created_at: user.created_at,
  };
}

function getDemoSeedPassword(role: UserRole): string {
  if (role === 'student') return process.env.DEMO_STUDENT_PASSWORD || 'Student@123';
  if (role === 'incharge') return process.env.DEMO_INCHARGE_PASSWORD || 'Incharge@123';
  return process.env.DEMO_ADMIN_PASSWORD || 'Admin@123';
}

function createInitialStore(): DatabaseSchema {
  const now = new Date('2026-12-20T09:15:00.000Z').toISOString();
  const earlier = new Date('2026-12-10T10:30:00.000Z').toISOString();
  const issuedDate = '2026-12-12';
  const yesterday = new Date('2026-12-22T14:20:00.000Z').toISOString();
  const rejectedDate = new Date('2026-12-16T11:45:00.000Z').toISOString();

  const users: UserRecord[] = [
    {
      id: 1,
      name: 'Arun Kumar S',
      email: 'student@college.edu',
      password_hash: hashPassword(getDemoSeedPassword('student')),
      role: 'student',
      department: 'Computer Science and Engineering',
      register_no: '22CSE045',
      created_at: earlier,
    },
    {
      id: 2,
      name: 'Meena Priyadharshini R',
      email: 'meena.cse@college.edu',
      password_hash: hashPassword(getDemoSeedPassword('student')),
      role: 'student',
      department: 'Computer Science and Engineering',
      register_no: '22CSE018',
      created_at: earlier,
    },
    {
      id: 3,
      name: 'Dr. Kavitha Raman',
      email: 'incharge@college.edu',
      password_hash: hashPassword(getDemoSeedPassword('incharge')),
      role: 'incharge',
      department: 'Computer Science and Engineering',
      register_no: null,
      created_at: earlier,
    },
    {
      id: 4,
      name: 'Mr. Subramanian V',
      email: 'admin@college.edu',
      password_hash: hashPassword(getDemoSeedPassword('admin')),
      role: 'admin',
      department: 'Office of the Principal',
      register_no: null,
      created_at: earlier,
    },
  ];

  const student_profiles = [
    {
      id: 1,
      user_id: 1,
      register_no: '22CSE045',
      full_name: 'Arun Kumar S',
      department: 'Computer Science and Engineering',
      batch_year: '2022-2026',
      semester: 'VII',
      section: 'A',
      guardian_name: 'Suresh Kumar M',
      phone: '9840123456',
      created_at: earlier,
    },
    {
      id: 2,
      user_id: 2,
      register_no: '22CSE018',
      full_name: 'Meena Priyadharshini R',
      department: 'Computer Science and Engineering',
      batch_year: '2022-2026',
      semester: 'VII',
      section: 'A',
      guardian_name: 'Ramesh Babu K',
      phone: '9840654321',
      created_at: earlier,
    },
  ];

  const bonafide_requests: BonafideRequest[] = [
    {
      id: 1,
      request_code: 'REQ-2026-0001',
      student_user_id: 1,
      student_name: 'Arun Kumar S',
      register_no: '22CSE045',
      department: 'Computer Science and Engineering',
      academic_year: '2026-2027',
      purpose: 'Education Loan',
      purpose_normalized: normalizePurpose('Education Loan'),
      letter_details: 'Required for submission to State Bank of India, Anna Nagar Branch for Vidyalakshmi Education Loan renewal.',
      status: 'Issued',
      incharge_remarks: 'Student attendance and academic standing verified.',
      admin_remarks: 'Approved and issued official certificate.',
      incharge_reviewed_by: 'Dr. Kavitha Raman',
      incharge_reviewed_at: '2026-12-11T09:00:00.000Z',
      admin_reviewed_by: 'Mr. Subramanian V',
      admin_reviewed_at: '2026-12-12T10:15:00.000Z',
      error_flags: [],
      created_at: earlier,
      updated_at: '2026-12-12T10:15:00.000Z',
    },
    {
      id: 2,
      request_code: 'REQ-2026-0002',
      student_user_id: 1,
      student_name: 'Arun Kumar S',
      register_no: '22CSE045',
      department: 'Computer Science and Engineering',
      academic_year: '2026-2027',
      purpose: 'Passport Verification',
      purpose_normalized: normalizePurpose('Passport Verification'),
      letter_details: 'Required for fresh passport address verification at Regional Passport Office, Chennai.',
      status: 'Rejected',
      incharge_remarks: 'Please include your current hostel block or residential address confirmation in the letter details and re-apply.',
      admin_remarks: null,
      incharge_reviewed_by: 'Dr. Kavitha Raman',
      incharge_reviewed_at: rejectedDate,
      admin_reviewed_by: null,
      admin_reviewed_at: null,
      error_flags: [],
      created_at: '2026-12-15T08:30:00.000Z',
      updated_at: rejectedDate,
    },
    {
      id: 3,
      request_code: 'REQ-2026-0003',
      student_user_id: 2,
      student_name: 'Meena Priyadharshini R',
      register_no: '22CSE018',
      department: 'Computer Science and Engineering',
      academic_year: '2026-2027',
      purpose: 'Scholarship Application',
      purpose_normalized: normalizePurpose('Scholarship Application'),
      letter_details: 'Needed to upload on the National Scholarship Portal (NSP) for First Graduate Merit Scholarship verification.',
      status: 'Pending Admin',
      incharge_remarks: 'Verified roll record and semester enrollment. Forwarded for issuance.',
      admin_remarks: null,
      incharge_reviewed_by: 'Dr. Kavitha Raman',
      incharge_reviewed_at: yesterday,
      admin_reviewed_by: null,
      admin_reviewed_at: null,
      error_flags: [],
      created_at: now,
      updated_at: yesterday,
    },
    {
      id: 4,
      request_code: 'REQ-2026-0004',
      student_user_id: 1,
      student_name: 'Arun Kumar S',
      register_no: '22CSE045',
      department: 'Computer Science and Engineering',
      academic_year: '2026-2027',
      purpose: 'Internship / Industrial Training',
      purpose_normalized: normalizePurpose('Internship / Industrial Training'),
      letter_details: 'Required by Zoho Corporation HR team for winter software engineering internship onboarding letter.',
      status: 'Pending Incharge',
      incharge_remarks: null,
      admin_remarks: null,
      incharge_reviewed_by: null,
      incharge_reviewed_at: null,
      admin_reviewed_by: null,
      admin_reviewed_at: null,
      error_flags: [],
      created_at: yesterday,
      updated_at: yesterday,
    },
    {
      id: 5,
      request_code: 'REQ-2026-0005',
      student_user_id: 2,
      student_name: 'Meena Priyadharshini R',
      register_no: '22CSE018',
      department: 'Computer Science and Engineering',
      academic_year: '2026-2027',
      purpose: 'Bank Account Opening',
      purpose_normalized: normalizePurpose('Bank Account Opening'),
      letter_details: 'Need certificate for opening a new student savings account near the college campus.',
      status: 'Pending Incharge',
      incharge_remarks: null,
      admin_remarks: null,
      incharge_reviewed_by: null,
      incharge_reviewed_at: null,
      admin_reviewed_by: null,
      admin_reviewed_at: null,
      error_flags: [
        {
          field: 'letter_details',
          severity: 'warning',
          code: 'MISSING_BANK_NAME',
          message: 'Consider naming the bank and branch so the office can address the certificate accurately.',
        },
      ],
      created_at: new Date('2026-12-23T01:10:00.000Z').toISOString(),
      updated_at: new Date('2026-12-23T01:10:00.000Z').toISOString(),
    },
  ];

  const certificates: CertificateRecord[] = [
    {
      id: 1,
      certificate_no: 'SB-2026-CSE-0001',
      request_id: 1,
      student_user_id: 1,
      student_name: 'Arun Kumar S',
      register_no: '22CSE045',
      department: 'Computer Science and Engineering',
      academic_year: '2026-2027',
      purpose: 'Education Loan',
      purpose_normalized: normalizePurpose('Education Loan'),
      issue_date: issuedDate,
      issued_by: 'Mr. Subramanian V',
      status: 'Active',
    },
  ];

  const audit_logs: AuditLogRecord[] = [
    {
      id: 1,
      user_id: 1,
      user_name: 'Arun Kumar S',
      user_role: 'student',
      action: 'APPLICATION_SUBMITTED',
      target_type: 'bonafide_request',
      target_id: 'REQ-2026-0001',
      details: 'Submitted Bonafide request for Education Loan (2026-2027).',
      created_at: earlier,
    },
    {
      id: 2,
      user_id: 3,
      user_name: 'Dr. Kavitha Raman',
      user_role: 'incharge',
      action: 'INCHARGE_APPROVED',
      target_type: 'bonafide_request',
      target_id: 'REQ-2026-0001',
      details: 'Approved and forwarded REQ-2026-0001 to Admin.',
      created_at: '2026-12-11T09:00:00.000Z',
    },
    {
      id: 3,
      user_id: 4,
      user_name: 'Mr. Subramanian V',
      user_role: 'admin',
      action: 'CERTIFICATE_ISSUED',
      target_type: 'certificate',
      target_id: 'SB-2026-CSE-0001',
      details: 'Issued certificate SB-2026-CSE-0001 for 22CSE045 (Education Loan, 2026-2027).',
      created_at: '2026-12-12T10:15:00.000Z',
    },
    {
      id: 4,
      user_id: 3,
      user_name: 'Dr. Kavitha Raman',
      user_role: 'incharge',
      action: 'INCHARGE_REJECTED',
      target_type: 'bonafide_request',
      target_id: 'REQ-2026-0002',
      details: 'Rejected REQ-2026-0002 with remarks regarding residential address details.',
      created_at: rejectedDate,
    },
    {
      id: 5,
      user_id: 3,
      user_name: 'Dr. Kavitha Raman',
      user_role: 'incharge',
      action: 'INCHARGE_APPROVED',
      target_type: 'bonafide_request',
      target_id: 'REQ-2026-0003',
      details: 'Approved and forwarded REQ-2026-0003 (Scholarship Application) to Admin.',
      created_at: yesterday,
    },
  ];

  return {
    users,
    student_profiles,
    bonafide_requests,
    certificates,
    audit_logs,
    meta: {
      nextUserId: 5,
      nextProfileId: 3,
      nextRequestId: 6,
      nextCertificateId: 2,
      nextAuditId: 6,
      duplicateBlockedCount: 0,
    },
  };
}

let cachedDb: DatabaseSchema | null = null;

function ensureDir(): void {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
  } catch {
    // Fallback to in-memory cache if filesystem is unavailable
  }
}

export function getDb(): DatabaseSchema {
  if (cachedDb) return cachedDb;
  ensureDir();
  try {
    if (fs.existsSync(STORE_PATH)) {
      const raw = fs.readFileSync(STORE_PATH, 'utf-8');
      cachedDb = JSON.parse(raw) as DatabaseSchema;
      return cachedDb;
    }
  } catch {
    // Recover cleanly with fresh store if unreadable or corrupted
  }
  cachedDb = createInitialStore();
  saveDb(cachedDb);
  return cachedDb;
}

export function saveDb(db: DatabaseSchema): void {
  cachedDb = db;
  ensureDir();
  try {
    const tmpPath = `${STORE_PATH}.${process.pid}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(db, null, 2), 'utf-8');
    fs.renameSync(tmpPath, STORE_PATH);
  } catch {
    // Keep updated in-memory cache when disk write is unavailable on serverless
  }
}

export function appendAuditLog(
  db: DatabaseSchema,
  entry: Omit<AuditLogRecord, 'id' | 'created_at'>
): void {
  const id = db.meta.nextAuditId++;
  db.audit_logs.unshift({
    id,
    ...entry,
    created_at: new Date().toISOString(),
  });
}

export function hasDuplicateCertificateConstraint(
  db: DatabaseSchema,
  registerNo: string,
  purpose: string,
  academicYear: string
): CertificateRecord | null {
  const regNorm = normalizeRegisterNo(registerNo);
  const purposeNorm = normalizePurpose(purpose);
  return (
    db.certificates.find(
      (c) =>
        c.status === 'Active' &&
        normalizeRegisterNo(c.register_no) === regNorm &&
        c.purpose_normalized === purposeNorm &&
        c.academic_year === academicYear
    ) ?? null
  );
}

export function generateDepartmentCode(department: string): string {
  const map: Record<string, string> = {
    'computer science and engineering': 'CSE',
    'information technology': 'IT',
    'electronics and communication engineering': 'ECE',
    'electrical and electronics engineering': 'EEE',
    'mechanical engineering': 'MECH',
    'civil engineering': 'CIVIL',
    'artificial intelligence and data science': 'AIDS',
  };
  const key = department.trim().toLowerCase();
  return (map[key] ?? department.replace(/[^A-Za-z]/g, '').slice(0, 4).toUpperCase()) || 'GEN';
}
