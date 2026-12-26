import { onAuthStateChanged } from 'firebase/auth';
import {
  BarChart3,
  ClipboardCheck,
  Database,
  FilePlus2,
  FileText,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  ShieldCheck,
  User,
  Users,
  X,
} from 'lucide-react';
import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { LoginView } from './components/LoginView';
import { RequestTable } from './components/RequestTable';
import { getRoleLabel } from './components/StatusText';
import {
  computeSummaryAndReports,
  getCertificateByNo,
  listAllUsers,
  listAuditLogs,
  listCertificates,
  listRequests,
  listStaffRoles,
  loadOrCreateUserContext,
  reviewRequestAsAdmin,
  reviewRequestAsIncharge,
  seedSampleRecords,
  signOutUser,
} from './lib/bonafideService';
import { auth, friendlyErrorMessage } from './lib/firebase';
import { ACADEMIC_YEARS, STANDARD_DEPARTMENTS, STANDARD_PURPOSES } from './lib/validation';
import type {
  AppMeta,
  AuditLogRecord,
  BonafideRequest,
  CertificateRecord,
  SafeUser,
  StaffRoleRecord,
  StudentProfile,
  UserRole,
} from './types';

const ApplicationForm = lazy(() =>
  import('./components/ApplicationForm').then((m) => ({ default: m.ApplicationForm }))
);
const CertificateModal = lazy(() =>
  import('./components/CertificateModal').then((m) => ({ default: m.CertificateModal }))
);
const CertificatesView = lazy(() =>
  import('./components/DashboardViews').then((m) => ({ default: m.CertificatesView }))
);
const DuplicateCheckerView = lazy(() =>
  import('./components/DashboardViews').then((m) => ({ default: m.DuplicateCheckerView }))
);
const AdminReportsView = lazy(() =>
  import('./components/DashboardViews').then((m) => ({ default: m.AdminReportsView }))
);
const AuditLogsView = lazy(() =>
  import('./components/DashboardViews').then((m) => ({ default: m.AuditLogsView }))
);
const StaffRolesView = lazy(() =>
  import('./components/DashboardViews').then((m) => ({ default: m.StaffRolesView }))
);
const StudentProfileView = lazy(() =>
  import('./components/DashboardViews').then((m) => ({ default: m.StudentProfileView }))
);

function ViewFallback() {
  return (
    <div className="bg-white border border-slate-200 rounded-lg p-6 text-sm text-slate-500">
      Loading view...
    </div>
  );
}

type NavTab =
  | 'overview'
  | 'apply'
  | 'applications'
  | 'certificates'
  | 'duplicates'
  | 'reports'
  | 'staff'
  | 'audit'
  | 'profile';

const DEFAULT_META: AppMeta = {
  collegeName: 'E.G.S. Pillay Engineering College',
  collegeLocation: 'Nagapattinam, Tamil Nadu — Autonomous · Affiliated to Anna University',
  departments: STANDARD_DEPARTMENTS,
  purposes: STANDARD_PURPOSES,
  academicYears: ACADEMIC_YEARS,
};

const CREST_URL = '/src/assets/images/college_crest_1798023438281.jpg';

