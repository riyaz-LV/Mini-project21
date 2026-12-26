import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { type User as FirebaseUser, signInWithPopup, signOut } from 'firebase/auth';
import type {
  AdminReports,
  AuditLogRecord,
  BonafideRequest,
  CertificateKeyRecord,
  CertificateRecord,
  DashboardSummary,
  SafeUser,
  StaffRoleRecord,
  StudentProfile,
  UserRole,
} from '../types';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  OperationType,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
} from './firebase';
import {
  STANDARD_DEPARTMENTS,
  generateDepartmentCode,
  makeDuplicateKey,
  normalizePurpose,
  normalizeRegisterNo,
} from './validation';

function tsToIso(value: unknown): string {
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (typeof value === 'string') return value;
  return new Date().toISOString();
}

function tsToMs(value: unknown): number {
  if (value instanceof Timestamp) return value.toMillis();
  if (typeof value === 'string') {
    const ms = Date.parse(value);
    return Number.isNaN(ms) ? 0 : ms;
  }
  return 0;
}

function randomCode(len = 4): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const arr = new Uint8Array(len);
  crypto.getRandomValues(arr);
  return Array.from(arr, (n) => chars[n % chars.length]).join('');
}

function mapUserProfile(data: Record<string, unknown>, fallbackUid: string): StudentProfile {
  return {
    uid: String(data.uid ?? fallbackUid),
    name: String(data.name ?? 'Student'),
    email: String(data.email ?? ''),
    registerNo: String(data.registerNo ?? ''),
    department: String(data.department ?? STANDARD_DEPARTMENTS[0]),
    batchYear: String(data.batchYear ?? '2023-2027'),
    semester: String(data.semester ?? 'VI'),
    section: String(data.section ?? 'A'),
    guardianName: String(data.guardianName ?? ''),
    phone: String(data.phone ?? ''),
    createdAt: tsToIso(data.createdAt),
    updatedAt: tsToIso(data.updatedAt),
  };
}

function mapRequest(id: string, data: Record<string, unknown>): BonafideRequest {
  return {
    id,
    requestCode: String(data.requestCode ?? id.slice(0, 12).toUpperCase()),
    studentUid: String(data.studentUid ?? ''),
    studentName: String(data.studentName ?? ''),
    registerNo: String(data.registerNo ?? ''),
    department: String(data.department ?? ''),
    academicYear: String(data.academicYear ?? ''),
    purpose: String(data.purpose ?? ''),
    purposeNormalized: String(data.purposeNormalized ?? ''),
    letterDetails: String(data.letterDetails ?? ''),
    status: (data.status as BonafideRequest['status']) ?? 'Pending Incharge',
    inchargeRemarks: String(data.inchargeRemarks ?? ''),
    adminRemarks: String(data.adminRemarks ?? ''),
    inchargeReviewedBy: String(data.inchargeReviewedBy ?? ''),
    inchargeReviewedAt: String(data.inchargeReviewedAt ?? ''),
    adminReviewedBy: String(data.adminReviewedBy ?? ''),
    adminReviewedAt: String(data.adminReviewedAt ?? ''),
    linkedCertificateNo: String(data.linkedCertificateNo ?? ''),
    duplicateKey: String(data.duplicateKey ?? ''),
    errorFlagCodes: Array.isArray(data.errorFlagCodes) ? data.errorFlagCodes.map(String) : [],
    errorFlagMessages: Array.isArray(data.errorFlagMessages) ? data.errorFlagMessages.map(String) : [],
    batchYear: String(data.batchYear ?? ''),
    semester: String(data.semester ?? ''),
    section: String(data.section ?? ''),
    guardianName: String(data.guardianName ?? ''),
    phone: String(data.phone ?? ''),
    createdAt: tsToIso(data.createdAt),
    updatedAt: tsToIso(data.updatedAt),
    createdAtMs: tsToMs(data.createdAt),
  };
}

function mapCertificate(id: string, data: Record<string, unknown>): CertificateRecord {
  return {
    id,
    certificateNo: String(data.certificateNo ?? ''),
    requestId: String(data.requestId ?? ''),
    studentUid: String(data.studentUid ?? ''),
    studentName: String(data.studentName ?? ''),
    registerNo: String(data.registerNo ?? ''),
    department: String(data.department ?? ''),
    academicYear: String(data.academicYear ?? ''),
    purpose: String(data.purpose ?? ''),
    purposeNormalized: String(data.purposeNormalized ?? ''),
    duplicateKey: String(data.duplicateKey ?? ''),
    issueDate: String(data.issueDate ?? ''),
    issuedBy: String(data.issuedBy ?? ''),
    letterDetails: String(data.letterDetails ?? ''),
    batchYear: String(data.batchYear ?? ''),
    semester: String(data.semester ?? ''),
    section: String(data.section ?? ''),
    guardianName: String(data.guardianName ?? ''),
    status: data.status === 'Revoked' ? 'Revoked' : 'Active',
    createdAt: tsToIso(data.createdAt),
    createdAtMs: tsToMs(data.createdAt),
  };
}

