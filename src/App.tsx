import {
  BarChart3,
  ClipboardCheck,
  FilePlus2,
  FileText,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  ShieldCheck,
  User,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { type AuthResponse, api, setOnUnauthorized, setSessionTokens } from './api';
import { ApplicationForm } from './components/ApplicationForm';
import { CertificateModal } from './components/CertificateModal';
import {
  AdminReportsView,
  AuditLogsView,
  CertificatesView,
  DuplicateCheckerView,
  StudentProfileView,
} from './components/DashboardViews';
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

type NavTab =
  | 'overview'
  | 'apply'
  | 'applications'
  | 'certificates'
  | 'duplicates'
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

const CREST_URL = '/src/assets/images/college_crest_1798023438281.jpg';

export default function App() {
  const [meta, setMeta] = useState<AppMeta>(DEFAULT_META);
  const [user, setUser] = useState<SafeUser | null>(null);
  const [profile, setProfile] = useState<StudentProfile | null>(null);
  const [loginNotice, setLoginNotice] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<NavTab>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [crestFailed, setCrestFailed] = useState(false);

  // Data state
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [reports, setReports] = useState<AdminReports | null>(null);
  const [requests, setRequests] = useState<BonafideRequest[]>([]);
  const [certificates, setCertificates] = useState<CertificateRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogRecord[]>([]);
  const [loadingRequests, setLoadingRequests] = useState(false);
  const [loadingCerts, setLoadingCerts] = useState(false);
  const [loadingLogs, setLoadingLogs] = useState(false);

  // Filters & interaction state
  const [statusFilter, setStatusFilter] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [certSearch, setCertSearch] = useState('');
  const [debouncedCertSearch, setDebouncedCertSearch] = useState('');
  const [prefillRequest, setPrefillRequest] = useState<BonafideRequest | null>(null);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; message: string } | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  // Certificate preview modal
  const [certModalData, setCertModalData] = useState<{
    certificate: CertificateRecord;
    request: BonafideRequest | null;
    student_profile: StudentProfile | null;
  } | null>(null);

  const clearClientState = useCallback((notice: string | null = null) => {
    setUser(null);
    setProfile(null);
    setSummary(null);
    setReports(null);
    setRequests([]);
    setCertificates([]);
    setAuditLogs([]);
    setCertModalData(null);
    setPrefillRequest(null);
    setMobileMenuOpen(false);
    setStatusFilter('All');
    setSearchQuery('');
    setDebouncedSearch('');
    setCertSearch('');
    setDebouncedCertSearch('');
    setActiveTab('overview');
    setToast(null);
    setLoginNotice(notice);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
  }, []);

  // Automatically redirect cleanly to Login on any 401 session expiry
  useEffect(() => {
    setOnUnauthorized((message) => {
      clearClientState(message || 'Your session expired. Please sign in again.');
    });
    return () => setOnUnauthorized(null);
  }, [clearClientState]);

  const showToast = useCallback((type: 'ok' | 'err', message: string) => {
    setToast({ type, message });
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 4500);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  // Close Certificate preview on Escape
  useEffect(() => {
    if (!certModalData) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setCertModalData(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [certModalData]);

  // Debounce search inputs so typing never spams serverless API calls
  useEffect(() => {
    const t = window.setTimeout(() => setDebouncedSearch(searchQuery), 250);
    return () => window.clearTimeout(t);
  }, [searchQuery]);

  useEffect(() => {
    const t = window.setTimeout(() => setDebouncedCertSearch(certSearch), 250);
    return () => window.clearTimeout(t);
  }, [certSearch]);

  useEffect(() => {
    api
      .getMeta()
      .then((res) => {
        if (res && res.collegeName) setMeta(res);
      })
      .catch(() => {
        // Keep fallback metadata
      });
  }, []);

  const refreshSummary = useCallback(async () => {
    try {
      const res = await api.getDashboardSummary();
      if (res?.summary) setSummary(res.summary);
      setReports(res?.reports ?? null);
    } catch {
      // ignore transient error
    }
  }, []);

  const refreshRequests = useCallback(async () => {
    setLoadingRequests(true);
    try {
      const res = await api.getRequests({ status: statusFilter, search: debouncedSearch });
      setRequests(Array.isArray(res?.requests) ? res.requests : []);
    } catch (err) {
      if (user) {
        showToast('err', err instanceof Error ? err.message : 'Unable to load applications.');
      }
    } finally {
      setLoadingRequests(false);
    }
  }, [statusFilter, debouncedSearch, showToast, user]);

  const refreshCertificates = useCallback(async () => {
    setLoadingCerts(true);
    try {
      const res = await api.getCertificates(debouncedCertSearch);
      setCertificates(Array.isArray(res?.certificates) ? res.certificates : []);
    } catch (err) {
      if (user) {
        showToast('err', err instanceof Error ? err.message : 'Unable to load certificates.');
      }
    } finally {
      setLoadingCerts(false);
    }
  }, [debouncedCertSearch, showToast, user]);

  const refreshAuditLogs = useCallback(async () => {
    if (user?.role !== 'admin') return;
    setLoadingLogs(true);
    try {
      const res = await api.getAuditLogs();
      setAuditLogs(Array.isArray(res?.logs) ? res.logs : []);
    } catch (err) {
      if (user) {
        showToast('err', err instanceof Error ? err.message : 'Unable to load audit logs.');
      }
    } finally {
      setLoadingLogs(false);
    }
  }, [user, showToast]);

  // Initial load on sign-in
  useEffect(() => {
    if (!user) return;
    void refreshSummary();
    if (user.role === 'admin') {
      void refreshAuditLogs();
    }
  }, [user, refreshSummary, refreshAuditLogs]);

  // Requests list updates only when statusFilter or debounced search changes
  useEffect(() => {
    if (!user) return;
    void refreshRequests();
  }, [user, refreshRequests]);

  // Certificates list updates only when debounced certificate search changes
  useEffect(() => {
    if (!user) return;
    void refreshCertificates();
  }, [user, refreshCertificates]);

  const handleAuthenticated = (auth: AuthResponse) => {
    setSessionTokens(auth.token, auth.csrfToken);
    setLoginNotice(null);
    setUser(auth.user);
    setProfile(auth.profile);
    setStatusFilter(
      auth.user.role === 'incharge'
        ? 'Pending Incharge'
        : auth.user.role === 'admin'
          ? 'Pending Admin'
          : 'All'
    );
    setSearchQuery('');
    setDebouncedSearch('');
    setCertSearch('');
    setDebouncedCertSearch('');
    setPrefillRequest(null);
    setActiveTab('overview');
  };

  // Instant, infallible sign-out: clears client state immediately so users are never trapped
  const handleLogout = () => {
    const logoutCall = api.logout();
    clearClientState('You have been signed out successfully.');
    void logoutCall;
  };

  const handleOpenCertificate = async (certificateNo: string) => {
    try {
      const data = await api.getCertificateDetail(certificateNo);
      setCertModalData(data);
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Unable to open certificate.');
    }
  };

  const handleApplicationSubmitted = async (req: BonafideRequest) => {
    setPrefillRequest(null);
    setStatusFilter('All');
    setSearchQuery('');
    setDebouncedSearch('');
    setActiveTab('applications');
    showToast('ok', `Application ${req.request_code} submitted. Status: Pending Incharge.`);
    await Promise.all([refreshSummary(), refreshRequests()]);
  };

  const handleInchargeDecision = async (
    id: number,
    decision: 'approve' | 'reject',
    remarks: string
  ) => {
    const res = await api.inchargeDecision(id, decision, remarks);
    showToast(
      'ok',
      decision === 'approve'
        ? `${res.request.request_code} approved and forwarded to Admin.`
        : `${res.request.request_code} rejected with remarks saved.`
    );
    await Promise.all([refreshSummary(), refreshRequests(), refreshCertificates()]);
  };

  const handleAdminDecision = async (
    id: number,
    decision: 'approve' | 'reject',
    remarks: string
  ) => {
    const res = await api.adminDecision(id, decision, remarks);
    if (decision === 'approve' && res.certificate) {
      showToast('ok', `Certificate ${res.certificate.certificate_no} issued successfully.`);
      await Promise.all([
        refreshSummary(),
        refreshRequests(),
        refreshCertificates(),
        refreshAuditLogs(),
      ]);
      void handleOpenCertificate(res.certificate.certificate_no);
    } else {
      showToast('ok', `${res.request.request_code} rejected with remarks saved.`);
      await Promise.all([
        refreshSummary(),
        refreshRequests(),
        refreshCertificates(),
        refreshAuditLogs(),
      ]);
    }
  };

  if (!user) {
    return (
      <LoginView
        meta={meta}
        notice={loginNotice}
        onAuthenticated={handleAuthenticated}
      />
    );
  }

  const navItems: Array<{ id: NavTab; label: string; icon: typeof LayoutDashboard }> =
    user.role === 'student'
      ? [
          { id: 'overview', label: 'Dashboard', icon: LayoutDashboard },
          { id: 'apply', label: 'New Application', icon: FilePlus2 },
          { id: 'applications', label: 'My Applications', icon: ClipboardCheck },
          { id: 'certificates', label: 'My Certificates', icon: FileText },
          { id: 'profile', label: 'Profile', icon: User },
        ]
      : user.role === 'incharge'
        ? [
            { id: 'overview', label: 'Dashboard', icon: LayoutDashboard },
            { id: 'applications', label: 'Student Requests', icon: ClipboardCheck },
            { id: 'certificates', label: 'Issued Records', icon: FileText },
            { id: 'duplicates', label: 'Duplicate Check', icon: ShieldCheck },
          ]
        : [
            { id: 'overview', label: 'Dashboard', icon: LayoutDashboard },
            { id: 'applications', label: 'Applications', icon: ClipboardCheck },
            { id: 'certificates', label: 'Certificates', icon: FileText },
            { id: 'duplicates', label: 'Duplicate Check', icon: ShieldCheck },
            { id: 'reports', label: 'Reports', icon: BarChart3 },
            { id: 'audit', label: 'Audit Logs', icon: History },
          ];

  const activeNavLabel = navItems.find((i) => i.id === activeTab)?.label ?? 'Dashboard';

  const kpiCards =
    user.role === 'student'
      ? [
          { label: 'Total Applications', value: summary?.total ?? 0, tone: 'text-slate-900' },
          {
            label: 'Pending Review',
            value: (summary?.pendingIncharge ?? 0) + (summary?.pendingAdmin ?? 0),
            tone: 'text-amber-700',
          },
          { label: 'Issued Certificates', value: summary?.issued ?? 0, tone: 'text-emerald-700' },
          { label: 'Rejected', value: summary?.rejected ?? 0, tone: 'text-red-700' },
        ]
      : user.role === 'incharge'
        ? [
            { label: 'Pending Incharge', value: summary?.pendingIncharge ?? 0, tone: 'text-amber-700' },
            { label: 'Forwarded to Admin', value: summary?.pendingAdmin ?? 0, tone: 'text-blue-900' },
            { label: 'Issued Certificates', value: summary?.issued ?? 0, tone: 'text-emerald-700' },
            { label: 'Rejected', value: summary?.rejected ?? 0, tone: 'text-red-700' },
          ]
        : [
            { label: 'Pending Admin', value: summary?.pendingAdmin ?? 0, tone: 'text-blue-900' },
            { label: 'Pending Incharge', value: summary?.pendingIncharge ?? 0, tone: 'text-amber-700' },
            { label: 'Issued Certificates', value: summary?.activeCertificates ?? 0, tone: 'text-emerald-700' },
            { label: 'Duplicates Blocked', value: summary?.duplicatesBlocked ?? 0, tone: 'text-slate-900' },
          ];

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Mobile Sidebar Backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/40 lg:hidden no-print"
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Left Sidebar Navigation */}
      <aside
        className={`no-print fixed lg:sticky top-0 left-0 z-40 h-screen w-[252px] shrink-0 bg-white border-r border-slate-200 flex flex-col transition-transform duration-200 lg:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-2">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-8 h-8 shrink-0 flex items-center justify-center">
              {crestFailed ? (
                <div className="w-8 h-8 bg-blue-950 text-white rounded flex items-center justify-center font-serif font-bold text-xs">
                  EGS
                </div>
              ) : (
                <img
                  src={CREST_URL}
                  alt="College emblem"
                  referrerPolicy="no-referrer"
                  onError={() => setCrestFailed(true)}
                  className="w-8 h-8 object-contain"
                />
              )}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold text-slate-900 truncate leading-tight">
                Smart Bonafide
              </p>
              <p className="text-[11px] text-slate-500 truncate">{getRoleLabel(user.role)}</p>
            </div>
          </div>
          <button
            type="button"
            className="lg:hidden p-1 text-slate-500 hover:text-slate-900"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Close navigation menu"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto" aria-label="Primary navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  setMobileMenuOpen(false);
                  if (item.id === 'apply') setPrefillRequest(null);
                }}
                className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-blue-900 text-white'
                    : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 bg-slate-50/70">
          <p className="text-xs font-semibold text-slate-900 truncate">{user.name}</p>
          <p className="text-[11px] text-slate-500 truncate">
            {user.register_no ? `${user.register_no} · ` : ''}
            {user.email}
          </p>
          <button
            type="button"
            onClick={handleLogout}
            className="mt-3 w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar Contract: Breadcrumb Left, Primary Action Right */}
        <header className="no-print sticky top-0 z-20 h-14 px-4 sm:px-6 bg-white border-b border-slate-200 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-1.5 text-slate-600 hover:text-slate-900 rounded"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-500 hidden sm:inline whitespace-nowrap">
                {getRoleLabel(user.role)} Portal
              </span>
              <span className="text-slate-300 hidden sm:inline" aria-hidden="true">
                /
              </span>
              <span className="font-semibold text-slate-900 truncate whitespace-nowrap">
                {activeNavLabel}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {user.role === 'student' && activeTab !== 'apply' && (
              <button
                type="button"
                onClick={() => {
                  setPrefillRequest(null);
                  setActiveTab('apply');
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-blue-900 rounded-md hover:bg-blue-800 transition-colors cursor-pointer whitespace-nowrap"
              >
                <FilePlus2 className="w-3.5 h-3.5" aria-hidden="true" />
                Apply Now
              </button>
            )}
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap lg:hidden"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              Sign Out
            </button>
          </div>
        </header>

        {/* Inline Toast Notification */}
        {toast && (
          <div
            role="status"
            className={`no-print mx-4 sm:mx-6 mt-4 px-4 py-3 text-sm border rounded-md flex items-center justify-between gap-3 ${
              toast.type === 'ok'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-red-50 border-red-200 text-red-900'
            }`}
          >
            <span>{toast.message}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="text-xs underline shrink-0 cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        <main className="flex-1 p-4 sm:p-6 max-w-[1320px] w-full mx-auto space-y-6">
          {/* Overview Page */}
          {activeTab === 'overview' && (
            <>
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
                    Welcome back, {user.name}
                  </h1>
                  <p className="mt-1 text-sm text-slate-600">
                    {user.role === 'student'
                      ? `${user.department}${user.register_no ? ` · Register No ${user.register_no}` : ''}`
                      : user.role === 'incharge'
                        ? `Reviewing Bonafide Certificate applications for ${user.department}.`
                        : `${meta.collegeName} · Final verification, duplicate checking, and issuance.`}
                  </p>
                </div>
              </div>

              {/* Single Flat Hairline KPI Strip */}
              <div className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200 rounded-lg divide-x divide-y lg:divide-y-0 divide-slate-200">
                {kpiCards.map((card) => (
                  <div key={card.label} className="p-5">
                    <p className="text-xs font-medium text-slate-500">{card.label}</p>
                    <p className={`mt-1.5 text-2xl sm:text-3xl font-bold tabular-nums ${card.tone}`}>
                      {card.value}
                    </p>
                  </div>
                ))}
              </div>

              {/* Primary Queue Table */}
              <div>
                <div className="flex items-center justify-between gap-3 mb-3">
                  <h2 className="text-sm font-semibold text-slate-900">
                    {user.role === 'student'
                      ? 'Your Applications'
                      : user.role === 'incharge'
                        ? 'Department Applications Queue'
                        : 'Verification & Issuance Queue'}
                  </h2>
                </div>
                <RequestTable
                  role={user.role}
                  requests={requests}
                  loading={loadingRequests}
                  statusFilter={statusFilter}
                  searchQuery={searchQuery}
                  onStatusFilterChange={setStatusFilter}
                  onSearchChange={setSearchQuery}
                  onInchargeDecision={user.role === 'incharge' ? handleInchargeDecision : undefined}
                  onAdminDecision={user.role === 'admin' ? handleAdminDecision : undefined}
                  onOpenCertificate={handleOpenCertificate}
                  onReapply={
                    user.role === 'student'
                      ? (req) => {
                          setPrefillRequest(req);
                          setActiveTab('apply');
                        }
                      : undefined
                  }
                  emptyActionLabel={user.role === 'student' ? 'Submit First Application' : undefined}
                  onEmptyAction={user.role === 'student' ? () => setActiveTab('apply') : undefined}
                />
              </div>
            </>
          )}

          {/* Student New Application */}
          {activeTab === 'apply' && user.role === 'student' && (
            <ApplicationForm
              meta={meta}
              user={user}
              profile={profile}
              prefill={prefillRequest}
              onSubmitted={handleApplicationSubmitted}
              onOpenCertificate={handleOpenCertificate}
              onCancelPrefill={() => setPrefillRequest(null)}
            />
          )}

          {/* Applications Full View */}
          {activeTab === 'applications' && (
            <div className="space-y-4">
              <div>
                <h1 className="text-xl font-bold tracking-tight text-slate-900">
                  {user.role === 'student' ? 'My Applications' : 'Application History & Review'}
                </h1>
                <p className="mt-1 text-sm text-slate-600">
                  Filter by status or search by register number, student name, or certificate purpose.
                </p>
              </div>
              <RequestTable
                role={user.role}
                requests={requests}
                loading={loadingRequests}
                statusFilter={statusFilter}
                searchQuery={searchQuery}
                onStatusFilterChange={setStatusFilter}
                onSearchChange={setSearchQuery}
                onInchargeDecision={user.role === 'incharge' ? handleInchargeDecision : undefined}
                onAdminDecision={user.role === 'admin' ? handleAdminDecision : undefined}
                onOpenCertificate={handleOpenCertificate}
                onReapply={
                  user.role === 'student'
                    ? (req) => {
                        setPrefillRequest(req);
                        setActiveTab('apply');
                      }
                    : undefined
                }
                emptyActionLabel={user.role === 'student' ? 'Apply for Certificate' : undefined}
                onEmptyAction={user.role === 'student' ? () => setActiveTab('apply') : undefined}
              />
            </div>
          )}

          {/* Certificates Registry */}
          {activeTab === 'certificates' && (
            <CertificatesView
              certificates={certificates}
              loading={loadingCerts}
              searchQuery={certSearch}
              onSearchChange={setCertSearch}
              onOpenCertificate={handleOpenCertificate}
            />
          )}

          {/* Duplicate Certificate Checker */}
          {activeTab === 'duplicates' && (user.role === 'incharge' || user.role === 'admin') && (
            <DuplicateCheckerView meta={meta} onOpenCertificate={handleOpenCertificate} />
          )}

          {/* Admin System Reports */}
          {activeTab === 'reports' && user.role === 'admin' && (
            <AdminReportsView summary={summary} reports={reports} certificates={certificates} />
          )}

          {/* Admin Audit Logs */}
          {activeTab === 'audit' && user.role === 'admin' && (
            <AuditLogsView logs={auditLogs} loading={loadingLogs} />
          )}

          {/* Student Profile */}
          {activeTab === 'profile' && user.role === 'student' && (
            profile ? (
              <StudentProfileView
                profile={profile}
                onUpdated={(updated) => {
                  setProfile(updated);
                  showToast('ok', 'Profile updated.');
                }}
              />
            ) : (
              <div className="max-w-2xl bg-white border border-slate-200 rounded-lg p-6 text-sm text-slate-600">
                Student profile details are not available right now. Please sign out and sign in again.
              </div>
            )
          )}
        </main>
      </div>

      {/* Certificate Preview & Print Modal */}
      {certModalData && (
        <CertificateModal
          collegeName={meta.collegeName}
          collegeLocation={meta.collegeLocation}
          certificate={certModalData.certificate}
          request={certModalData.request}
          studentProfile={certModalData.student_profile}
          onClose={() => setCertModalData(null)}
        />
      )}
    </div>
  );
}
