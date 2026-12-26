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
let onUnauthorizedHandler: ((message: string) => void) | null = null;

export function setSessionTokens(token: string | null, csrf: string | null): void {
  authToken = token;
  csrfToken = csrf;
}

export function setOnUnauthorized(handler: ((message: string) => void) | null): void {
  onUnauthorizedHandler = handler;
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
  options: RequestInit = {},
  skipAuthRedirect = false
): Promise<T> {
  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  const hadAuth = Boolean(authToken);
  if (authToken) {
    headers.set('Authorization', `Bearer ${authToken}`);
  }
  const method = (options.method ?? 'GET').toUpperCase();
  if (csrfToken && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
    headers.set('X-CSRF-Token', csrfToken);
  }

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 15000);
  let res: Response;
  try {
    res = await fetch(url, {
      ...options,
      headers,
      signal: options.signal ?? controller.signal,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new ApiError(
        'Server took too long to respond. Please check your connection and try again.',
        408
      );
    }
    throw new ApiError(
      'Unable to reach the server. Check your internet connection and try again.',
      0
    );
  } finally {
    window.clearTimeout(timeoutId);
  }

  const contentType = res.headers.get('content-type') ?? '';
  const payload = contentType.includes('application/json')
    ? await res.json().catch(() => ({}))
    : {};

  if (!res.ok) {
    let message =
      typeof (payload as { error?: unknown })?.error === 'string'
        ? (payload as { error: string }).error
        : '';

    if (!message) {
      if (res.status === 401) message = 'Your session has expired. Please sign in again.';
      else if (res.status === 403) message = 'You do not have permission to perform this action.';
      else if (res.status === 404) message = 'Requested server endpoint was not found.';
      else if (res.status >= 500) message = 'Server error occurred. Please try again shortly.';
      else message = 'Request failed. Please try again.';
    }

    if (res.status === 401 && hadAuth && !skipAuthRedirect) {
      setSessionTokens(null, null);
      if (onUnauthorizedHandler) {
        onUnauthorizedHandler(message);
      }
    }

    throw new ApiError(message, res.status, payload);
  }

  if (!contentType.includes('application/json')) {
    throw new ApiError(
      'Unexpected server response. If deployed on Vercel, verify /api/health returns JSON.',
      res.status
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
    return request<AppMeta>('/api/meta', {}, true);
  },

  login(email: string, password: string): Promise<AuthResponse> {
    return request<AuthResponse>(
      '/api/auth/login',
      {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      },
      true
    );
  },

  demoLogin(role: UserRole): Promise<AuthResponse> {
    return request<AuthResponse>(
      '/api/auth/demo-login',
      {
        method: 'POST',
        body: JSON.stringify({ role }),
      },
      true
    );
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
    return request<AuthResponse>(
      '/api/auth/register',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      true
    );
  },

  async logout(): Promise<void> {
    const tokenSnapshot = authToken;
    const csrfSnapshot = csrfToken;
    setSessionTokens(null, null);
    if (!tokenSnapshot) return;
    try {
      const headers = new Headers({
        Authorization: `Bearer ${tokenSnapshot}`,
      });
      if (csrfSnapshot) {
        headers.set('X-CSRF-Token', csrfSnapshot);
      }
      await fetch('/api/auth/logout', { method: 'POST', headers });
    } catch {
      // Ignore network/expired errors during logout; local session is already cleared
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
