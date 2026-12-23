import type { BonafideRequest, CertificateRecord, StudentProfile, ValidationIssue } from './types.ts';

export const STANDARD_DEPARTMENTS = [
  'Computer Science and Engineering',
  'Information Technology',
  'Electronics and Communication Engineering',
  'Electrical and Electronics Engineering',
  'Mechanical Engineering',
  'Civil Engineering',
  'Artificial Intelligence and Data Science',
] as const;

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
] as const;

export function normalizePurpose(purpose: string): string {
  return purpose.trim().toLowerCase().replace(/\s+/g, ' ');
}

export function normalizeRegisterNo(regNo: string): string {
  return regNo.trim().toUpperCase().replace(/\s+/g, '');
}

const JUNK_PATTERNS = /^(test|testing|asdf|qwerty|na|n\/a|none|nil|abc|xyz|123+|\.+)\.?$/i;

export interface ValidationInput {
  student_name?: string;
  register_no?: string;
  department?: string;
  academic_year?: string;
  purpose?: string;
  letter_details?: string;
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

export function validateApplication(
  input: ValidationInput,
  options: {
    profile?: StudentProfile | null;
    existingCertificates: CertificateRecord[];
    existingRequests: BonafideRequest[];
    excludeRequestId?: number;
  }
): ValidationResult {
  const issues: ValidationIssue[] = [];

  const name = (input.student_name ?? '').trim();
  const regNo = normalizeRegisterNo(input.register_no ?? '');
  const department = (input.department ?? '').trim();
  const academicYear = (input.academic_year ?? '').trim();
  const purpose = (input.purpose ?? '').trim();
  const purposeNorm = normalizePurpose(purpose);
  const letterDetails = (input.letter_details ?? '').trim();

  // 1. Required fields & Name check
  if (!name) {
    issues.push({
      field: 'student_name',
      severity: 'error',
      code: 'REQUIRED_NAME',
      message: 'Student full name is required.',
    });
  } else if (name.length < 3 || !/^[A-Za-z][A-Za-z\s.'-]{1,80}$/.test(name)) {
    issues.push({
      field: 'student_name',
      severity: 'error',
      code: 'INVALID_NAME',
      message: 'Enter a valid full name using letters, spaces, and initials only (minimum 3 characters).',
    });
  }

  // 2. Register number format
  if (!regNo) {
    issues.push({
      field: 'register_no',
      severity: 'error',
      code: 'REQUIRED_REGISTER_NO',
      message: 'Register number is required.',
    });
  } else if (!/^[A-Z0-9]{6,16}$/.test(regNo)) {
    issues.push({
      field: 'register_no',
      severity: 'error',
      code: 'INVALID_REGISTER_NO',
      message: 'Register number must be 6 to 16 alphanumeric characters without spaces or symbols (e.g., 22CSE045 or 411522104045).',
    });
  }

  // 3. Profile consistency check
  if (options.profile) {
    if (regNo && normalizeRegisterNo(options.profile.register_no) !== regNo) {
      issues.push({
        field: 'register_no',
        severity: 'error',
        code: 'PROFILE_REG_MISMATCH',
        message: `Register number does not match your student profile (${options.profile.register_no}).`,
      });
    }
    if (department && options.profile.department.toLowerCase() !== department.toLowerCase()) {
      issues.push({
        field: 'department',
        severity: 'warning',
        code: 'PROFILE_DEPT_MISMATCH',
        message: `Department differs from your registered profile (${options.profile.department}). Verify before approval.`,
      });
    }
    if (!options.profile.guardian_name || !options.profile.phone) {
      issues.push({
        field: 'student_name',
        severity: 'warning',
        code: 'MISSING_PROFILE_DETAILS',
        message: 'Student profile is missing guardian name or contact number. Updating profile helps speed up approval.',
      });
    }
  }

  // 4. Department check
  if (!department) {
    issues.push({
      field: 'department',
      severity: 'error',
      code: 'REQUIRED_DEPARTMENT',
      message: 'Department is required.',
    });
  } else if (department.length < 3) {
    issues.push({
      field: 'department',
      severity: 'error',
      code: 'INVALID_DEPARTMENT',
      message: 'Select a valid academic department.',
    });
  }

  // 5. Academic year check (YYYY-YYYY, consecutive years)
  if (!academicYear) {
    issues.push({
      field: 'academic_year',
      severity: 'error',
      code: 'REQUIRED_ACADEMIC_YEAR',
      message: 'Academic year is required.',
    });
  } else {
    const match = /^(\d{4})-(\d{4})$/.exec(academicYear);
    if (!match) {
      issues.push({
        field: 'academic_year',
        severity: 'error',
        code: 'INVALID_ACADEMIC_YEAR_FORMAT',
        message: 'Academic year must use the format YYYY-YYYY (for example, 2026-2027).',
      });
    } else {
      const startYear = Number(match[1]);
      const endYear = Number(match[2]);
      if (endYear !== startYear + 1 || startYear < 2018 || startYear > 2035) {
        issues.push({
          field: 'academic_year',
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
      message: 'Specify a clear, complete purpose (for example, Education Loan, Passport Verification, or Scholarship Application).',
    });
  }

  // 7. Letter details check
  if (!letterDetails) {
    issues.push({
      field: 'letter_details',
      severity: 'error',
      code: 'REQUIRED_LETTER_DETAILS',
      message: 'Required letter details are missing. Mention where or to whom the certificate will be submitted.',
    });
  } else if (letterDetails.length < 20) {
    issues.push({
      field: 'letter_details',
      severity: 'error',
      code: 'LETTER_DETAILS_TOO_SHORT',
      message: 'Provide at least 20 characters describing the recipient, office, or submission requirement.',
    });
  } else if (JUNK_PATTERNS.test(letterDetails) && letterDetails.length < 25) {
    issues.push({
      field: 'letter_details',
      severity: 'error',
      code: 'PLACEHOLDER_TEXT',
      message: 'Letter details appear to contain placeholder text. Enter the actual authority or purpose context.',
    });
  } else {
    // Practical contextual hints (warnings, non-blocking)
    if (
      (purposeNorm.includes('loan') || purposeNorm.includes('bank')) &&
      !/bank|branch|sbi|indian|canara|hdfc|icici|axis|vidyalakshmi|manager/i.test(letterDetails)
    ) {
      issues.push({
        field: 'letter_details',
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
        field: 'letter_details',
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
        field: 'letter_details',
        severity: 'warning',
        code: 'MISSING_AUTHORITY_HINT',
        message: 'Consider noting the Regional Passport Office or embassy/consulate requirement.',
      });
    }
  }

  // 8. Duplicate issued certificate check (Certificate Reuse)
  const existingCertificate =
    regNo && purposeNorm && academicYear
      ? options.existingCertificates.find(
          (c) =>
            c.status === 'Active' &&
            normalizeRegisterNo(c.register_no) === regNo &&
            c.purpose_normalized === purposeNorm &&
            c.academic_year === academicYear
        ) ?? null
      : null;

  if (existingCertificate) {
    issues.push({
      field: 'purpose',
      severity: 'error',
      code: 'DUPLICATE_ISSUED_CERTIFICATE',
      message: 'Certificate already issued for this purpose and academic year.',
    });
  }

  // 9. Active pending duplicate request check (rejected applications ARE allowed to re-apply)
  const existingActiveRequest =
    regNo && purposeNorm && academicYear
      ? options.existingRequests.find(
          (r) =>
            r.id !== options.excludeRequestId &&
            (r.status === 'Pending Incharge' || r.status === 'Pending Admin') &&
            normalizeRegisterNo(r.register_no) === regNo &&
            r.purpose_normalized === purposeNorm &&
            r.academic_year === academicYear
        ) ?? null
      : null;

  if (existingActiveRequest) {
    issues.push({
      field: 'purpose',
      severity: 'error',
      code: 'DUPLICATE_PENDING_REQUEST',
      message: `An application (${existingActiveRequest.request_code}) is already ${existingActiveRequest.status} for this purpose and academic year.`,
    });
  }

  const errors = issues.filter((i) => i.severity === 'error');
  const warnings = issues.filter((i) => i.severity === 'warning');

  return {
    valid: errors.length === 0,
    hasDuplicateCertificate: Boolean(existingCertificate),
    existingCertificate,
    hasActiveDuplicateRequest: Boolean(existingActiveRequest),
    existingActiveRequest,
    issues,
    errors,
    warnings,
  };
}