function mapAuditLog(id: string, data: Record<string, unknown>): AuditLogRecord {
  return {
    id,
    actorUid: String(data.actorUid ?? ''),
    actorName: String(data.actorName ?? ''),
    actorRole: (data.actorRole as UserRole) ?? 'student',
    action: String(data.action ?? ''),
    targetType: String(data.targetType ?? ''),
    targetId: String(data.targetId ?? ''),
    details: String(data.details ?? ''),
    createdAt: tsToIso(data.createdAt),
    createdAtMs: tsToMs(data.createdAt),
  };
}

export async function signInWithGoogle(): Promise<FirebaseUser> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signOutUser(): Promise<void> {
  await signOut(auth);
}

export async function loadOrCreateUserContext(fbUser: FirebaseUser): Promise<{
  user: SafeUser;
  profile: StudentProfile;
}> {
  const uid = fbUser.uid;
  const userPath = `users/${uid}`;
  let profile: StudentProfile;

  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (snap.exists()) {
      profile = mapUserProfile(snap.data() as Record<string, unknown>, uid);
    } else {
      const cleanName = (fbUser.displayName?.trim() || fbUser.email?.split('@')[0] || 'Student').slice(0, 100);
      const email = (fbUser.email ?? '').slice(0, 150);
      const payload = {
        uid,
        name: cleanName.length >= 2 ? cleanName : 'Student User',
        email,
        registerNo: '',
        department: STANDARD_DEPARTMENTS[0],
        batchYear: '2023-2027',
        semester: 'VI',
        section: 'A',
        guardianName: '',
        phone: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      await setDoc(doc(db, 'users', uid), payload);
      const nowIso = new Date().toISOString();
      profile = {
        uid,
        name: payload.name,
        email,
        registerNo: '',
        department: payload.department,
        batchYear: payload.batchYear,
        semester: payload.semester,
        section: payload.section,
        guardianName: '',
        phone: '',
        createdAt: nowIso,
        updatedAt: nowIso,
      };
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, userPath);
  }

  let actualRole: UserRole = 'student';
  let assignedDept = profile.department;

  if (fbUser.emailVerified && fbUser.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL) {
    actualRole = 'admin';
  } else {
    const rolePath = `staff_roles/${uid}`;
    try {
      const roleSnap = await getDoc(doc(db, 'staff_roles', uid));
      if (roleSnap.exists()) {
        const roleData = roleSnap.data() as Record<string, unknown>;
        if (roleData.role === 'admin') {
          actualRole = 'admin';
        } else if (roleData.role === 'incharge') {
          actualRole = 'incharge';
          if (typeof roleData.department === 'string' && roleData.department.trim()) {
            assignedDept = roleData.department;
          }
        }
      }
    } catch {
      // Non-staff users simply default to student
    }
  }

  return {
    user: {
      uid,
      name: profile.name,
      email: profile.email,
      role: actualRole,
      actualRole,
      department: assignedDept,
      registerNo: profile.registerNo,
      photoURL: fbUser.photoURL,
      createdAt: profile.createdAt,
    },
    profile,
  };
}

