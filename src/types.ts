export type UserRole = 'student' | 'incharge' | 'admin';

export type RequestStatus =
  | 'Pending Incharge'
  | 'Pending Admin'
  | 'Issued'
  | 'Rejected';

export interface SafeUser {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  department: string;
  register_no: string | null;
  created_at: string;
}

export interface StudentProfile {
  id: number;
  user_id: number;
  register_no: string;
  full_name: string;
  department: string;
  batch_year: string;
  semester: string;
  section: string;
  guardian_name: string;
  phone: string;
  created_at: string;
}

export interface ValidationIssue {
  field: string;
  severity: 'error' | 'warning';
  code: string;
  message: string;
}

export interface BonafideRequest {
  id: number;
  request_code: string;
  student_user_id: number;
  student_name: string;
  register_no: string;
  department: string;
  academic_year: string;
  purpose: string;
  purpose_normalized: string;
  letter_details: string;
  status: RequestStatus;
  incharge_remarks: string | null;
  admin_remarks: string | null;
  incharge_reviewed_by: string | null;
  incharge_reviewed_at: string | null;
  admin_reviewed_by: string | null;
  admin_reviewed_at: string | null;
  error_flags: ValidationIssue[];
  created_at: string;
  updated_at: string;
  linked_certificate_no?: string | null;
  duplicate_certificate_no?: string | null;
  student_profile?: {
    batch_year: string;
    semester: string;
    section: string;
    guardian_name: string;
    phone: string;
  } | null;
}

export interface CertificateRecord {
  id: number;
  certificate_no: string;
  request_id: number;
  student_user_id: number;
  student_name: string;
  register_no: string;
  department: string;
  academic_year: string;
  purpose: string;
  purpose_normalized: string;
  issue_date: string;
  issued_by: string;
  status: 'Active' | 'Revoked';
}

export interface AuditLogRecord {
  id: number;
  user_id: number | null;
  user_name: string;
  user_role: UserRole | 'system';
  action: string;
  target_type: string;
  target_id: string;
  details: string;
  created_at: string;
}

export interface ValidationResult {
  valid: boolean;
  hasDuplicateCertificate: boolean;
  existingCertificate: CertificateRecord | null;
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
