import { Download, Printer, Search, ShieldAlert, ShieldCheck } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { api } from '../api';
import type {
  AdminReports,
  AppMeta,
  AuditLogRecord,
  CertificateRecord,
  DashboardSummary,
  StudentProfile,
} from '../types';
import { formatDateTime, formatShortDate, getRoleLabel } from './StatusText';

/* ---------------- Issued Certificates Table ---------------- */
export function CertificatesView({
  certificates,
  search,
  onSearchChange,
  onOpenCertificate,
  isAdmin,
}: {
  certificates: CertificateRecord[];
  search: string;
  onSearchChange: (val: string) => void;
  onOpenCertificate: (certNo: string) => void;
  isAdmin: boolean;
}) {
  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900">Issued Certificates</h2>
          <p className="mt-1 text-sm text-slate-600">
            Active official Bonafide Certificates available for verification and instant reuse.
          </p>
        </div>
        <div className="relative w-full sm:w-72">
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search certificate no, reg no..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-800/20 focus:border-blue-800"
          />
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold text-slate-600 uppercase tracking-wider">
                <th className="py-3 px-4">Certificate No</th>
                <th className="py-3 px-4">Student</th>
                <th className="py-3 px-4">Register No</th>
                <th className="py-3 px-4">Purpose</th>
                <th className="py-3 px-4">Academic Year</th>
                <th className="py-3 px-4">Issue Date</th>
                {isAdmin && <th className="py-3 px-4">Issued By</th>}
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {certificates.length === 0 ? (
                <tr>
                  <td colSpan={isAdmin ? 8 : 7} className="py-12 px-4 text-center text-slate-500">
                    No issued certificates found.
                  </td>
                </tr>
              ) : (
                certificates.map((cert) => (
                  <tr key={cert.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-4 font-mono text-xs font-semibold text-blue-950 whitespace-nowrap">
                      {cert.certificate_no}
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-medium text-slate-900 whitespace-nowrap">{cert.student_name}</p>
                      <p className="text-xs text-slate-500 whitespace-nowrap">{cert.department}</p>
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-800 whitespace-nowrap">
                      {cert.register_no}
                    </td>
                    <td className="py-3 px-4 text-slate-800 whitespace-nowrap">{cert.purpose}</td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-700 whitespace-nowrap">
                      {cert.academic_year}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                      {formatShortDate(cert.issue_date)}
                    </td>
                    {isAdmin && (
                      <td className="py-3 px-4 text-xs text-slate-700 whitespace-nowrap">
                        {cert.issued_by}
                      </td>
                    )}
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onOpenCertificate(cert.certificate_no)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-blue-900 bg-blue-50 border border-blue-200 rounded hover:bg-blue-100 transition-colors cursor-pointer"
                      >
                        <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                        View &amp; Print
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

/* ---------------- Duplicate Certificate Checker ---------------- */
export function DuplicateCheckerView({
  meta,
  onOpenCertificate,
}: {
  meta: AppMeta;
  onOpenCertificate: (certNo: string) => void;
}) {
  const [registerNo, setRegisterNo] = useState('22CSE045');
  const [purpose, setPurpose] = useState(meta.purposes[0] ?? 'Education Loan');
  const [academicYear, setAcademicYear] = useState(meta.academicYears[1] ?? '2026-2027');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{
    isDuplicate: boolean;
    message: string;
    certificate: CertificateRecord | null;
  } | null>(null);

  const handleCheck = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await api.checkDuplicate({
        register_no: registerNo.trim().toUpperCase(),
        purpose,
        academic_year: academicYear,
      });
      setResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to check duplicates.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h2 className="text-xl font-bold tracking-tight text-slate-900">Duplicate Record Checker</h2>
        <p className="mt-1 text-sm text-slate-600">
          Verify whether a student already holds an active Bonafide Certificate for a given purpose
          and academic year before issuing another copy.
        </p>
      </div>

      <form
        onSubmit={handleCheck}
        className="bg-white border border-slate-200 rounded-md p-6 space-y-4"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label htmlFor="dup-reg" className="block text-xs font-medium text-slate-700 mb-1.5">
              Student Register Number
            </label>
            <input
              id="dup-reg"
              type="text"
              required
              value={registerNo}
              onChange={(e) => setRegisterNo(e.target.value.toUpperCase())}
              placeholder="22CSE045"
              className="w-full px-3.5 py-2 text-sm font-mono uppercase border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-800/20 focus:border-blue-800"
            />
          </div>
          <div>
            <label htmlFor="dup-purpose" className="block text-xs font-medium text-slate-700 mb-1.5">
              Purpose
            </label>
            <select
              id="dup-purpose"
              value={purpose}
              onChange={(e) => setPurpose(e.target.value)}
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-blue-800/20 focus:border-blue-800"
            >
              {meta.purposes
                .filter((p) => p !== 'Other')
                .map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
            </select>
          </div>
          <div>
            <label htmlFor="dup-year" className="block text-xs font-medium text-slate-700 mb-1.5">
              Academic Year
            </label>
            <select
              id="dup-year"
              value={academicYear}
              onChange={(e) => setAcademicYear(e.target.value)}
              className="w-full px-3.5 py-2 text-sm font-mono border border-slate-300 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-blue-800/20 focus:border-blue-800"
            >
              {meta.academicYears.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-blue-900 rounded-md hover:bg-blue-800 cursor-pointer disabled:opacity-60"
        >
          <Search className="w-3.5 h-3.5" aria-hidden="true" />
          {loading ? 'Checking records...' : 'Check Existing Certificate'}
        </button>
      </form>

      {error && (
        <div role="alert" className="px-4 py-3 text-sm text-red-800 bg-red-50 border border-red-200 rounded-md">
          {error}
        </div>
      )}

      {result && (
        <div
          className={`p-5 border rounded-md ${
            result.isDuplicate
              ? 'bg-red-50 border-red-200'
              : 'bg-emerald-50 border-emerald-200'
          }`}
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              {result.isDuplicate ? (
                <ShieldAlert className="w-5 h-5 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
              ) : (
                <ShieldCheck className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
              )}
              <div>
                <p
                  className={`text-sm font-semibold ${
                    result.isDuplicate ? 'text-red-900' : 'text-emerald-900'
                  }`}
                >
                  {result.message}
                </p>
                {result.certificate && (
                  <p className="mt-1 text-xs text-red-800">
                    Certificate{' '}
                    <span className="font-mono font-semibold">{result.certificate.certificate_no}</span>{' '}
                    issued to <strong>{result.certificate.student_name}</strong> on{' '}
                    {formatShortDate(result.certificate.issue_date)}.
                  </p>
                )}
              </div>
            </div>
            {result.certificate && (
              <button
                type="button"
                onClick={() => onOpenCertificate(result.certificate!.certificate_no)}
                className="px-3.5 py-2 text-xs font-medium text-white bg-red-800 rounded-md hover:bg-red-900 cursor-pointer whitespace-nowrap"
              >
                Reuse Certificate
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/* ---------------- Admin Reports ---------------- */
export function AdminReportsView({
  summary,
  reports,
  certificates,
}: {
  summary: DashboardSummary;
  reports: AdminReports | null;
  certificates: CertificateRecord[];
}) {
  const handleExportCsv = () => {
    const header = [
      'Certificate No',
      'Student Name',
      'Register No',
      'Department',
      'Academic Year',
      'Purpose',
      'Issue Date',
      'Issued By',
      'Status',
    ];
    const escape = (val: string) => `"${val.replace(/"/g, '""')}"`;
    const rows = certificates.map((c) =>
      [
        c.certificate_no,
        c.student_name,
        c.register_no,
        c.department,
        c.academic_year,
        c.purpose,
        c.issue_date,
        c.issued_by,
        c.status,
      ]
        .map(escape)
        .join(',')
    );
    const csv = [header.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bonafide-certificates-report-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const maxDept = Math.max(1, ...(reports?.byDepartment.map((d) => d.count) ?? [1]));
  const maxPurpose = Math.max(1, ...(reports?.byPurpose.map((p) => p.count) ?? [1]));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900">Institutional Reports</h2>
          <p className="mt-1 text-sm text-slate-600">
            Department-wise certificate volume, purpose breakdown, and duplicate prevention summary.
          </p>
        </div>
        <button
          type="button"
          onClick={handleExportCsv}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer whitespace-nowrap"
        >
          <Download className="w-3.5 h-3.5" aria-hidden="true" />
          Export Certificates CSV
        </button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Active Certificates', value: summary.activeCertificates },
          { label: 'Duplicates Blocked', value: summary.duplicatesBlocked },
          { label: 'Registered Students', value: reports?.totalStudents ?? 0 },
          { label: 'Department Incharges', value: reports?.totalIncharges ?? 0 },
        ].map((item) => (
          <div key={item.label} className="bg-white border border-slate-200 rounded-md p-4">
            <p className="text-xs text-slate-500">{item.label}</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-slate-900">{item.value}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-md p-6">
          <h3 className="text-sm font-semibold text-slate-900 mb-4">Applications by Department</h3>
          <div className="space-y-3">
            {(reports?.byDepartment ?? []).map((item) => (
              <div key={item.department}>
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="text-slate-700 truncate pr-3">{item.department}</span>
                  <span className="font-mono font-semibold text-slate-900 tabular-nums">
                    {item.count}
                  </span>
                </div>
                <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-blue-900 rounded-full"
                    style={{ width: `${Math.round((item.count / maxDept) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-md p-6">
          <h3 className="text-sm font-semibold text-slate-900 mb-4">Applications by Purpose</h3>
          <div className="space-y-3">
            {(reports?.byPurpose ?? []).map((item) => (
              <div key={item.purpose}>
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="text-slate-700 truncate pr-3">{item.purpose}</span>
                  <span className="font-mono font-semibold text-slate-900 tabular-nums">
                    {item.count}
                  </span>
                </div>
                <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-emerald-700 rounded-full"
                    style={{ width: `${Math.round((item.count / maxPurpose) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ---------------- Audit Logs ---------------- */
export function AuditLogsView({ logs }: { logs: AuditLogRecord[] }) {
  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold tracking-tight text-slate-900">Audit Logs</h2>
        <p className="mt-1 text-sm text-slate-600">
          Chronological record of submissions, approvals, rejections, certificate issuance, and
          duplicate blocks.
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold text-slate-600 uppercase tracking-wider">
                <th className="py-3 px-4">Timestamp</th>
                <th className="py-3 px-4">Actor</th>
                <th className="py-3 px-4">Action</th>
                <th className="py-3 px-4">Target</th>
                <th className="py-3 px-4">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-xs">
              {logs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 px-4 text-center text-slate-500">
                    No audit entries recorded yet.
                  </td>
                </tr>
              ) : (
                logs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-mono text-slate-600 whitespace-nowrap">
                      {formatDateTime(log.created_at)}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <p className="font-medium text-slate-900">{log.user_name}</p>
                      <p className="text-[11px] text-slate-500">{getRoleLabel(log.user_role)}</p>
                    </td>
                    <td className="py-3 px-4 font-mono font-medium text-blue-950 whitespace-nowrap">
                      {log.action}
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-700 whitespace-nowrap">
                      {log.target_id}
                    </td>
                    <td className="py-3 px-4 text-slate-700 max-w-md">{log.details}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

/* ---------------- Student Profile View ---------------- */
export function StudentProfileView({
  profile,
  email,
  onUpdated,
}: {
  profile: StudentProfile;
  email: string;
  onUpdated: (p: StudentProfile) => void;
}) {
  const [guardianName, setGuardianName] = useState(profile.guardian_name);
  const [phone, setPhone] = useState(profile.phone);
  const [semester, setSemester] = useState(profile.semester);
  const [section, setSection] = useState(profile.section);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setMessage(null);
    setError(null);
    setSaving(true);
    try {
      const res = await api.updateProfile({
        guardian_name: guardianName,
        phone,
        semester,
        section,
      });
      onUpdated(res.profile);
      setMessage('Profile details updated successfully.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h2 className="text-xl font-bold tracking-tight text-slate-900">Student Profile</h2>
        <p className="mt-1 text-sm text-slate-600">
          Verified institutional details used automatically on issued Bonafide Certificates.
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-md p-6">
        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 pb-5 mb-5 border-b border-slate-200 text-sm">
          <div>
            <dt className="text-xs text-slate-500">Full Name</dt>
            <dd className="mt-0.5 font-medium text-slate-900">{profile.full_name}</dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Register Number</dt>
            <dd className="mt-0.5 font-mono text-slate-900">{profile.register_no}</dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Department</dt>
            <dd className="mt-0.5 text-slate-900">{profile.department}</dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">College Email</dt>
            <dd className="mt-0.5 text-slate-900">{email}</dd>
          </div>
        </dl>

        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="prof-guardian" className="block text-xs font-medium text-slate-700 mb-1.5">
                Parent / Guardian Name
              </label>
              <input
                id="prof-guardian"
                type="text"
                value={guardianName}
                onChange={(e) => setGuardianName(e.target.value)}
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-800/20 focus:border-blue-800"
              />
            </div>
            <div>
              <label htmlFor="prof-phone" className="block text-xs font-medium text-slate-700 mb-1.5">
                Mobile Number (10 digits)
              </label>
              <input
                id="prof-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-3.5 py-2 text-sm font-mono border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-800/20 focus:border-blue-800"
              />
            </div>
            <div>
              <label htmlFor="prof-sem" className="block text-xs font-medium text-slate-700 mb-1.5">
                Semester
              </label>
              <select
                id="prof-sem"
                value={semester}
                onChange={(e) => setSemester(e.target.value)}
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-blue-800/20 focus:border-blue-800"
              >
                {['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'].map((s) => (
                  <option key={s} value={s}>
                    Semester {s}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="prof-sec" className="block text-xs font-medium text-slate-700 mb-1.5">
                Section
              </label>
              <input
                id="prof-sec"
                type="text"
                maxLength={2}
                value={section}
                onChange={(e) => setSection(e.target.value.toUpperCase())}
                className="w-full px-3.5 py-2 text-sm uppercase border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-800/20 focus:border-blue-800"
              />
            </div>
          </div>

          {message && (
            <div className="px-3.5 py-2.5 text-xs text-emerald-900 bg-emerald-50 border border-emerald-200 rounded-md">
              {message}
            </div>
          )}
          {error && (
            <div role="alert" className="px-3.5 py-2.5 text-xs text-red-800 bg-red-50 border border-red-200 rounded-md">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 text-xs font-medium text-white bg-blue-900 rounded-md hover:bg-blue-800 cursor-pointer disabled:opacity-60"
          >
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </form>
      </div>
    </div>
  );
}
