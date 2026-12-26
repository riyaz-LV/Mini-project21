export type UserRole = 'student' | 'incharge' | 'admin';

export type RequestStatus =
  | 'Pending Incharge'
  | 'Pending Admin'
  | 'Issued'
  | 'Rejected';

export interface SafeUser {
  uid: string;
  name: string;
  email: string;
  role: UserRole;
  actualRole: UserRole;
  department: string;
  registerNo: string;
  photoURL?: string | null;
  createdAt: string;
}

export interface StudentProfile {
  uid: string;
  name: string;
  email: string;
  registerNo: string;
  department: string;
  batchYear: string;
  semester: string;
  section: string;
  guardianName: string;
  phone: string;
  createdAt: string;
  updatedAt: string;
}

export interface StaffRoleRecord {
  uid: string;
  role: 'incharge' | 'admin';
  department: string;
  displayName: string;
  email: string;
  assignedBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface ValidationIssue {
  field: string;
  severity: 'error' | 'warning';
  code: string;
  message: string;
}

export interface BonafideRequest {
  id: string;
  requestCode: string;
  studentUid: string;
  studentName: string;
  registerNo: string;
  department: string;
  academicYear: string;
  purpose: string;
  purposeNormalized: string;
  letterDetails: string;
  status: RequestStatus;
  inchargeRemarks: string;
  adminRemarks: string;
  inchargeReviewedBy: string;
  inchargeReviewedAt: string;
  adminReviewedBy: string;
  adminReviewedAt: string;
  linkedCertificateNo: string;
  duplicateKey: string;
  errorFlagCodes: string[];
  errorFlagMessages: string[];
  batchYear: string;
  semester: string;
  section: string;
  guardianName: string;
  phone: string;
  createdAt: string;
  updatedAt: string;
  createdAtMs: number;
}

export interface CertificateRecord {
  id: string;
  certificateNo: string;
  requestId: string;
  studentUid: string;
  studentName: string;
  registerNo: string;
  department: string;
  academicYear: string;
  purpose: string;
  purposeNormalized: string;
  duplicateKey: string;
  issueDate: string;
  issuedBy: string;
  letterDetails: string;
  batchYear: string;
  semester: string;
  section: string;
  guardianName: string;
  status: 'Active' | 'Revoked';
  createdAt: string;
  createdAtMs: number;
}

export interface CertificateKeyRecord {
  id: string;
  certificateId: string;
  certificateNo: string;
  registerNo: string;
  purposeNormalized: string;
  academicYear: string;
  status: 'Active' | 'Revoked';
}

export interface AuditLogRecord {
  id: string;
  actorUid: string;
  actorName: string;
  actorRole: UserRole;
  action: string;
  targetType: string;
  targetId: string;
  details: string;
  createdAt: string;
  createdAtMs: number;
}

export interface ValidationResult {
  valid: boolean;
  hasDuplicateCertificate: boolean;
  existingCertificateKey: CertificateKeyRecord | null;
  hasActiveDuplicateRequest: boolean;
  existingActiveRequest: BonafideRequest | null;
  issues: ValidationIssue[];
  errors: ValidationIssue[];
  warnings: ValidationIssue[];
}

export interface DashboardSummary {
  total: number;
  pendingIncharge: number;
  pendingAdmin: number;
  issued: number;
  rejected: number;
  activeCertificates: number;
  duplicatesBlocked: number;
  warningsDetected: number;
}

export interface AdminReports {
  byDepartment: Array<{ department: string; count: number }>;
  byPurpose: Array<{ purpose: string; count: number }>;
  totalStudents: number;
  totalIncharges: number;
}

export interface AppMeta {
  collegeName: string;
  collegeLocation: string;
  departments: string[];
  purposes: string[];
  academicYears: string[];
}
