import type {
  BonafideRequest,
  CertificateKeyRecord,
  StudentProfile,
  ValidationIssue,
} from '../types';

export const STANDARD_DEPARTMENTS = [
  'Computer Science and Engineering',
  'Information Technology',
  'Electronics and Communication Engineering',
  'Electrical and Electronics Engineering',
  'Mechanical Engineering',
  'Civil Engineering',
  'Artificial Intelligence and Data Science',
];

export const STANDARD_PURPOSES = [
  'Education Loan',
  'Scholarship Application',
  'Passport Verification',
  'Visa Application',
  'Internship / Industrial Training',
  'Bus / Train Concession Pass',
  'Bank Account Opening',
  'Hostel / Accommodation',
  'Paper Presentation / Hackathon',
  'Higher Studies Application',
  'Other',
];

export const ACADEMIC_YEARS = ['2025-2026', '2026-2027', '2027-2028'];

export function normalizePurpose(purpose: string): string {
  return purpose.trim().toLowerCase().replace(/\s+/g, ' ');
}

export function normalizeRegisterNo(regNo: string): string {
  return regNo.trim().toUpperCase().replace(/\s+/g, '');
}

export function makeDuplicateKey(registerNo: string, purpose: string, academicYear: string): string {
  const cleanReg = normalizeRegisterNo(registerNo).replace(/[^A-Z0-9]/g, '');
  const cleanYear = academicYear.trim().replace(/[^0-9-]/g, '');
  const cleanPurpose = normalizePurpose(purpose)
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  const raw = `${cleanReg}__${cleanYear}__${cleanPurpose}`;
  return raw.slice(0, 120);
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
  return (
    map[key] ??
    (department
      .replace(/[^A-Za-z]/g, '')
      .slice(0, 4)
      .toUpperCase() || 'GEN')
  );
}

const JUNK_PATTERNS = /^(test|testing|asdf|qwerty|na|n\/a|none|nil|abc|xyz|123+|\.+)\.?$/i;

export interface ValidationInput {
  studentName?: string;
  registerNo?: string;
  department?: string;
  academicYear?: string;
  purpose?: string;
  letterDetails?: string;
}

export interface ValidationCheckOutput {
  valid: boolean;
  hasDuplicateCertificate: boolean;
  existingCertificateKey: CertificateKeyRecord | null;
  hasActiveDuplicateRequest: boolean;
  existingActiveRequest: BonafideRequest | null;
  issues: ValidationIssue[];
  errors: ValidationIssue[];
  warnings: ValidationIssue[];
}

