import {
  BarChart3,
  ClipboardList,
  FileCheck2,
  FilePlus2,
  History,
  LayoutDashboard,
  LogOut,
  Search,
  ShieldAlert,
  User,
} from 'lucide-react';
import { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { type AuthResponse, api, setOnUnauthorized, setSessionTokens } from './api';
import { LoginView } from './components/LoginView';
import { RequestTable } from './components/RequestTable';
import { getRoleLabel } from './components/StatusText';
import type {
  AdminReports,
  AppMeta,
  AuditLogRecord,
  BonafideRequest,
  CertificateRecord,
  DashboardSummary,
  SafeUser,
  StudentProfile,
} from './types';

// Lazy-load secondary views and modals to keep initial mobile bundle small and fast
const ApplicationForm = lazy(() =>
  import('./components/ApplicationForm').then((m) => ({ default: m.ApplicationForm }))
);
const CertificateModal = lazy(() =>
  import('./components/CertificateModal').then((m) => ({ default: m.CertificateModal }))
);
const AdminReportsView = lazy(() =>
  import('./components/DashboardViews').then((m) => ({ default: m.AdminReportsView }))
);
const AuditLogsView = lazy(() =>
  import('./components/DashboardViews').then((m) => ({ default: m.AuditLogsView }))
);
const CertificatesView = lazy(() =>
  import('./components/DashboardViews').then((m) => ({ default: m.CertificatesView }))
);
const DuplicateCheckerView = lazy(() =>
  import('./components/DashboardViews').then((m) => ({ default: m.DuplicateCheckerView }))
);
const StudentProfileView = lazy(() =>
  import('./components/DashboardViews').then((m) => ({ default: m.StudentProfileView }))
);

function ViewFallback() {
  return (
    <div className="py-12 text-center text-sm text-slate-500" role="status">
      Loading view...
    </div>
  );
}

type ActiveTab =
  | 'overview'
  | 'apply'
  | 'applications'
  | 'certificates'
  | 'duplicate-check'
  | 'reports'
  | 'audit'
  | 'profile';

const DEFAULT_META: AppMeta = {
  collegeName: 'E.G.S. Pillay Engineering College',
  collegeLocation: 'Nagapattinam, Tamil Nadu — Autonomous · Affiliated to Anna University',
  departments: [
    'Computer Science and Engineering',
    'Information Technology',
    'Electronics and Communication Engineering',
    'Electrical and Electronics Engineering',
    'Mechanical Engineering',
    'Civil Engineering',
    'Artificial Intelligence and Data Science',
  ],
  purposes: [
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
  ],
  academicYears: ['2025-2026', '2026-2027', '2027-2028'],
};

const EMPTY_SUMMARY: DashboardSummary = {
  total: 0,
  pendingIncharge: 0,
  pendingAdmin: 0,
  issued: 0,
  rejected: 0,
  activeCertificates: 0,
  duplicatesBlocked: 0,
  warningsDetected: 0,
};

const CREST_URL = '/src/assets/images/college_crest_1798023438281.jpg';

export default function App() {
  const meta = DEFAULT_META;
  const [user, setUser] = useState<SafeUser | null>(null);
  const [profile, setProfile] = useState<StudentProfile | null>(null);
  const [activeTab, setActiveTab] = useState<ActiveTab>('overview');
  const [crestFailed, setCrestFailed] = useState(false);

  const [summary, setSummary] = useState<DashboardSummary>(EMPTY_SUMMARY);
  const [reports, setReports] = useState<AdminReports | null>(null);
  const [requests, setRequests] = useState<BonafideRequest[]>([]);
  const [certificates, setCertificates] = useState<CertificateRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogRecord[]>([]);

  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [debouncedSearch, setDebouncedSearch] = useState<string>('');
  const [certSearch, setCertSearch] = useState<string>('');
  const [debouncedCertSearch, setDebouncedCertSearch] = useState<string>('');
  const [loadingData, setLoadingData] = useState(false);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  const [certModalData, setCertModalData] = useState<{
    certificate: CertificateRecord;
    request: BonafideRequest | null;
    student_profile: StudentProfile | null;
  } | null>(null);

  const showToast = useCallback((type: 'success' | 'error', message: string) => {
    setToast({ type, message });
    window.setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 4500);
  }, []);

  // Debounce search inputs to prevent redundant API calls while typing
  useEffect(() => {
    const id = window.setTimeout(() => setDebouncedSearch(searchQuery), 250);
    return () => window.clearTimeout(id);
  }, [searchQuery]);

  useEffect(() => {
    const id = window.setTimeout(() => setDebouncedCertSearch(certSearch), 250);
    return () => window.clearTimeout(id);
  }, [certSearch]);

  // Reset UI cleanly if the server returns 401 (e.g., expired session / cold start)
  useEffect(() => {
    setOnUnauthorized((message) => {
      setSessionTokens(null, null);
      setUser(null);
      setProfile(null);
      setRequests([]);
      setCertificates([]);
      setAuditLogs([]);
      setSummary(EMPTY_SUMMARY);
      setReports(null);
      setCertModalData(null);
      setToast(null);
      setAuthNotice(message);
    });
    return () => setOnUnauthorized(null);
  }, []);

  // Allow Escape key to close the certificate preview modal
  useEffect(() => {
    if (!certModalData) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setCertModalData(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [certModalData]);

  const refreshSummary = useCallback(async () => {
    if (!user) return;
    const summaryRes = await api.getDashboardSummary();
    setSummary(summaryRes.summary);
    setReports(summaryRes.reports);
  }, [user]);

  const refreshRequests = useCallback(async () => {
    if (!user) return;
    const res = await api.getRequests({ status: statusFilter, search: debouncedSearch });
    setRequests(res.requests);
  }, [debouncedSearch, statusFilter, user]);

  const refreshCertificates = useCallback(async () => {
    if (!user) return;
    const res = await api.getCertificates(debouncedCertSearch);
    setCertificates(res.certificates);
  }, [debouncedCertSearch, user]);

  const refreshAuditLogs = useCallback(async () => {
    if (!user || user.role !== 'admin') return;
    const res = await api.getAuditLogs();
    setAuditLogs(res.logs);
  }, [user]);

  // Load summary + requests when authenticated or when overview/applications filters change
  useEffect(() => {
    if (!user) return;
    if (activeTab !== 'overview' && activeTab !== 'applications') return;
    let active = true;
    setLoadingData(true);
    Promise.all([refreshSummary(), refreshRequests()])
      .catch((err) => {
        if (active) showToast('error', err instanceof Error ? err.message : 'Failed to load data.');
      })
      .finally(() => {
        if (active) setLoadingData(false);
      });
    return () => {
      active = false;
    };
  }, [activeTab, refreshRequests, refreshSummary, showToast, user]);

  // Load certificates lazily only when viewing certificates or reports
  useEffect(() => {
    if (!user) return;
    if (activeTab !== 'certificates' && activeTab !== 'reports') return;
    let active = true;
    refreshCertificates().catch((err) => {
      if (active) showToast('error', err instanceof Error ? err.message : 'Failed to load certificates.');
    });
    return () => {
      active = false;
    };
  }, [activeTab, refreshCertificates, showToast, user]);

  // Load audit logs lazily only when admin opens the Audit Logs tab
  useEffect(() => {
    if (!user || user.role !== 'admin' || activeTab !== 'audit') return;
    let active = true;
    refreshAuditLogs().catch((err) => {
      if (active) showToast('error', err instanceof Error ? err.message : 'Failed to load audit logs.');
    });
    return () => {
      active = false;
    };
  }, [activeTab, refreshAuditLogs, showToast, user]);

  const handleAuthenticated = (auth: AuthResponse) => {
    setSessionTokens(auth.token, auth.csrfToken);
    setAuthNotice(null);
    setUser(auth.user);
    setProfile(auth.profile);
    setActiveTab('overview');
    setStatusFilter('All');
    setSearchQuery('');
    setDebouncedSearch('');
    setCertSearch('');
    setDebouncedCertSearch('');
    setToast(null);
    setCertModalData(null);
  };

  const handleLogout = () => {
    // Clear UI state immediately so sign-out never hangs on any role (including Incharge)
    setUser(null);
    setProfile(null);
    setRequests([]);
    setCertificates([]);
    setAuditLogs([]);
    setSummary(EMPTY_SUMMARY);
    setReports(null);
    setCertModalData(null);
    setToast(null);
    setAuthNotice(null);
    setActiveTab('overview');
    setStatusFilter('All');
    setSearchQuery('');
    setDebouncedSearch('');
    setCertSearch('');
    setDebouncedCertSearch('');
    // Notify server in background and always clear tokens inside api.logout()
    void api.logout();
  };

  const handleOpenCertificate = async (certificateNo: string) => {
    try {
      const detail = await api.getCertificateDetail(certificateNo);
      setCertModalData(detail);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Unable to open certificate.');
    }
  };

  const handleInchargeDecision = async (
    id: number,
    decision: 'approve' | 'reject',
    remarks: string
  ) => {
    const res = await api.inchargeDecision(id, decision, remarks);
    showToast(
      'success',
      decision === 'approve'
        ? `Forwarded ${res.request.request_code} to Administrator.`
        : `Rejected ${res.request.request_code} with remarks.`
    );
    await Promise.all([refreshSummary(), refreshRequests()]);
  };

  const handleAdminDecision = async (
    id: number,
    decision: 'approve' | 'reject',
    remarks: string
  ) => {
    const res = await api.adminDecision(id, decision, remarks);
    if (decision === 'approve' && res.certificate) {
      showToast(
        'success',
        `Issued Bonafide Certificate ${res.certificate.certificate_no}.`
      );
      await Promise.all([refreshSummary(), refreshRequests(), refreshCertificates()]);
      await handleOpenCertificate(res.certificate.certificate_no);
    } else {
      showToast('success', `Rejected ${res.request.request_code} with remarks.`);
      await Promise.all([refreshSummary(), refreshRequests()]);
    }
  };

  if (!user) {
    return (
      <LoginView
        meta={meta}
        notice={authNotice}
        onAuthenticated={handleAuthenticated}
      />
    );
  }

  const navItems: Array<{ id: ActiveTab; label: string; icon: typeof LayoutDashboard }> =
    user.role === 'student'
      ? [
          { id: 'overview', label: 'Overview', icon: LayoutDashboard },
          { id: 'apply', label: 'New Application', icon: FilePlus2 },
          { id: 'applications', label: 'My Applications', icon: ClipboardList },
          { id: 'certificates', label: 'My Certificates', icon: FileCheck2 },
          { id: 'profile', label: 'Profile', icon: User },
        ]
      : user.role === 'incharge'
        ? [
            { id: 'overview', label: 'Overview', icon: LayoutDashboard },
            { id: 'applications', label: 'Department Requests', icon: ClipboardList },
            { id: 'certificates', label: 'Issued Certificates', icon: FileCheck2 },
            { id: 'duplicate-check', label: 'Duplicate Checker', icon: ShieldAlert },
          ]
        : [
            { id: 'overview', label: 'Overview', icon: LayoutDashboard },
            { id: 'applications', label: 'All Applications', icon: ClipboardList },
            { id: 'certificates', label: 'Issued Certificates', icon: FileCheck2 },
            { id: 'duplicate-check', label: 'Duplicate Checker', icon: ShieldAlert },
            { id: 'reports', label: 'Reports', icon: BarChart3 },
            { id: 'audit', label: 'Audit Logs', icon: History },
          ];

  const kpiCards =
    user.role === 'student'
      ? [
          { label: 'Total Applications', value: summary.total, tone: 'text-slate-900' },
          { label: 'Pending Review', value: summary.pendingIncharge + summary.pendingAdmin, tone: 'text-amber-700' },
          { label: 'Issued Certificates', value: summary.issued, tone: 'text-emerald-700' },
          { label: 'Rejected', value: summary.rejected, tone: 'text-red-700' },
        ]
      : user.role === 'incharge'
        ? [
            { label: 'Pending Your Review', value: summary.pendingIncharge, tone: 'text-amber-700' },
            { label: 'Forwarded to Admin', value: summary.pendingAdmin, tone: 'text-blue-900' },
            { label: 'Issued Certificates', value: summary.issued, tone: 'text-emerald-700' },
            { label: 'Rejected', value: summary.rejected, tone: 'text-red-700' },
          ]
        : [
            { label: 'Pending Final Approval', value: summary.pendingAdmin, tone: 'text-blue-900' },
            { label: 'Issued Certificates', value: summary.activeCertificates, tone: 'text-emerald-700' },
            { label: 'Duplicates Blocked', value: summary.duplicatesBlocked, tone: 'text-red-700' },
            { label: 'Total Applications', value: summary.total, tone: 'text-slate-900' },
          ];

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Persistent Institutional Sidebar */}
      <aside className="no-print hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 bg-blue-950 text-white">
        <div className="px-5 py-5 border-b border-white/10 flex items-center gap-3">
          <div className="w-9 h-9 bg-white rounded p-1 flex items-center justify-center shrink-0">
            {crestFailed ? (
              <span className="font-serif font-bold text-blue-950 text-[10px]">EGS</span>
            ) : (
              <img
                src={CREST_URL}
                alt="College crest"
                referrerPolicy="no-referrer"
                decoding="async"
                width={28}
                height={28}
                onError={() => setCrestFailed(true)}
                className="w-full h-full object-contain"
              />
            )}
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold leading-tight truncate">Smart Bonafide</p>
            <p className="text-[11px] text-blue-200 truncate">{getRoleLabel(user.role)} Portal</p>
          </div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Main navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-md transition-colors cursor-pointer text-left ${
                  active
                    ? 'bg-white/15 text-white'
                    : 'text-blue-100/80 hover:bg-white/10 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-white/10 space-y-3">
          <div className="min-w-0">
            <p className="text-sm font-medium text-white truncate">{user.name}</p>
            <p className="text-xs text-blue-200 truncate">
              {user.role === 'student' && user.register_no ? user.register_no : user.department}
            </p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-blue-100 border border-white/20 rounded-md hover:bg-white/10 transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 md:pl-64 flex flex-col min-w-0">
        {/* Top Institutional Bar */}
        <header className="no-print sticky top-0 z-20 h-16 bg-white border-b border-slate-200 px-4 sm:px-8 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-slate-900 truncate">{meta.collegeName}</p>
            <p className="text-xs text-slate-500 truncate">
              {getRoleLabel(user.role)} Dashboard · {user.department}
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {user.role === 'student' && activeTab !== 'apply' && (
              <button
                type="button"
                onClick={() => setActiveTab('apply')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-900 rounded-md hover:bg-blue-800 transition-colors cursor-pointer whitespace-nowrap"
              >
                <FilePlus2 className="w-3.5 h-3.5" aria-hidden="true" />
                Apply Now
              </button>
            )}
            <button
              type="button"
              onClick={handleLogout}
              className="md:hidden inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              Sign Out
            </button>
          </div>
        </header>

        {/* Mobile Nav Strip */}
        <nav
          className="no-print md:hidden bg-white border-b border-slate-200 px-3 py-2 flex gap-1.5 overflow-x-auto"
          aria-label="Mobile navigation"
        >
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap cursor-pointer ${
                  active ? 'bg-blue-900 text-white' : 'text-slate-600 bg-slate-100'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <main className="no-print flex-1 p-4 sm:p-8 max-w-7xl w-full mx-auto space-y-6">
          {/* Feedback Toast */}
          {toast && (
            <div
              role="status"
              className={`px-4 py-3 text-sm rounded-md border flex items-center justify-between gap-4 ${
                toast.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-red-50 border-red-200 text-red-900'
              }`}
            >
              <span>{toast.message}</span>
              <button
                type="button"
                onClick={() => setToast(null)}
                className="text-xs font-medium underline cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          )}

          {/* OVERVIEW */}
          {activeTab === 'overview' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                    Welcome, {user.name}
                  </h1>
                  <p className="mt-1 text-sm text-slate-600">
                    {user.role === 'student'
                      ? 'Submit Bonafide Certificate applications, track approval status, and reuse issued certificates.'
                      : user.role === 'incharge'
                        ? `Verify student details and forward eligible requests for ${user.department}.`
                        : 'Grant final approval, issue official certificates, block duplicates, and monitor institutional reports.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('applications')}
                  className="text-xs font-medium text-blue-900 hover:underline cursor-pointer whitespace-nowrap"
                >
                  Open full queue
                </button>
              </div>

              {/* Flat Institutional Metric Strip */}
              <div className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200 rounded-md divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
                {kpiCards.map((card) => (
                  <div key={card.label} className="p-5">
                    <p className="text-xs font-medium text-slate-500">{card.label}</p>
                    <p className={`mt-2 text-3xl font-bold tabular-nums tracking-tight ${card.tone}`}>
                      {card.value}
                    </p>
                  </div>
                ))}
              </div>

              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="text-base font-semibold text-slate-900">
                    {user.role === 'student'
                      ? 'Recent Applications'
                      : user.role === 'incharge'
                        ? 'Department Approval Queue'
                        : 'Institution Application Queue'}
                  </h2>
                  <button
                    type="button"
                    onClick={() => setActiveTab('certificates')}
                    className="text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                  >
                    View issued certificates
                  </button>
                </div>

                {loadingData ? (
                  <div className="bg-white border border-slate-200 rounded-md p-10 text-center text-sm text-slate-500">
                    Loading applications...
                  </div>
                ) : (
                  <RequestTable
                    requests={requests.slice(0, 8)}
                    role={user.role}
                    onInchargeDecision={handleInchargeDecision}
                    onAdminDecision={handleAdminDecision}
                    onViewCertificate={handleOpenCertificate}
                  />
                )}
              </div>
            </div>
          )}

          {/* NEW APPLICATION */}
          {activeTab === 'apply' && user.role === 'student' && (
            <Suspense fallback={<ViewFallback />}>
              <ApplicationForm
                meta={meta}
                user={user}
                profile={profile}
                onSubmitted={(req) => {
                  showToast('success', `Application ${req.request_code} submitted to Class Incharge.`);
                  setActiveTab('applications');
                  setStatusFilter('All');
                  void refreshSummary();
                  void refreshRequests();
                }}
                onOpenExistingCertificate={handleOpenCertificate}
                onCancel={() => setActiveTab('overview')}
              />
            </Suspense>
          )}

          {/* APPLICATIONS TABLE WITH FILTERS */}
          {activeTab === 'applications' && (
            <div className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="text-xl font-bold tracking-tight text-slate-900">
                    {user.role === 'student'
                      ? 'My Applications'
                      : user.role === 'incharge'
                        ? 'Department Requests'
                        : 'All Applications'}
                  </h2>
                  <p className="mt-1 text-sm text-slate-600">
                    Filter by workflow stage or search by register number, name, or purpose.
                  </p>
                </div>
                <div className="relative w-full sm:w-72">
                  <Search
                    className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search request ID, reg no..."
                    className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-800/20 focus:border-blue-800"
                  />
                </div>
              </div>

              {/* Status Filter Tabs */}
              <div className="flex flex-wrap gap-2" role="tablist" aria-label="Filter applications by status">
                {['All', 'Pending Incharge', 'Pending Admin', 'Issued', 'Rejected'].map((status) => (
                  <button
                    key={status}
                    type="button"
                    role="tab"
                    aria-selected={statusFilter === status}
                    onClick={() => setStatusFilter(status)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                      statusFilter === status
                        ? 'bg-blue-900 text-white border-blue-900'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    {status}
                  </button>
                ))}
              </div>

              <RequestTable
                requests={requests}
                role={user.role}
                onInchargeDecision={handleInchargeDecision}
                onAdminDecision={handleAdminDecision}
                onViewCertificate={handleOpenCertificate}
              />
            </div>
          )}

          {/* CERTIFICATES */}
          {activeTab === 'certificates' && (
            <Suspense fallback={<ViewFallback />}>
              <CertificatesView
                certificates={certificates}
                search={certSearch}
                onSearchChange={setCertSearch}
                onOpenCertificate={handleOpenCertificate}
                isAdmin={user.role === 'admin'}
              />
            </Suspense>
          )}

          {/* DUPLICATE CHECKER */}
          {activeTab === 'duplicate-check' && user.role !== 'student' && (
            <Suspense fallback={<ViewFallback />}>
              <DuplicateCheckerView
                meta={meta}
                onOpenCertificate={handleOpenCertificate}
              />
            </Suspense>
          )}

          {/* REPORTS */}
          {activeTab === 'reports' && user.role === 'admin' && (
            <Suspense fallback={<ViewFallback />}>
              <AdminReportsView
                summary={summary}
                reports={reports}
                certificates={certificates}
              />
            </Suspense>
          )}

          {/* AUDIT LOGS */}
          {activeTab === 'audit' && user.role === 'admin' && (
            <Suspense fallback={<ViewFallback />}>
              <AuditLogsView logs={auditLogs} />
            </Suspense>
          )}

          {/* STUDENT PROFILE */}
          {activeTab === 'profile' && user.role === 'student' && profile && (
            <Suspense fallback={<ViewFallback />}>
              <StudentProfileView
                profile={profile}
                email={user.email}
                onUpdated={setProfile}
              />
            </Suspense>
          )}
        </main>
      </div>

      {/* Printable Certificate Modal */}
      {certModalData && (
        <Suspense fallback={null}>
          <CertificateModal
            collegeName={meta.collegeName}
            collegeLocation={meta.collegeLocation}
            certificate={certModalData.certificate}
            request={certModalData.request}
            studentProfile={certModalData.student_profile}
            onClose={() => setCertModalData(null)}
          />
        </Suspense>
      )}
    </div>
  );
}