export async function updateStudentProfile(
  uid: string,
  updates: {
    name: string;
    registerNo: string;
    department: string;
    batchYear: string;
    semester: string;
    section: string;
    guardianName: string;
    phone: string;
  }
): Promise<StudentProfile> {
  const path = `users/${uid}`;
  const cleanReg = normalizeRegisterNo(updates.registerNo);
  const cleanPhone = updates.phone.replace(/\D/g, '').slice(0, 10);

  if (cleanReg && !/^[A-Z0-9]{6,16}$/.test(cleanReg)) {
    throw new Error('Register number must be 6 to 16 alphanumeric characters (e.g., 22CSE045).');
  }
  if (cleanPhone && !/^\d{10}$/.test(cleanPhone)) {
    throw new Error('Mobile number must be exactly 10 digits.');
  }

  try {
    await updateDoc(doc(db, 'users', uid), {
      name: updates.name.trim().slice(0, 100),
      registerNo: cleanReg,
      department: updates.department.trim().slice(0, 100),
      batchYear: updates.batchYear.trim().slice(0, 20),
      semester: updates.semester.trim().slice(0, 10),
      section: updates.section.trim().toUpperCase().slice(0, 4),
      guardianName: updates.guardianName.trim().slice(0, 100),
      phone: cleanPhone,
      updatedAt: serverTimestamp(),
    });
    const fresh = await getDoc(doc(db, 'users', uid));
    return mapUserProfile(fresh.data() as Record<string, unknown>, uid);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function checkDuplicateCertificateKey(
  registerNo: string,
  purpose: string,
  academicYear: string
): Promise<{
  isDuplicate: boolean;
  message: string;
  keyRecord: CertificateKeyRecord | null;
}> {
  const key = makeDuplicateKey(registerNo, purpose, academicYear);
  if (key.length < 6) {
    return {
      isDuplicate: false,
      message: 'No previously issued certificate found for this combination.',
      keyRecord: null,
    };
  }
  const path = `certificate_keys/${key}`;
  try {
    const snap = await getDoc(doc(db, 'certificate_keys', key));
    if (!snap.exists()) {
      return {
        isDuplicate: false,
        message: 'No previously issued certificate found for this combination.',
        keyRecord: null,
      };
    }
    const d = snap.data() as Record<string, unknown>;
    const keyRecord: CertificateKeyRecord = {
      id: snap.id,
      certificateId: String(d.certificateId ?? ''),
      certificateNo: String(d.certificateNo ?? ''),
      registerNo: String(d.registerNo ?? ''),
      purposeNormalized: String(d.purposeNormalized ?? ''),
      academicYear: String(d.academicYear ?? ''),
      status: d.status === 'Revoked' ? 'Revoked' : 'Active',
    };
    const isDuplicate = keyRecord.status === 'Active';
    return {
      isDuplicate,
      message: isDuplicate
        ? 'Certificate already issued for this purpose and academic year.'
        : 'Previous certificate for this purpose was revoked.',
      keyRecord: isDuplicate ? keyRecord : null,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function listRequests(
  viewRole: UserRole,
  uid: string,
  department: string
): Promise<BonafideRequest[]> {
  const path = 'bonafide_requests';
  try {
    const colRef = collection(db, path);
    const q =
      viewRole === 'admin'
        ? query(colRef, limit(100))
        : viewRole === 'incharge'
          ? query(colRef, where('department', '==', department), limit(100))
          : query(colRef, where('studentUid', '==', uid), limit(100));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapRequest(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => b.createdAtMs - a.createdAtMs);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function listCertificates(
  viewRole: UserRole,
  uid: string,
  department: string
): Promise<CertificateRecord[]> {
  const path = 'certificates';
  try {
    const colRef = collection(db, path);
    const q =
      viewRole === 'admin'
        ? query(colRef, limit(100))
        : viewRole === 'incharge'
          ? query(colRef, where('department', '==', department), limit(100))
          : query(colRef, where('studentUid', '==', uid), limit(100));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapCertificate(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => b.createdAtMs - a.createdAtMs);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function getCertificateById(certificateId: string): Promise<CertificateRecord | null> {
  if (!certificateId) return null;
  const path = `certificates/${certificateId}`;
  try {
    const snap = await getDoc(doc(db, 'certificates', certificateId));
    if (!snap.exists()) return null;
    return mapCertificate(snap.id, snap.data() as Record<string, unknown>);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function getCertificateByNo(
  certificateNo: string,
  cachedCerts: CertificateRecord[],
  viewRole: UserRole,
  uid: string,
  department: string
): Promise<CertificateRecord | null> {
  const hit = cachedCerts.find((c) => c.certificateNo === certificateNo);
  if (hit) return hit;

  const path = 'certificates';
  try {
    const q =
      viewRole === 'admin'
        ? query(collection(db, path), where('certificateNo', '==', certificateNo), limit(1))
        : viewRole === 'incharge'
          ? query(
              collection(db, path),
              where('department', '==', department),
              where('certificateNo', '==', certificateNo),
              limit(1)
            )
          : query(
              collection(db, path),
              where('studentUid', '==', uid),
              where('certificateNo', '==', certificateNo),
              limit(1)
            );
    const snap = await getDocs(q);
    if (snap.empty) return null;
    const d = snap.docs[0];
    return mapCertificate(d.id, d.data() as Record<string, unknown>);
  } catch {
    return null;
  }
}

export async function submitBonafideRequest(params: {
  user: SafeUser;
  profile: StudentProfile;
  studentName: string;
  registerNo: string;
  department: string;
  academicYear: string;
  purpose: string;
  letterDetails: string;
  warningCodes: string[];
  warningMessages: string[];
}): Promise<BonafideRequest> {
  const { user, profile } = params;
  const regNo = normalizeRegisterNo(params.registerNo);
  const purpose = params.purpose.trim().slice(0, 120);
  const purposeNorm = normalizePurpose(purpose);
  const duplicateKey = makeDuplicateKey(regNo, purpose, params.academicYear);
  const yearPart = params.academicYear.slice(0, 4);
  const reqId = `req_${Date.now()}_${randomCode(6).toLowerCase()}`;
  const requestCode = `REQ-${yearPart}-${randomCode(4)}`;
  const logId = `log_${Date.now()}_${randomCode(5).toLowerCase()}`;
  const actorRole: UserRole = user.actualRole;

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'bonafide_requests', reqId), {
      requestCode,
      studentUid: user.uid,
      studentName: params.studentName.trim().slice(0, 100),
      registerNo: regNo,
      department: params.department.trim().slice(0, 100),
      academicYear: params.academicYear.trim(),
      purpose,
      purposeNormalized: purposeNorm,
      letterDetails: params.letterDetails.trim().slice(0, 1000),
      status: 'Pending Incharge',
      inchargeRemarks: '',
      adminRemarks: '',
      inchargeReviewedBy: '',
      inchargeReviewedAt: '',
      adminReviewedBy: '',
      adminReviewedAt: '',
      linkedCertificateNo: '',
      duplicateKey,
      errorFlagCodes: params.warningCodes.slice(0, 10),
      errorFlagMessages: params.warningMessages.slice(0, 10).map((m) => m.slice(0, 240)),
      batchYear: profile.batchYear.slice(0, 20),
      semester: profile.semester.slice(0, 10),
      section: profile.section.slice(0, 4),
      guardianName: profile.guardianName.slice(0, 100),
      phone: profile.phone.slice(0, 15),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'audit_logs', logId), {
      actorUid: user.uid,
      actorName: user.name.slice(0, 100),
      actorRole,
      action: 'APPLICATION_SUBMITTED',
      targetType: 'bonafide_request',
      targetId: requestCode,
      details: `Submitted request for ${purpose} (${params.academicYear}) - ${regNo}.`.slice(0, 500),
      createdAt: serverTimestamp(),
    });

    await batch.commit();
    const nowIso = new Date().toISOString();
    return {
      id: reqId,
      requestCode,
      studentUid: user.uid,
      studentName: params.studentName.trim(),
      registerNo: regNo,
      department: params.department.trim(),
      academicYear: params.academicYear.trim(),
      purpose,
      purposeNormalized: purposeNorm,
      letterDetails: params.letterDetails.trim(),
      status: 'Pending Incharge',
      inchargeRemarks: '',
      adminRemarks: '',
      inchargeReviewedBy: '',
      inchargeReviewedAt: '',
      adminReviewedBy: '',
      adminReviewedAt: '',
      linkedCertificateNo: '',
      duplicateKey,
      errorFlagCodes: params.warningCodes.slice(0, 10),
      errorFlagMessages: params.warningMessages.slice(0, 10),
      batchYear: profile.batchYear,
      semester: profile.semester,
      section: profile.section,
      guardianName: profile.guardianName,
      phone: profile.phone,
      createdAt: nowIso,
      updatedAt: nowIso,
      createdAtMs: Date.now(),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `bonafide_requests/${reqId}`);
  }
}

export async function logDuplicateBlocked(
  user: SafeUser,
  registerNo: string,
  purpose: string,
  academicYear: string,
  existingCertNo: string
): Promise<void> {
  const logId = `log_${Date.now()}_${randomCode(5).toLowerCase()}`;
  try {
    await setDoc(doc(db, 'audit_logs', logId), {
      actorUid: user.uid,
      actorName: user.name.slice(0, 100),
      actorRole: user.actualRole,
      action: 'DUPLICATE_BLOCKED_ON_SUBMIT',
      targetType: 'certificate',
      targetId: existingCertNo.slice(0, 128),
      details: `Blocked duplicate request for ${registerNo} (${purpose}, ${academicYear}).`.slice(0, 500),
      createdAt: serverTimestamp(),
    });
  } catch {
    // Non-blocking audit log
  }
}

export async function reviewRequestAsIncharge(
  req: BonafideRequest,
  decision: 'approve' | 'reject',
  remarks: string,
  reviewer: SafeUser
): Promise<void> {
  const cleanRemarks = remarks.trim().slice(0, 500);
  if (decision === 'reject' && cleanRemarks.length < 5) {
    throw new Error('Please enter clear rejection remarks (minimum 5 characters).');
  }
  const nextStatus = decision === 'approve' ? 'Pending Admin' : 'Rejected';
  const finalRemarks = cleanRemarks || 'Verified student record and forwarded to Admin.';
  const nowIso = new Date().toISOString();
  const logId = `log_${Date.now()}_${randomCode(5).toLowerCase()}`;

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'bonafide_requests', req.id), {
      status: nextStatus,
      inchargeRemarks: finalRemarks,
      inchargeReviewedBy: reviewer.name.slice(0, 100),
      inchargeReviewedAt: nowIso,
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'audit_logs', logId), {
      actorUid: reviewer.uid,
      actorName: reviewer.name.slice(0, 100),
      actorRole: reviewer.actualRole === 'admin' ? 'admin' : 'incharge',
      action: decision === 'approve' ? 'INCHARGE_APPROVED' : 'INCHARGE_REJECTED',
      targetType: 'bonafide_request',
      targetId: req.requestCode,
      details:
        decision === 'approve'
          ? `Forwarded ${req.requestCode} (${req.registerNo}) to Admin.`.slice(0, 500)
          : `Rejected ${req.requestCode}: ${finalRemarks}`.slice(0, 500),
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `bonafide_requests/${req.id}`);
  }
}

export async function reviewRequestAsAdmin(
  req: BonafideRequest,
  decision: 'approve' | 'reject',
  remarks: string,
  reviewer: SafeUser
): Promise<{ certificate: CertificateRecord | null }> {
  const cleanRemarks = remarks.trim().slice(0, 500);
  const nowIso = new Date().toISOString();
  const logId = `log_${Date.now()}_${randomCode(5).toLowerCase()}`;

  if (decision === 'reject') {
    if (cleanRemarks.length < 5) {
      throw new Error('Please enter clear rejection remarks (minimum 5 characters).');
    }
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'bonafide_requests', req.id), {
        status: 'Rejected',
        adminRemarks: cleanRemarks,
        adminReviewedBy: reviewer.name.slice(0, 100),
        adminReviewedAt: nowIso,
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'audit_logs', logId), {
        actorUid: reviewer.uid,
        actorName: reviewer.name.slice(0, 100),
        actorRole: 'admin',
        action: 'ADMIN_REJECTED',
        targetType: 'bonafide_request',
        targetId: req.requestCode,
        details: `Rejected ${req.requestCode}: ${cleanRemarks}`.slice(0, 500),
        createdAt: serverTimestamp(),
      });
      await batch.commit();
      return { certificate: null };
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `bonafide_requests/${req.id}`);
    }
  }

  // Check duplicate key first so user gets exact friendly message
  const dup = await checkDuplicateCertificateKey(req.registerNo, req.purpose, req.academicYear);
  if (dup.isDuplicate) {
    await logDuplicateBlocked(
      reviewer,
      req.registerNo,
      req.purpose,
      req.academicYear,
      dup.keyRecord?.certificateNo ?? 'EXISTING'
    );
    throw new Error('Certificate already issued for this purpose and academic year.');
  }

  const deptCode = generateDepartmentCode(req.department);
  const yearPart = req.academicYear.slice(0, 4);
  const certId = `cert_${Date.now()}_${randomCode(6).toLowerCase()}`;
  const certificateNo = `SB-${yearPart}-${deptCode}-${randomCode(4)}`;
  const issueDate = nowIso.slice(0, 10);
  const finalRemarks = cleanRemarks || 'Verified and issued official Bonafide Certificate.';

  try {
    const batch = writeBatch(db);
    // Atomic uniqueness lock doc (fails if duplicate exists!)
    batch.set(doc(db, 'certificate_keys', req.duplicateKey), {
      certificateId: certId,
      certificateNo,
      registerNo: req.registerNo,
      purposeNormalized: req.purposeNormalized,
      academicYear: req.academicYear,
      status: 'Active',
      createdAt: serverTimestamp(),
    });
    // Certificate record
    batch.set(doc(db, 'certificates', certId), {
      certificateNo,
      requestId: req.id,
      studentUid: req.studentUid,
      studentName: req.studentName,
      registerNo: req.registerNo,
      department: req.department,
      academicYear: req.academicYear,
      purpose: req.purpose,
      purposeNormalized: req.purposeNormalized,
      duplicateKey: req.duplicateKey,
      issueDate,
      issuedBy: reviewer.name.slice(0, 100),
      letterDetails: req.letterDetails.slice(0, 1000),
      batchYear: req.batchYear,
      semester: req.semester,
      section: req.section,
      guardianName: req.guardianName,
      status: 'Active',
      createdAt: serverTimestamp(),
    });
    // Update request status to Issued
    batch.update(doc(db, 'bonafide_requests', req.id), {
      status: 'Issued',
      adminRemarks: finalRemarks,
      adminReviewedBy: reviewer.name.slice(0, 100),
      adminReviewedAt: nowIso,
      linkedCertificateNo: certificateNo,
      updatedAt: serverTimestamp(),
    });
    // Immutable audit trail
    batch.set(doc(db, 'audit_logs', logId), {
      actorUid: reviewer.uid,
      actorName: reviewer.name.slice(0, 100),
      actorRole: 'admin',
      action: 'CERTIFICATE_ISSUED',
      targetType: 'certificate',
      targetId: certificateNo,
      details: `Issued ${certificateNo} for ${req.registerNo} (${req.purpose}, ${req.academicYear}).`.slice(0, 500),
      createdAt: serverTimestamp(),
    });

    await batch.commit();

    return {
      certificate: {
        id: certId,
        certificateNo,
        requestId: req.id,
        studentUid: req.studentUid,
        studentName: req.studentName,
        registerNo: req.registerNo,
        department: req.department,
        academicYear: req.academicYear,
        purpose: req.purpose,
        purposeNormalized: req.purposeNormalized,
        duplicateKey: req.duplicateKey,
        issueDate,
        issuedBy: reviewer.name,
        letterDetails: req.letterDetails,
        batchYear: req.batchYear,
        semester: req.semester,
        section: req.section,
        guardianName: req.guardianName,
        status: 'Active',
        createdAt: nowIso,
        createdAtMs: Date.now(),
      },
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `certificates/${certId}`);
  }
}

export async function listAuditLogs(): Promise<AuditLogRecord[]> {
  const path = 'audit_logs';
  try {
    const snap = await getDocs(query(collection(db, path), limit(100)));
    return snap.docs
      .map((d) => mapAuditLog(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => b.createdAtMs - a.createdAtMs);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function listAllUsers(): Promise<StudentProfile[]> {
  const path = 'users';
  try {
    const snap = await getDocs(query(collection(db, path), limit(100)));
    return snap.docs.map((d) => mapUserProfile(d.data() as Record<string, unknown>, d.id));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function listStaffRoles(): Promise<StaffRoleRecord[]> {
  const path = 'staff_roles';
  try {
    const snap = await getDocs(query(collection(db, path), limit(100)));
    return snap.docs.map((d) => {
      const r = d.data() as Record<string, unknown>;
      return {
        uid: String(r.uid ?? d.id),
        role: r.role === 'admin' ? 'admin' : 'incharge',
        department: String(r.department ?? STANDARD_DEPARTMENTS[0]),
        displayName: String(r.displayName ?? ''),
        email: String(r.email ?? ''),
        assignedBy: String(r.assignedBy ?? ''),
        createdAt: tsToIso(r.createdAt),
        updatedAt: tsToIso(r.updatedAt),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function assignStaffRole(params: {
  targetUid: string;
  role: 'incharge' | 'admin';
  department: string;
  displayName: string;
  email: string;
  adminUser: SafeUser;
}): Promise<void> {
  const path = `staff_roles/${params.targetUid}`;
  try {
    const existingSnap = await getDoc(doc(db, 'staff_roles', params.targetUid));
    if (existingSnap.exists()) {
      await updateDoc(doc(db, 'staff_roles', params.targetUid), {
        role: params.role,
        department: params.department.slice(0, 100),
        displayName: params.displayName.slice(0, 100),
        email: params.email.slice(0, 150),
        assignedBy: params.adminUser.uid,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'staff_roles', params.targetUid), {
        uid: params.targetUid,
        role: params.role,
        department: params.department.slice(0, 100),
        displayName: params.displayName.slice(0, 100),
        email: params.email.slice(0, 150),
        assignedBy: params.adminUser.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function removeStaffRole(targetUid: string): Promise<void> {
  const path = `staff_roles/${targetUid}`;
  try {
    await deleteDoc(doc(db, 'staff_roles', targetUid));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export function computeSummaryAndReports(
  requests: BonafideRequest[],
  certificates: CertificateRecord[],
  auditLogs: AuditLogRecord[],
  usersCount: number,
  staffCount: number,
  isAdmin: boolean
): { summary: DashboardSummary; reports: AdminReports | null } {
  const duplicatesBlocked = auditLogs.filter((l) => l.action.includes('DUPLICATE_BLOCKED')).length;
  const summary: DashboardSummary = {
    total: requests.length,
    pendingIncharge: requests.filter((r) => r.status === 'Pending Incharge').length,
    pendingAdmin: requests.filter((r) => r.status === 'Pending Admin').length,
    issued: requests.filter((r) => r.status === 'Issued').length,
    rejected: requests.filter((r) => r.status === 'Rejected').length,
    activeCertificates: certificates.filter((c) => c.status === 'Active').length,
    duplicatesBlocked,
    warningsDetected: requests.reduce((sum, r) => sum + r.errorFlagCodes.length, 0),
  };

  if (!isAdmin) return { summary, reports: null };

  const deptMap = new Map<string, number>();
  const purposeMap = new Map<string, number>();
  for (const r of requests) {
    deptMap.set(r.department, (deptMap.get(r.department) ?? 0) + 1);
    purposeMap.set(r.purpose, (purposeMap.get(r.purpose) ?? 0) + 1);
  }

  return {
    summary,
    reports: {
      byDepartment: Array.from(deptMap.entries())
        .map(([department, count]) => ({ department, count }))
        .sort((a, b) => b.count - a.count),
      byPurpose: Array.from(purposeMap.entries())
        .map(([purpose, count]) => ({ purpose, count }))
        .sort((a, b) => b.count - a.count),
      totalStudents: Math.max(0, usersCount - staffCount),
      totalIncharges: staffCount,
    },
  };
}

export async function seedSampleRecords(adminUser: SafeUser): Promise<number> {
  const sampleReq1Id = 'sample_req_loan_2026';
  const existing = await getDoc(doc(db, 'bonafide_requests', sampleReq1Id));
  if (existing.exists()) return 0;

  const key1 = makeDuplicateKey('22CSE045', 'Education Loan', '2026-2027');
  const key2 = makeDuplicateKey('22CSE018', 'Scholarship Application', '2026-2027');
  const key3 = makeDuplicateKey('22CSE031', 'Passport Verification', '2026-2027');
  const cert1Id = 'sample_cert_loan_2026';
  const nowIso = new Date().toISOString();

  try {
    // Step 1: Create all 3 requests strictly in initial 'Pending Incharge' state
    const createBatch = writeBatch(db);
    createBatch.set(doc(db, 'bonafide_requests', sampleReq1Id), {
      requestCode: 'REQ-2026-0001',
      studentUid: adminUser.uid,
      studentName: 'Arun Kumar S',
      registerNo: '22CSE045',
      department: 'Computer Science and Engineering',
      academicYear: '2026-2027',
      purpose: 'Education Loan',
      purposeNormalized: normalizePurpose('Education Loan'),
      letterDetails: 'Required for State Bank of India, Nagapattinam Branch education loan fee structure verification.',
      status: 'Pending Incharge',
      inchargeRemarks: '',
      adminRemarks: '',
      inchargeReviewedBy: '',
      inchargeReviewedAt: '',
      adminReviewedBy: '',
      adminReviewedAt: '',
      linkedCertificateNo: '',
      duplicateKey: key1,
      errorFlagCodes: [],
      errorFlagMessages: [],
      batchYear: '2022-2026',
      semester: 'VIII',
      section: 'A',
      guardianName: 'Senthil Nathan',
      phone: '9840112233',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    createBatch.set(doc(db, 'bonafide_requests', 'sample_req_schol_2026'), {
      requestCode: 'REQ-2026-0002',
      studentUid: adminUser.uid,
      studentName: 'Meena Devi R',
      registerNo: '22CSE018',
      department: 'Computer Science and Engineering',
      academicYear: '2026-2027',
      purpose: 'Scholarship Application',
      purposeNormalized: normalizePurpose('Scholarship Application'),
      letterDetails: 'Needed for submitting my annual college scholarship renewal application online.',
      status: 'Pending Incharge',
      inchargeRemarks: '',
      adminRemarks: '',
      inchargeReviewedBy: '',
      inchargeReviewedAt: '',
      adminReviewedBy: '',
      adminReviewedAt: '',
      linkedCertificateNo: '',
      duplicateKey: key2,
      errorFlagCodes: ['MISSING_SCHOLARSHIP_NAME'],
      errorFlagMessages: ['Consider mentioning the scholarship scheme name or portal (e.g., NSP or State Welfare Portal).'],
      batchYear: '2022-2026',
      semester: 'VIII',
      section: 'B',
      guardianName: 'Ramesh K',
      phone: '9443221100',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    createBatch.set(doc(db, 'bonafide_requests', 'sample_req_pass_2026'), {
      requestCode: 'REQ-2026-0003',
      studentUid: adminUser.uid,
      studentName: 'Karthik Raj P',
      registerNo: '22CSE031',
      department: 'Computer Science and Engineering',
      academicYear: '2026-2027',
      purpose: 'Passport Verification',
      purposeNormalized: normalizePurpose('Passport Verification'),
      letterDetails: 'Required for Regional Passport Office, Tiruchirappalli address and student status verification.',
      status: 'Pending Incharge',
      inchargeRemarks: '',
      adminRemarks: '',
      inchargeReviewedBy: '',
      inchargeReviewedAt: '',
      adminReviewedBy: '',
      adminReviewedAt: '',
      linkedCertificateNo: '',
      duplicateKey: key3,
      errorFlagCodes: [],
      errorFlagMessages: [],
      batchYear: '2022-2026',
      semester: 'VIII',
      section: 'A',
      guardianName: 'Palanivel M',
      phone: '9789001122',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await createBatch.commit();

    // Step 2: Advance sample 1 & 3 through Class Incharge review -> 'Pending Admin'
    const inchargeBatch = writeBatch(db);
    inchargeBatch.update(doc(db, 'bonafide_requests', sampleReq1Id), {
      status: 'Pending Admin',
      inchargeRemarks: 'Student academic details verified and forwarded.',
      inchargeReviewedBy: 'Dr. Kavitha Raman',
      inchargeReviewedAt: nowIso,
      updatedAt: serverTimestamp(),
    });
    inchargeBatch.update(doc(db, 'bonafide_requests', 'sample_req_pass_2026'), {
      status: 'Pending Admin',
      inchargeRemarks: 'Verified register number and current semester enrollment.',
      inchargeReviewedBy: 'Dr. Kavitha Raman',
      inchargeReviewedAt: nowIso,
      updatedAt: serverTimestamp(),
    });
    await inchargeBatch.commit();

    // Step 3: Atomically issue certificate for sample 1 + lock duplicate key
    const issueBatch = writeBatch(db);
    issueBatch.set(doc(db, 'certificate_keys', key1), {
      certificateId: cert1Id,
      certificateNo: 'SB-2026-CSE-0001',
      registerNo: '22CSE045',
      purposeNormalized: normalizePurpose('Education Loan'),
      academicYear: '2026-2027',
      status: 'Active',
      createdAt: serverTimestamp(),
    });
    issueBatch.set(doc(db, 'certificates', cert1Id), {
      certificateNo: 'SB-2026-CSE-0001',
      requestId: sampleReq1Id,
      studentUid: adminUser.uid,
      studentName: 'Arun Kumar S',
      registerNo: '22CSE045',
      department: 'Computer Science and Engineering',
      academicYear: '2026-2027',
      purpose: 'Education Loan',
      purposeNormalized: normalizePurpose('Education Loan'),
      duplicateKey: key1,
      issueDate: nowIso.slice(0, 10),
      issuedBy: adminUser.name.slice(0, 100),
      letterDetails: 'Required for State Bank of India, Nagapattinam Branch education loan fee structure verification.',
      batchYear: '2022-2026',
      semester: 'VIII',
      section: 'A',
      guardianName: 'Senthil Nathan',
      status: 'Active',
      createdAt: serverTimestamp(),
    });
    issueBatch.update(doc(db, 'bonafide_requests', sampleReq1Id), {
      status: 'Issued',
      adminRemarks: 'Official Bonafide Certificate issued for Education Loan.',
      adminReviewedBy: adminUser.name.slice(0, 100),
      adminReviewedAt: nowIso,
      linkedCertificateNo: 'SB-2026-CSE-0001',
      updatedAt: serverTimestamp(),
    });
    await issueBatch.commit();
    return 3;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'bonafide_requests/sample_seed');
  }
}