export function validateApplication(
  input: ValidationInput,
  options: {
    profile?: StudentProfile | null;
    existingCertificateKey?: CertificateKeyRecord | null;
    existingRequests: BonafideRequest[];
  }
): ValidationCheckOutput {
  const issues: ValidationIssue[] = [];

  const name = (input.studentName ?? '').trim().slice(0, 100);
  const regNo = normalizeRegisterNo(input.registerNo ?? '');
  const department = (input.department ?? '').trim().slice(0, 100);
  const academicYear = (input.academicYear ?? '').trim();
  const purpose = (input.purpose ?? '').trim().slice(0, 120);
  const purposeNorm = normalizePurpose(purpose);
  const letterDetails = (input.letterDetails ?? '').trim().slice(0, 1000);

  // 1. Name check
  if (!name) {
    issues.push({
      field: 'studentName',
      severity: 'error',
      code: 'REQUIRED_NAME',
      message: 'Student full name is required.',
    });
  } else if (name.length < 3 || !/^[A-Za-z][A-Za-z\s.'-]{1,98}$/.test(name)) {
    issues.push({
      field: 'studentName',
      severity: 'error',
      code: 'INVALID_NAME',
      message: 'Enter a valid full name using letters, spaces, and initials only (minimum 3 characters).',
    });
  }

  // 2. Register number format (synced with blueprint ^[A-Z0-9]{6,16}$)
  if (!regNo) {
    issues.push({
      field: 'registerNo',
      severity: 'error',
      code: 'REQUIRED_REGISTER_NO',
      message: 'Register number is required.',
    });
  } else if (!/^[A-Z0-9]{6,16}$/.test(regNo)) {
    issues.push({
      field: 'registerNo',
      severity: 'error',
      code: 'INVALID_REGISTER_NO',
      message: 'Register number must be 6 to 16 alphanumeric characters without spaces (e.g., 22CSE045 or 810422104045).',
    });
  }

  // 3. Profile consistency check (warnings / mismatch)
  if (options.profile) {
    if (options.profile.registerNo && regNo && normalizeRegisterNo(options.profile.registerNo) !== regNo) {
      issues.push({
        field: 'registerNo',
        severity: 'warning',
        code: 'PROFILE_REG_MISMATCH',
        message: `Register number differs from your saved profile (${options.profile.registerNo}). Verify before submitting.`,
      });
    }
    if (department && options.profile.department.toLowerCase() !== department.toLowerCase()) {
      issues.push({
        field: 'department',
        severity: 'warning',
        code: 'PROFILE_DEPT_MISMATCH',
        message: `Department differs from your saved profile (${options.profile.department}). Verify before approval.`,
      });
    }
    if (!options.profile.guardianName || !options.profile.phone) {
      issues.push({
        field: 'studentName',
        severity: 'warning',
        code: 'MISSING_PROFILE_DETAILS',
        message: 'Profile is missing parent/guardian name or mobile number. Updating your profile speeds up approval.',
      });
    }
  }

  // 4. Department check
  if (!department || department.length < 3) {
    issues.push({
      field: 'department',
      severity: 'error',
      code: 'REQUIRED_DEPARTMENT',
      message: 'Select a valid academic department.',
    });
  }

  // 5. Academic year check (YYYY-YYYY, consecutive)
  if (!academicYear) {
    issues.push({
      field: 'academicYear',
      severity: 'error',
      code: 'REQUIRED_ACADEMIC_YEAR',
      message: 'Academic year is required.',
    });
  } else {
    const match = /^(\d{4})-(\d{4})$/.exec(academicYear);
    if (!match) {
      issues.push({
        field: 'academicYear',
        severity: 'error',
        code: 'INVALID_ACADEMIC_YEAR_FORMAT',
        message: 'Academic year must use YYYY-YYYY format (e.g., 2026-2027).',
      });
    } else {
      const startYear = Number(match[1]);
      const endYear = Number(match[2]);
      if (endYear !== startYear + 1 || startYear < 2018 || startYear > 2035) {
        issues.push({
          field: 'academicYear',
          severity: 'error',
          code: 'INVALID_ACADEMIC_YEAR_RANGE',
          message: 'Academic year must be two consecutive years between 2018-2019 and 2035-2036.',
        });
      }
    }
  }

  // 6. Purpose check
  if (!purpose) {
    issues.push({
      field: 'purpose',
      severity: 'error',
      code: 'REQUIRED_PURPOSE',
      message: 'Certificate purpose is required.',
    });
  } else if (purpose.length < 4 || ['other', 'cert', 'certificate', 'bonafide', 'na', 'none'].includes(purposeNorm)) {
    issues.push({
      field: 'purpose',
      severity: 'error',
      code: 'INCOMPLETE_PURPOSE',
      message: 'Specify a clear purpose (e.g., Education Loan, Scholarship Application, or Passport Verification).',
    });
  }

  // 7. Letter details check (20..1000 chars synced with blueprint)
  if (!letterDetails) {
    issues.push({
      field: 'letterDetails',
      severity: 'error',
      code: 'REQUIRED_LETTER_DETAILS',
      message: 'Required letter details are missing. Mention where or to whom the certificate will be submitted.',
    });
  } else if (letterDetails.length < 20) {
    issues.push({
      field: 'letterDetails',
      severity: 'error',
      code: 'LETTER_DETAILS_TOO_SHORT',
      message: 'Provide at least 20 characters describing the recipient, office, or submission requirement.',
    });
  } else if (JUNK_PATTERNS.test(letterDetails) && letterDetails.length < 25) {
    issues.push({
      field: 'letterDetails',
      severity: 'error',
      code: 'PLACEHOLDER_TEXT',
      message: 'Letter details appear to contain placeholder text. Enter the actual authority or purpose context.',
    });
  } else {
    if (
      (purposeNorm.includes('loan') || purposeNorm.includes('bank')) &&
      !/bank|branch|sbi|indian|canara|hdfc|icici|axis|vidyalakshmi|manager/i.test(letterDetails)
    ) {
      issues.push({
        field: 'letterDetails',
        severity: 'warning',
        code: 'MISSING_BANK_NAME',
        message: 'Consider naming the bank and branch so the office can address the certificate accurately.',
      });
    }
    if (
      (purposeNorm.includes('scholarship') || purposeNorm.includes('grant')) &&
      !/scheme|portal|nsp|state|central|trust|foundation|scholarship|welfare|government/i.test(letterDetails)
    ) {
      issues.push({
        field: 'letterDetails',
        severity: 'warning',
        code: 'MISSING_SCHOLARSHIP_NAME',
        message: 'Consider mentioning the scholarship scheme name or portal (e.g., NSP or State Welfare Portal).',
      });
    }
    if (
      (purposeNorm.includes('passport') || purposeNorm.includes('visa')) &&
      !/office|psk|embassy|consulate|country|regional|address|verification/i.test(letterDetails)
    ) {
      issues.push({
        field: 'letterDetails',
        severity: 'warning',
        code: 'MISSING_AUTHORITY_HINT',
        message: 'Consider noting the Regional Passport Office or embassy/consulate requirement.',
      });
    }
  }

  // 8. Duplicate issued certificate check (from Firestore certificate_keys doc)
  const existingCertificateKey =
    options.existingCertificateKey && options.existingCertificateKey.status === 'Active'
      ? options.existingCertificateKey
      : null;

  if (existingCertificateKey) {
    issues.push({
      field: 'purpose',
      severity: 'error',
      code: 'DUPLICATE_ISSUED_CERTIFICATE',
      message: 'Certificate already issued for this purpose and academic year.',
    });
  }

  // 9. Active pending duplicate request check (Rejected apps can re-apply)
  const existingActiveRequest =
    regNo && purposeNorm && academicYear
      ? options.existingRequests.find(
          (r) =>
            (r.status === 'Pending Incharge' || r.status === 'Pending Admin') &&
            normalizeRegisterNo(r.registerNo) === regNo &&
            r.purposeNormalized === purposeNorm &&
            r.academicYear === academicYear
        ) ?? null
      : null;

  if (existingActiveRequest) {
    issues.push({
      field: 'purpose',
      severity: 'error',
      code: 'DUPLICATE_PENDING_REQUEST',
      message: `An application (${existingActiveRequest.requestCode}) is already ${existingActiveRequest.status} for this purpose and academic year.`,
    });
  }

  const errors = issues.filter((i) => i.severity === 'error');
  const warnings = issues.filter((i) => i.severity === 'warning');

  return {
    valid: errors.length === 0,
    hasDuplicateCertificate: Boolean(existingCertificateKey),
    existingCertificateKey,
    hasActiveDuplicateRequest: Boolean(existingActiveRequest),
    existingActiveRequest,
    issues,
    errors,
    warnings,
  };
}
