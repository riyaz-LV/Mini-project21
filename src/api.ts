import type {
  AdminReports,
  AppMeta,
  AuditLogRecord,
  BonafideRequest,
  CertificateRecord,
  DashboardSummary,
  SafeUser,
  StudentProfile,
  UserRole,
  ValidationResult,
} from './types';

let authToken: string | null = null;
let csrfToken: string | null = null;

export function setSessionTokens(token: string | null, csrf: string | null): void {
  authToken = token;
  csrfToken = csrf;
}

export class ApiError extends Error {
  status: number;
  data: unknown;

  constructor(message: string, status: number, data?: unknown) {
    super(message);
    this.status = status;
    this.data = data;
  }
}

async function request<T>(
  url: string,
  options: RequestInit = {}
): Promise<T> {
  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (authToken) {
    headers.set('Authorization', `Bearer ${authToken}`);
  }
  const method = (options.method ?? 'GET').toUpperCase();
  if (csrfToken && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
    headers.set('X-CSRF-Token', csrfToken);
  }

  const res = await fetch(url, {
    ...options,
    headers,
  });

  const payload = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiError(
      typeof payload?.error === 'string' ? payload.error : 'Request failed. Please try again.',
      res.status,
      payload
    );
  }
  return payload as T;
}

export interface AuthResponse {
  token: string;
  csrfToken: string;
  user: SafeUser;
  profile: StudentProfile | null;
}

export const api = {
  getMeta(): Promise<AppMeta> {
    return request<AppMeta>('/api/meta');
  },

  login(email: string, password: string): Promise<AuthResponse> {
    return request<AuthResponse>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
  },

  demoLogin(role: UserRole): Promise<AuthResponse> {
    return request<AuthResponse>('/api/auth/demo-login', {
      method: 'POST',
      body: JSON.stringify({ role }),
    });
  },

  register(payload: {
    name: string;
    email: string;
    password: string;
    register_no: string;
    department: string;
    batch_year: string;
    semester: string;
    section: string;
    guardian_name: string;
    phone: string;
  }): Promise<AuthResponse> {
    return request<AuthResponse>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async logout(): Promise<void> {
    try {
      await request('/api/auth/logout', { method: 'POST' });
    } finally {
      setSessionTokens(null, null);
    }
  },

  updateProfile(payload: {
    guardian_name: string;
    phone: string;
    semester: string;
    section: string;
  }): Promise<{ profile: StudentProfile }> {
    return request<{ profile: StudentProfile }>('/api/student/profile', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  getDashboardSummary(): Promise<{ summary: DashboardSummary; reports: AdminReports | null }> {
    return request('/api/dashboard/summary');
  },

  getRequests(params: { status?: string; search?: string } = {}): Promise<{ requests: BonafideRequest[] }> {
    const qs = new URLSearchParams();
    if (params.status && params.status !== 'All') qs.set('status', params.status);
    if (params.search?.trim()) qs.set('search', params.search.trim());
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request(`/api/requests${suffix}`);
  },

  validateRequest(payload: {
    student_name: string;
    register_no: string;
    department: string;
    academic_year: string;
    purpose: string;
    letter_details: string;
  }): Promise<ValidationResult> {
    return request('/api/requests/validate', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  submitRequest(payload: {
    student_name: string;
    register_no: string;
    department: string;
    academic_year: string;
    purpose: string;
    letter_details: string;
  }): Promise<{ request: BonafideRequest; validation: ValidationResult }> {
    return request('/api/requests', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  inchargeDecision(
    id: number,
    decision: 'approve' | 'reject',
    remarks: string
  ): Promise<{ request: BonafideRequest }> {
    return request(`/api/requests/${id}/incharge-decision`, {
      method: 'POST',
      body: JSON.stringify({ decision, remarks }),
    });
  },

  adminDecision(
    id: number,
    decision: 'approve' | 'reject',
    remarks: string
  ): Promise<{ request: BonafideRequest; certificate: CertificateRecord | null }> {
    return request(`/api/requests/${id}/admin-decision`, {
      method: 'POST',
      body: JSON.stringify({ decision, remarks }),
    });
  },

  getCertificates(search = ''): Promise<{ certificates: CertificateRecord[] }> {
    const suffix = search.trim() ? `?search=${encodeURIComponent(search.trim())}` : '';
    return request(`/api/certificates${suffix}`);
  },

  getCertificateDetail(certificateNo: string): Promise<{
    certificate: CertificateRecord;
    request: BonafideRequest | null;
    student_profile: StudentProfile | null;
  }> {
    return request(`/api/certificates/${encodeURIComponent(certificateNo)}`);
  },

  checkDuplicate(params: {
    register_no: string;
    purpose: string;
    academic_year: string;
  }): Promise<{
    isDuplicate: boolean;
    message: string;
    certificate: CertificateRecord | null;
  }> {
    const qs = new URLSearchParams(params);
    return request(`/api/admin/duplicate-check?${qs.toString()}`);
  },

  getAuditLogs(): Promise<{ logs: AuditLogRecord[] }> {
    return request('/api/admin/audit-logs');
  },
};
