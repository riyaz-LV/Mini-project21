import { ArrowRight, GraduationCap, Shield, UserCheck } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { type AuthResponse, api } from '../api';
import type { AppMeta, UserRole } from '../types';

interface LoginViewProps {
  meta: AppMeta;
  notice?: string | null;
  onAuthenticated: (auth: AuthResponse) => void;
}

const CAMPUS_IMAGE_URL = '/src/assets/images/campus_architecture_1798023439543.jpg';
const CREST_IMAGE_URL = '/src/assets/images/college_crest_1798023438281.jpg';

export function LoginView({ meta, notice, onAuthenticated }: LoginViewProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [demoLoadingRole, setDemoLoadingRole] = useState<UserRole | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [campusFailed, setCampusFailed] = useState(false);
  const [crestFailed, setCrestFailed] = useState(false);

  // Registration state
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regNo, setRegNo] = useState('');
  const [regDept, setRegDept] = useState(meta.departments[0] ?? 'Computer Science and Engineering');
  const [regBatch, setRegBatch] = useState('2023-2027');
  const [regSem, setRegSem] = useState('V');
  const [regSection, setRegSection] = useState('A');
  const [regGuardian, setRegGuardian] = useState('');
  const [regPhone, setRegPhone] = useState('');

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const result = await api.login(email, password);
      onAuthenticated(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const result = await api.register({
        name: regName,
        email: regEmail,
        password: regPassword,
        register_no: regNo,
        department: regDept,
        batch_year: regBatch,
        semester: regSem,
        section: regSection,
        guardian_name: regGuardian,
        phone: regPhone,
      });
      onAuthenticated(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create student account.');
    } finally {
      setLoading(false);
    }
  };

  const handleDemoLogin = async (role: UserRole) => {
    setError(null);
    setDemoLoadingRole(role);
    try {
      const result = await api.demoLogin(role);
      onAuthenticated(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Demo login failed.');
    } finally {
      setDemoLoadingRole(null);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 grid grid-cols-1 lg:grid-cols-12 items-stretch">
      {/* Left Institutional Showcase Panel */}
      <div className="relative hidden lg:flex lg:col-span-6 flex-col justify-between overflow-hidden bg-blue-950 text-white">
        {!campusFailed && (
          <img
            src={CAMPUS_IMAGE_URL}
            alt="Engineering college campus courtyard"
            referrerPolicy="no-referrer"
            decoding="async"
            fetchPriority="high"
            onError={() => setCampusFailed(true)}
            className="absolute inset-0 w-full h-full object-cover"
          />
        )}
        <div
          className="absolute inset-0 bg-gradient-to-t from-blue-950 via-blue-950/80 to-blue-950/55"
          aria-hidden="true"
        />

        <div className="relative z-10 p-10 flex items-center gap-3.5">
          <div className="w-11 h-11 bg-white rounded-md p-1 flex items-center justify-center shrink-0">
            {crestFailed ? (
              <span className="font-serif font-bold text-blue-950 text-xs">EGS</span>
            ) : (
              <img
                src={CREST_IMAGE_URL}
                alt="College crest"
                referrerPolicy="no-referrer"
                decoding="async"
                width={36}
                height={36}
                onError={() => setCrestFailed(true)}
                className="w-full h-full object-contain"
              />
            )}
          </div>
          <div>
            <p className="text-sm font-semibold tracking-tight text-white leading-snug">
              {meta.collegeName}
            </p>
            <p className="text-xs text-blue-100/90">{meta.collegeLocation}</p>
          </div>
        </div>

        <div className="relative z-10 p-10 max-w-xl">
          <h1 className="text-3xl xl:text-[38px] font-bold tracking-tight leading-[1.15] text-white [text-wrap:balance]">
            Smart Bonafide Certificate System
          </h1>
          <p className="mt-4 text-[15px] leading-relaxed text-blue-100">
            Online certificate application, rule-based error detection, multi-stage approval by
            Class Incharge and Administrator, and automated duplicate certificate prevention.
          </p>

          <dl className="mt-8 pt-6 border-t border-white/20 grid grid-cols-3 gap-6 text-left">
            <div>
              <dt className="text-xs text-blue-200">Workflow</dt>
              <dd className="mt-1 text-sm font-semibold text-white">3-Stage Approval</dd>
            </div>
            <div>
              <dt className="text-xs text-blue-200">Validation</dt>
              <dd className="mt-1 text-sm font-semibold text-white">Rule-Based Checks</dd>
            </div>
            <div>
              <dt className="text-xs text-blue-200">Reuse Policy</dt>
              <dd className="mt-1 text-sm font-semibold text-white">Duplicate Blocked</dd>
            </div>
          </dl>
        </div>
      </div>

      {/* Right Authentication Column */}
      <div className="lg:col-span-6 flex items-center justify-center p-6 sm:p-10 lg:p-14 bg-white">
        <div className="w-full max-w-md">
          {/* Mobile Brand Header */}
          <div className="lg:hidden flex items-center gap-3 mb-8 pb-5 border-b border-slate-200">
            <div className="w-10 h-10 bg-white border border-slate-200 rounded-md p-1 flex items-center justify-center shrink-0">
              {crestFailed ? (
                <span className="font-serif font-bold text-blue-950 text-[10px]">EGS</span>
              ) : (
                <img
                  src={CREST_IMAGE_URL}
                  alt="College crest"
                  referrerPolicy="no-referrer"
                  decoding="async"
                  width={32}
                  height={32}
                  onError={() => setCrestFailed(true)}
                  className="w-full h-full object-contain"
                />
              )}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-slate-900 truncate">
                Smart Bonafide Certificate System
              </p>
              <p className="text-xs text-slate-500 truncate">{meta.collegeName}</p>
            </div>
          </div>

          <div className="flex items-center justify-between gap-4 mb-6">
            <div>
              <h2 className="text-2xl font-bold tracking-tight text-slate-900">
                {mode === 'login' ? 'Sign in to portal' : 'Student registration'}
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                {mode === 'login'
                  ? 'Access your Student, Class Incharge, or Admin dashboard.'
                  : 'Create your student account to apply for Bonafide Certificates.'}
              </p>
            </div>
          </div>

          {/* Segmented Mode Switch */}
          <div className="grid grid-cols-2 gap-1 p-1 mb-6 bg-slate-100 rounded-md" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              className={`py-2 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                mode === 'login'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'register'}
              onClick={() => {
                setMode('register');
                setError(null);
              }}
              className={`py-2 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                mode === 'register'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Register Student
            </button>
          </div>

          {notice && !error && (
            <div
              role="status"
              className="mb-5 px-4 py-3 text-sm text-blue-900 bg-blue-50 border border-blue-200 rounded-md"
            >
              {notice}
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="mb-5 px-4 py-3 text-sm text-red-800 bg-red-50 border border-red-200 rounded-md"
            >
              {error}
            </div>
          )}

          {mode === 'login' ? (
            <>
              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <label htmlFor="login-email" className="block text-xs font-medium text-slate-700 mb-1.5">
                    College Email Address
                  </label>
                  <input
                    id="login-email"
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="student@college.edu"
                    className="w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-800/20 focus:border-blue-800"
                  />
                </div>

                <div>
                  <label htmlFor="login-password" className="block text-xs font-medium text-slate-700 mb-1.5">
                    Password
                  </label>
                  <input
                    id="login-password"
                    type="password"
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-800/20 focus:border-blue-800"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading || demoLoadingRole !== null}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-medium text-white bg-blue-900 rounded-md hover:bg-blue-800 disabled:opacity-60 transition-colors cursor-pointer"
                >
                  {loading ? 'Signing in...' : 'Sign In'}
                  {!loading && <ArrowRight className="w-4 h-4" aria-hidden="true" />}
                </button>
              </form>

              {/* Quick Demo Role Access */}
              <div className="mt-8 pt-6 border-t border-slate-200">
                <p className="text-xs font-medium text-slate-700 mb-3">
                  Explore with a local demo account
                </p>
                <div className="space-y-2">
                  {(
                    [
                      {
                        role: 'student' as UserRole,
                        title: 'Student',
                        detail: 'Arun Kumar S · 22CSE045',
                        icon: GraduationCap,
                      },
                      {
                        role: 'incharge' as UserRole,
                        title: 'Class Incharge',
                        detail: 'Dr. Kavitha Raman · CSE',
                        icon: UserCheck,
                      },
                      {
                        role: 'admin' as UserRole,
                        title: 'Administrator',
                        detail: 'Mr. Subramanian V · Principal Office',
                        icon: Shield,
                      },
                    ] as const
                  ).map((item) => {
                    const Icon = item.icon;
                    const busy = demoLoadingRole === item.role;
                    return (
                      <button
                        key={item.role}
                        type="button"
                        onClick={() => handleDemoLogin(item.role)}
                        disabled={loading || demoLoadingRole !== null}
                        className="w-full flex items-center justify-between gap-3 px-3.5 py-2.5 text-left bg-slate-50 border border-slate-200 rounded-md hover:bg-blue-50/70 hover:border-blue-300 transition-colors cursor-pointer disabled:opacity-60"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <Icon className="w-4 h-4 text-blue-900 shrink-0" aria-hidden="true" />
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-slate-900 leading-tight">
                              {item.title}
                            </p>
                            <p className="text-xs text-slate-500 truncate">{item.detail}</p>
                          </div>
                        </div>
                        <span className="text-xs font-medium text-blue-900 whitespace-nowrap shrink-0">
                          {busy ? 'Opening...' : 'Enter'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          ) : (
            <form onSubmit={handleRegister} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label htmlFor="reg-name" className="block text-xs font-medium text-slate-700 mb-1">
                    Full Name
                  </label>
                  <input
                    id="reg-name"
                    type="text"
                    required
                    value={regName}
                    onChange={(e) => setRegName(e.target.value)}
                    placeholder="Priya Dharshini K"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-800/20 focus:border-blue-800"
                  />
                </div>
                <div>
                  <label htmlFor="reg-no" className="block text-xs font-medium text-slate-700 mb-1">
                    Register Number
                  </label>
                  <input
                    id="reg-no"
                    type="text"
                    required
                    value={regNo}
                    onChange={(e) => setRegNo(e.target.value.toUpperCase())}
                    placeholder="23CSE072"
                    className="w-full px-3 py-2 text-sm font-mono uppercase border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-800/20 focus:border-blue-800"
                  />
                </div>
                <div>
                  <label htmlFor="reg-batch" className="block text-xs font-medium text-slate-700 mb-1">
                    Batch
                  </label>
                  <input
                    id="reg-batch"
                    type="text"
                    required
                    value={regBatch}
                    onChange={(e) => setRegBatch(e.target.value)}
                    placeholder="2023-2027"
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-800/20 focus:border-blue-800"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="reg-dept" className="block text-xs font-medium text-slate-700 mb-1">
                    Department
                  </label>
                  <select
                    id="reg-dept"
                    value={regDept}
                    onChange={(e) => setRegDept(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-blue-800/20 focus:border-blue-800"
                  >
                    {meta.departments.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="reg-sem" className="block text-xs font-medium text-slate-700 mb-1">
                    Semester
                  </label>
                  <select
                    id="reg-sem"
                    value={regSem}
                    onChange={(e) => setRegSem(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-blue-800/20 focus:border-blue-800"
                  >
                    {['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'].map((s) => (
                      <option key={s} value={s}>
                        Semester {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="reg-section" className="block text-xs font-medium text-slate-700 mb-1">
                    Section
                  </label>
                  <input
                    id="reg-section"
                    type="text"
                    maxLength={2}
                    value={regSection}
                    onChange={(e) => setRegSection(e.target.value.toUpperCase())}
                    placeholder="A"
                    className="w-full px-3 py-2 text-sm uppercase border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-800/20 focus:border-blue-800"
                  />
                </div>
                <div>
                  <label htmlFor="reg-guardian" className="block text-xs font-medium text-slate-700 mb-1">
                    Parent / Guardian Name
                  </label>
                  <input
                    id="reg-guardian"
                    type="text"
                    value={regGuardian}
                    onChange={(e) => setRegGuardian(e.target.value)}
                    placeholder="Karthik S"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-800/20 focus:border-blue-800"
                  />
                </div>
                <div>
                  <label htmlFor="reg-phone" className="block text-xs font-medium text-slate-700 mb-1">
                    Mobile Number
                  </label>
                  <input
                    id="reg-phone"
                    type="tel"
                    value={regPhone}
                    onChange={(e) => setRegPhone(e.target.value)}
                    placeholder="9840112233"
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-800/20 focus:border-blue-800"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="reg-email" className="block text-xs font-medium text-slate-700 mb-1">
                    Email Address
                  </label>
                  <input
                    id="reg-email"
                    type="email"
                    required
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                    placeholder="priya@college.edu"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-800/20 focus:border-blue-800"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="reg-password" className="block text-xs font-medium text-slate-700 mb-1">
                    Password (min 8 characters)
                  </label>
                  <input
                    id="reg-password"
                    type="password"
                    required
                    minLength={8}
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                    placeholder="Create a strong password"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-800/20 focus:border-blue-800"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 text-sm font-medium text-white bg-blue-900 rounded-md hover:bg-blue-800 disabled:opacity-60 transition-colors cursor-pointer"
              >
                {loading ? 'Creating account...' : 'Create Student Account'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