export default function App() {
  const meta = DEFAULT_META;
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<SafeUser | null>(null);
  const [profile, setProfile] = useState<StudentProfile | null>(null);
  const [viewRoleOverride, setViewRoleOverride] = useState<UserRole | null>(null);
  const [loginNotice, setLoginNotice] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<NavTab>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [crestFailed, setCrestFailed] = useState(false);

  // Firestore data state
  const [allRequests, setAllRequests] = useState<BonafideRequest[]>([]);
  const [allCertificates, setAllCertificates] = useState<CertificateRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogRecord[]>([]);
  const [allUsers, setAllUsers] = useState<StudentProfile[]>([]);
  const [staffRoles, setStaffRoles] = useState<StaffRoleRecord[]>([]);
  const [loadingRequests, setLoadingRequests] = useState(false);
  const [loadingCerts, setLoadingCerts] = useState(false);
  const [loadingLogs, setLoadingLogs] = useState(false);
  const [seeding, setSeeding] = useState(false);

  // Filters & UI state
  const [statusFilter, setStatusFilter] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [certSearch, setCertSearch] = useState('');
  const [prefillRequest, setPrefillRequest] = useState<BonafideRequest | null>(null);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; message: string } | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const [certModalData, setCertModalData] = useState<{
    certificate: CertificateRecord;
    request: BonafideRequest | null;
  } | null>(null);

  const activeRole: UserRole =
    user?.actualRole === 'admin' && viewRoleOverride
      ? viewRoleOverride
      : user?.actualRole ?? 'student';

  const showToast = useCallback((type: 'ok' | 'err', message: string) => {
    setToast({ type, message });
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 5000);
  }, []);

  const clearClientState = useCallback((notice: string | null = null) => {
    setUser(null);
    setProfile(null);
    setViewRoleOverride(null);
    setAllRequests([]);
    setAllCertificates([]);
    setAuditLogs([]);
    setAllUsers([]);
    setStaffRoles([]);
    setCertModalData(null);
    setPrefillRequest(null);
    setMobileMenuOpen(false);
    setStatusFilter('All');
    setSearchQuery('');
    setCertSearch('');
    setActiveTab('overview');
    setToast(null);
    setLoginNotice(notice);
  }, []);

  // Auth Readiness Gate
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        setUser(null);
        setProfile(null);
        setViewRoleOverride(null);
        setAuthReady(true);
        return;
      }
      try {
        const ctx = await loadOrCreateUserContext(fbUser);
        setUser(ctx.user);
        setProfile(ctx.profile);
        setLoginNotice(null);
        setStatusFilter(
          ctx.user.actualRole === 'incharge'
            ? 'Pending Incharge'
            : ctx.user.actualRole === 'admin'
              ? 'Pending Admin'
              : 'All'
        );
      } catch (err) {
        showToast('err', friendlyErrorMessage(err, 'Unable to load your profile.'));
      } finally {
        setAuthReady(true);
      }
    });
    return unsubscribe;
  }, [showToast]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!certModalData) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setCertModalData(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [certModalData]);

  // Query scope uses actualRole so Admin switching preview views can demo seamlessly
  const queryRole: UserRole = user?.actualRole ?? 'student';

  const refreshRequests = useCallback(async () => {
    if (!user) return;
    setLoadingRequests(true);
    try {
      const list = await listRequests(queryRole, user.uid, user.department);
      setAllRequests(list);
    } catch (err) {
      showToast('err', friendlyErrorMessage(err, 'Unable to load applications.'));
    } finally {
      setLoadingRequests(false);
    }
  }, [user, queryRole, showToast]);

  const refreshCertificates = useCallback(async () => {
    if (!user) return;
    setLoadingCerts(true);
    try {
      const list = await listCertificates(queryRole, user.uid, user.department);
      setAllCertificates(list);
    } catch (err) {
      showToast('err', friendlyErrorMessage(err, 'Unable to load certificates.'));
    } finally {
      setLoadingCerts(false);
    }
  }, [user, queryRole, showToast]);

  const refreshAdminExtras = useCallback(async () => {
    if (!user || user.actualRole !== 'admin') return;
    setLoadingLogs(true);
    try {
      const [logs, users, roles] = await Promise.all([
        listAuditLogs(),
        listAllUsers(),
        listStaffRoles(),
      ]);
      setAuditLogs(logs);
      setAllUsers(users);
      setStaffRoles(roles);
    } catch (err) {
      showToast('err', friendlyErrorMessage(err, 'Unable to load admin records.'));
    } finally {
      setLoadingLogs(false);
    }
  }, [user, showToast]);

  useEffect(() => {
    if (!user) return;
    void refreshRequests();
    void refreshCertificates();
    if (user.actualRole === 'admin') {
      void refreshAdminExtras();
    }
  }, [user, refreshRequests, refreshCertificates, refreshAdminExtras]);

  // Filtered views (client-side = zero extra Firestore reads when typing/filtering!)
  const visibleRequests = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allRequests.filter((r) => {
      if (statusFilter !== 'All' && r.status !== statusFilter) return false;
      if (!q) return true;
      return (
        r.studentName.toLowerCase().includes(q) ||
        r.registerNo.toLowerCase().includes(q) ||
        r.purpose.toLowerCase().includes(q) ||
        r.requestCode.toLowerCase().includes(q) ||
        r.academicYear.toLowerCase().includes(q)
      );
    });
  }, [allRequests, statusFilter, searchQuery]);

  const visibleCertificates = useMemo(() => {
    const q = certSearch.trim().toLowerCase();
    return allCertificates.filter((c) => {
      if (!q) return true;
      return (
        c.certificateNo.toLowerCase().includes(q) ||
        c.studentName.toLowerCase().includes(q) ||
        c.registerNo.toLowerCase().includes(q) ||
        c.purpose.toLowerCase().includes(q) ||
        c.academicYear.toLowerCase().includes(q)
      );
    });
  }, [allCertificates, certSearch]);

  const { summary, reports } = useMemo(
    () =>
      computeSummaryAndReports(
        allRequests,
        allCertificates,
        auditLogs,
        allUsers.length,
        staffRoles.length,
        activeRole === 'admin'
      ),
    [allRequests, allCertificates, auditLogs, allUsers.length, staffRoles.length, activeRole]
  );

  const handleLogout = () => {
    const pending = signOutUser().catch(() => {});
    clearClientState('You have been signed out successfully.');
    void pending;
  };

  const handleSwitchPreviewRole = (role: UserRole) => {
    setViewRoleOverride(role);
    setActiveTab('overview');
    setSearchQuery('');
    setStatusFilter(
      role === 'incharge' ? 'Pending Incharge' : role === 'admin' ? 'Pending Admin' : 'All'
    );
    showToast('ok', `Viewing portal as ${getRoleLabel(role)}.`);
  };

  const handleOpenCertificate = async (certificateNo: string) => {
    if (!user) return;
    const cert = await getCertificateByNo(
      certificateNo,
      allCertificates,
      queryRole,
      user.uid,
      user.department
    );
    if (!cert) {
      showToast('err', 'Certificate record not found or not accessible.');
      return;
    }
    const linkedReq = allRequests.find((r) => r.id === cert.requestId) ?? null;
    setCertModalData({ certificate: cert, request: linkedReq });
  };

  const handleApplicationSubmitted = async (req: BonafideRequest) => {
    setPrefillRequest(null);
    setStatusFilter('All');
    setSearchQuery('');
    setActiveTab('applications');
    showToast('ok', `Application ${req.requestCode} saved to cloud. Status: Pending Incharge.`);
    await refreshRequests();
    if (user?.actualRole === 'admin') void refreshAdminExtras();
  };

  const handleInchargeDecision = async (
    req: BonafideRequest,
    decision: 'approve' | 'reject',
    remarks: string
  ) => {
    if (!user) return;
    await reviewRequestAsIncharge(req, decision, remarks, user);
    showToast(
      'ok',
      decision === 'approve'
        ? `${req.requestCode} approved and forwarded to Admin.`
        : `${req.requestCode} rejected with remarks saved.`
    );
    await refreshRequests();
    if (user.actualRole === 'admin') void refreshAdminExtras();
  };

  const handleAdminDecision = async (
    req: BonafideRequest,
    decision: 'approve' | 'reject',
    remarks: string
  ) => {
    if (!user) return;
    const res = await reviewRequestAsAdmin(req, decision, remarks, user);
    await Promise.all([refreshRequests(), refreshCertificates(), refreshAdminExtras()]);
    if (decision === 'approve' && res.certificate) {
      showToast('ok', `Certificate ${res.certificate.certificateNo} issued & saved permanently.`);
      setCertModalData({ certificate: res.certificate, request: req });
    } else {
      showToast('ok', `${req.requestCode} rejected with remarks saved.`);
    }
  };

  const handleSeedSample = async () => {
    if (!user || user.actualRole !== 'admin') return;
    setSeeding(true);
    try {
      const added = await seedSampleRecords(user);
      if (added === 0) {
        showToast('ok', 'Sample records are already loaded in Firestore.');
      } else {
        showToast('ok', `Loaded ${added} sample records permanently into Firestore.`);
        await Promise.all([refreshRequests(), refreshCertificates(), refreshAdminExtras()]);
      }
    } catch (err) {
      showToast('err', friendlyErrorMessage(err, 'Unable to load sample records.'));
    } finally {
      setSeeding(false);
    }
  };

  if (!authReady || !user || !profile) {
    return (
      <LoginView
        meta={meta}
        notice={loginNotice}
        authLoading={!authReady}
      />
    );
  }

  const navItems: Array<{ id: NavTab; label: string; icon: typeof LayoutDashboard }> =
    activeRole === 'student'
      ? [
          { id: 'overview', label: 'Dashboard', icon: LayoutDashboard },
          { id: 'apply', label: 'New Application', icon: FilePlus2 },
          { id: 'applications', label: 'My Applications', icon: ClipboardCheck },
          { id: 'certificates', label: 'My Certificates', icon: FileText },
          { id: 'profile', label: 'Profile', icon: User },
        ]
      : activeRole === 'incharge'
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
            { id: 'staff', label: 'Manage Staff', icon: Users },
            { id: 'audit', label: 'Audit Logs', icon: History },
          ];

  const activeNavLabel = navItems.find((i) => i.id === activeTab)?.label ?? 'Dashboard';

  const kpiCards =
    activeRole === 'student'
      ? [
          { label: 'Total Applications', value: summary.total, tone: 'text-slate-900' },
          {
            label: 'Pending Review',
            value: summary.pendingIncharge + summary.pendingAdmin,
            tone: 'text-amber-700',
          },
          { label: 'Issued Certificates', value: summary.issued, tone: 'text-emerald-700' },
          { label: 'Rejected', value: summary.rejected, tone: 'text-red-700' },
        ]
      : activeRole === 'incharge'
        ? [
            { label: 'Pending Incharge', value: summary.pendingIncharge, tone: 'text-amber-700' },
            { label: 'Forwarded to Admin', value: summary.pendingAdmin, tone: 'text-blue-900' },
            { label: 'Issued Certificates', value: summary.issued, tone: 'text-emerald-700' },
            { label: 'Rejected', value: summary.rejected, tone: 'text-red-700' },
          ]
        : [
            { label: 'Pending Admin', value: summary.pendingAdmin, tone: 'text-blue-900' },
            { label: 'Pending Incharge', value: summary.pendingIncharge, tone: 'text-amber-700' },
            { label: 'Issued Certificates', value: summary.activeCertificates, tone: 'text-emerald-700' },
            { label: 'Duplicates Blocked', value: summary.duplicatesBlocked, tone: 'text-slate-900' },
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
        className={`no-print fixed lg:sticky top-0 left-0 z-40 h-screen w-[256px] shrink-0 bg-white border-r border-slate-200 flex flex-col transition-transform duration-200 lg:translate-x-0 ${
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
                  decoding="async"
                  width={32}
                  height={32}
                  onError={() => setCrestFailed(true)}
                  className="w-8 h-8 object-contain"
                />
              )}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold text-slate-900 truncate leading-tight">
                Smart Bonafide
              </p>
              <p className="text-[11px] text-slate-500 truncate">{getRoleLabel(activeRole)}</p>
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

        {/* Admin Demo Role Switcher */}
        {user.actualRole === 'admin' && (
          <div className="px-3 pt-3 pb-2 border-b border-slate-200">
            <p className="px-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
              Demo Role View
            </p>
            <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-md">
              {(['student', 'incharge', 'admin'] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => {
                    handleSwitchPreviewRole(r);
                    setMobileMenuOpen(false);
                  }}
                  className={`py-1.5 text-[11px] font-medium rounded transition-colors cursor-pointer ${
                    activeRole === r
                      ? 'bg-white text-blue-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {r === 'incharge' ? 'Staff' : r === 'admin' ? 'Admin' : 'Student'}
                </button>
              ))}
            </div>
          </div>
        )}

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
          <p className="text-[11px] text-slate-500 truncate">{user.email}</p>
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
                {getRoleLabel(activeRole)} Portal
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
            {activeRole === 'student' && activeTab !== 'apply' && (
              <button
                type="button"
                onClick={() => {
                  setPrefillRequest(null);
                  setActiveTab('apply');
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-blue-900 rounded-md hover:bg-blue-800 transition-colors cursor-pointer whitespace-nowrap"
              >
                <FilePlus2 className="w-3.5 h-3.5" aria-hidden="true" />
                Apply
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
          {activeTab === 'overview' && (
            <>
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
                    Welcome back, {user.name}
                  </h1>
                  <p className="mt-1 text-sm text-slate-600">
                    {activeRole === 'student'
                      ? `${profile.department}${profile.registerNo ? ` · Register No ${profile.registerNo}` : ' · Complete your profile to auto-fill register number'}`
                      : activeRole === 'incharge'
                        ? `Reviewing Bonafide Certificate applications for ${user.department}.`
                        : `${meta.collegeName} · Permanent cloud storage via Firebase Firestore.`}
                  </p>
                </div>

                {user.actualRole === 'admin' && allRequests.length === 0 && (
                  <button
                    type="button"
                    onClick={handleSeedSample}
                    disabled={seeding}
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-blue-900 bg-blue-50 border border-blue-200 rounded-md hover:bg-blue-100 disabled:opacity-60 cursor-pointer"
                  >
                    <Database className="w-3.5 h-3.5" aria-hidden="true" />
                    {seeding ? 'Loading Sample Data...' : 'Load Sample Records for Demo'}
                  </button>
                )}
              </div>

              {/* KPI Strip */}
              <div className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200 rounded-lg divide-x divide-y lg:divide-y-0 divide-slate-200">
                {kpiCards.map((card) => (
                  <div key={card.label} className="p-4 sm:p-5">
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
                    {activeRole === 'student'
                      ? 'Your Applications'
                      : activeRole === 'incharge'
                        ? 'Department Applications Queue'
                        : 'Verification & Issuance Queue'}
                  </h2>
                </div>
                <RequestTable
                  role={activeRole}
                  requests={visibleRequests}
                  loading={loadingRequests}
                  statusFilter={statusFilter}
                  searchQuery={searchQuery}
                  onStatusFilterChange={setStatusFilter}
                  onSearchChange={setSearchQuery}
                  onInchargeDecision={activeRole === 'incharge' ? handleInchargeDecision : undefined}
                  onAdminDecision={activeRole === 'admin' ? handleAdminDecision : undefined}
                  onOpenCertificate={handleOpenCertificate}
                  onReapply={
                    activeRole === 'student'
                      ? (req) => {
                          setPrefillRequest(req);
                          setActiveTab('apply');
                        }
                      : undefined
                  }
                  emptyActionLabel={activeRole === 'student' ? 'Submit First Application' : undefined}
                  onEmptyAction={activeRole === 'student' ? () => setActiveTab('apply') : undefined}
                />
              </div>
            </>
          )}

          {activeTab === 'apply' && activeRole === 'student' && (
            <Suspense fallback={<ViewFallback />}>
              <ApplicationForm
                meta={meta}
                user={user}
                profile={profile}
                existingRequests={allRequests}
                prefill={prefillRequest}
                onSubmitted={handleApplicationSubmitted}
                onOpenCertificate={handleOpenCertificate}
                onCancelPrefill={() => setPrefillRequest(null)}
              />
            </Suspense>
          )}

          {activeTab === 'applications' && (
            <div className="space-y-4">
              <div>
                <h1 className="text-xl font-bold tracking-tight text-slate-900">
                  {activeRole === 'student' ? 'My Applications' : 'Application History & Review'}
                </h1>
                <p className="mt-1 text-sm text-slate-600">
                  Filter by status or search by register number, student name, or certificate purpose.
                </p>
              </div>
              <RequestTable
                role={activeRole}
                requests={visibleRequests}
                loading={loadingRequests}
                statusFilter={statusFilter}
                searchQuery={searchQuery}
                onStatusFilterChange={setStatusFilter}
                onSearchChange={setSearchQuery}
                onInchargeDecision={activeRole === 'incharge' ? handleInchargeDecision : undefined}
                onAdminDecision={activeRole === 'admin' ? handleAdminDecision : undefined}
                onOpenCertificate={handleOpenCertificate}
                onReapply={
                  activeRole === 'student'
                    ? (req) => {
                        setPrefillRequest(req);
                        setActiveTab('apply');
                      }
                    : undefined
                }
                emptyActionLabel={activeRole === 'student' ? 'Apply for Certificate' : undefined}
                onEmptyAction={activeRole === 'student' ? () => setActiveTab('apply') : undefined}
              />
            </div>
          )}

          {activeTab === 'certificates' && (
            <Suspense fallback={<ViewFallback />}>
              <CertificatesView
                certificates={visibleCertificates}
                loading={loadingCerts}
                searchQuery={certSearch}
                onSearchChange={setCertSearch}
                onOpenCertificate={handleOpenCertificate}
              />
            </Suspense>
          )}

          {activeTab === 'duplicates' && (activeRole === 'incharge' || activeRole === 'admin') && (
            <Suspense fallback={<ViewFallback />}>
              <DuplicateCheckerView meta={meta} onOpenCertificate={handleOpenCertificate} />
            </Suspense>
          )}

          {activeTab === 'reports' && activeRole === 'admin' && (
            <Suspense fallback={<ViewFallback />}>
              <AdminReportsView
                summary={summary}
                reports={reports}
                certificates={allCertificates}
                onSeedSample={handleSeedSample}
                seeding={seeding}
              />
            </Suspense>
          )}

          {activeTab === 'staff' && activeRole === 'admin' && (
            <Suspense fallback={<ViewFallback />}>
              <StaffRolesView
                meta={meta}
                adminUser={user}
                allUsers={allUsers}
                staffRoles={staffRoles}
                onChanged={refreshAdminExtras}
              />
            </Suspense>
          )}

          {activeTab === 'audit' && activeRole === 'admin' && (
            <Suspense fallback={<ViewFallback />}>
              <AuditLogsView logs={auditLogs} loading={loadingLogs} />
            </Suspense>
          )}

          {activeTab === 'profile' && activeRole === 'student' && (
            <Suspense fallback={<ViewFallback />}>
              <StudentProfileView
                meta={meta}
                profile={profile}
                onUpdated={(updated) => {
                  setProfile(updated);
                  setUser((prev) =>
                    prev
                      ? {
                          ...prev,
                          name: updated.name,
                          registerNo: updated.registerNo,
                          department: updated.department,
                        }
                      : prev
                  );
                  showToast('ok', 'Profile saved permanently.');
                }}
              />
            </Suspense>
          )}
        </main>
      </div>

      {certModalData && (
        <Suspense fallback={null}>
          <CertificateModal
            collegeName={meta.collegeName}
            collegeLocation={meta.collegeLocation}
            certificate={certModalData.certificate}
            request={certModalData.request}
            onClose={() => setCertModalData(null)}
          />
        </Suspense>
      )}
    </div>
  );
}
