import { CheckCircle2, Download, FileText, Search, ShieldAlert } from 'lucide-react';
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

/* ---------------- Issued Certificates Registry ---------------- */
export function CertificatesView({
  certificates,
  loading,
  searchQuery,
  onSearchChange,
  onOpenCertificate,
}: {
  certificates: CertificateRecord[];
  loading: boolean;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onOpenCertificate: (certificateNo: string) => void;
}) {
  return (
    <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
      <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Issued Certificates</h2>
          <p className="text-xs text-slate-500">
            Preview, print, or save official Bonafide Certificates as PDF.
          </p>
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search certificate no, reg no..."
            className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-800/20 focus:border-blue-800"
          />
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-slate-600">
              <th className="py-3 px-4 whitespace-nowrap">Certificate No</th>
              <th className="py-3 px-4 whitespace-nowrap">Student</th>
              <th className="py-3 px-4 whitespace-nowrap">Register No</th>
              <th className="py-3 px-4 whitespace-nowrap">Purpose</th>
              <th className="py-3 px-4 whitespace-nowrap">Academic Year</th>
              <th className="py-3 px-4 whitespace-nowrap">Issued On</th>
              <th className="py-3 px-4 text-right whitespace-nowrap">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 text-sm">
            {loading ? (
              <tr>
                <td colSpan={7} className="py-8 px-4 text-center text-xs text-slate-500">
                  Loading certificates...
                </td>
              </tr>
            ) : certificates.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-12 px-4 text-center">
                  <p className="text-sm font-medium text-slate-900">No issued certificates yet</p>
                  <p className="mt-1 text-xs text-slate-500">
                    Certificates appear here after Administrator approval.
                  </p>
                </td>
              </tr>
            ) : (
              certificates.map((cert) => (
                <tr key={cert.id} className="hover:bg-slate-50/80 transition-colors">
                  <td className="py-3 px-4 font-mono text-xs font-semibold text-blue-900 whitespace-nowrap">
                    {cert.certificate_no}
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap">
                    <div className="font-medium text-slate-900 text-xs sm:text-sm">{cert.student_name}</div>
                    <div className="text-[11px] text-slate-500">{cert.department}</div>
                  </td>
                  <td className="py-3 px-4 font-mono text-xs text-slate-700 whitespace-nowrap">
                    {cert.register_no}
                  </td>
                  <td className="py-3 px-4 text-xs sm:text-sm text-slate-900">{cert.purpose}</td>
                  <td className="py-3 px-4 font-mono text-xs text-slate-700 whitespace-nowrap">
                    {cert.academic_year}
                  </td>
                  <td className="py-3 px-4 text-xs text-slate-500 whitespace-nowrap tabular-nums">
                    {formatShortDate(cert.issue_date)}
                  </td>
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => onOpenCertificate(cert.certificate_no)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-blue-900 rounded hover:bg-blue-800 cursor-pointer"
                    >
                      <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                      Preview / Print
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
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
  onOpenCertificate: (certificateNo: string) => void;
}) {
  const [registerNo, setRegisterNo] = useState('22CSE045');
  const [purpose, setPurpose] = useState('Education Loan');
  const [academicYear, setAcademicYear] = useState('2026-2027');
  const [checking, setChecking] = useState(false);
  const [result, setResult] = useState<{
    isDuplicate: boolean;
    message: string;
    certificate: CertificateRecord | null;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleCheck = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setChecking(true);
    try {
      const res = await api.checkDuplicate({
        register_no: registerNo.trim().toUpperCase(),
        purpose,
        academic_year: academicYear,
      });
      setResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to check duplicate records.');
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="max-w-3xl bg-white border border-slate-200 rounded-lg p-6">
      <h2 className="text-lg font-semibold text-slate-900">Duplicate Certificate Verification</h2>
      <p className="mt-1 text-sm text-slate-600">
        Verify whether a student already holds an active Bonafide Certificate for a specific purpose
        and academic year before approving or issuing a new one.
      </p>

      <form onSubmit={handleCheck} className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
        <div>
          <label htmlFor="dup-reg" className="block text-xs font-medium text-slate-700 mb-1.5">
            Register Number
          </label>
          <input
            id="dup-reg"
            type="text"
            required
            value={registerNo}
            onChange={(e) => setRegisterNo(e.target.value.toUpperCase())}
            placeholder="22CSE045"
            className="w-full px-3 py-2 text-sm font-mono uppercase border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-800/20"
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
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-blue-800/20"
          >
            {meta.purposes.filter((p) => p !== 'Other').map((p) => (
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
            className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-blue-800/20"
          >
            {meta.academicYears.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>
        <div className="sm:col-span-3">
          <button
            type="submit"
            disabled={checking}
            className="px-5 py-2.5 text-sm font-medium text-white bg-blue-900 rounded-md hover:bg-blue-800 disabled:opacity-60 cursor-pointer"
          >
            {checking ? 'Checking Records...' : 'Check Existing Certificates'}
          </button>
        </div>
      </form>

      {error && (
        <div className="mt-5 p-3.5 text-sm text-red-800 bg-red-50 border border-red-200 rounded-md">
          {error}
        </div>
      )}

      {result && (
        <div
          className={`mt-6 p-4 rounded-md border ${
            result.isDuplicate
              ? 'bg-amber-50 border-amber-300 text-amber-950'
              : 'bg-emerald-50 border-emerald-200 text-emerald-950'
          }`}
        >
          <div className="flex items-start gap-3">
            {result.isDuplicate ? (
              <ShieldAlert className="w-5 h-5 text-amber-800 shrink-0 mt-0.5" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
            )}
            <div>
              <p className="text-sm font-semibold">{result.message}</p>
              {result.certificate && (
                <div className="mt-2 text-xs text-amber-900 space-y-1">
                  <p>
                    Certificate No:{' '}
                    <span className="font-mono font-semibold">{result.certificate.certificate_no}</span>
                  </p>
                  <p>
                    Student: {result.certificate.student_name} ({result.certificate.register_no})
                  </p>
                  <p>Issued Date: {formatShortDate(result.certificate.issue_date)}</p>
                  <button
                    type="button"
                    onClick={() => onOpenCertificate(result.certificate!.certificate_no)}
                    className="mt-2 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-blue-900 rounded hover:bg-blue-800 cursor-pointer"
                  >
                    Reuse / Print Existing Certificate
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ---------------- Admin System Reports ---------------- */
export function AdminReportsView({
  summary,
  reports,
  certificates,
}: {
  summary: DashboardSummary | null;
  reports: AdminReports | null;
  certificates: CertificateRecord[];
}) {
  const handleExportCsv = () => {
    const header = [
      'Certificate No',
      'Student Name',
      'Register No',
      'Department',
      'Purpose',
      'Academic Year',
      'Issue Date',
      'Issued By',
    ];
    const rows = certificates.map((c) => [
      c.certificate_no,
      c.student_name,
      c.register_no,
      c.department,
      c.purpose,
      c.academic_year,
      c.issue_date,
      c.issued_by,
    ]);
    const csv = [header, ...rows]
      .map((line) => line.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'issued_bonafide_certificates.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  if (!summary || !reports) {
    return (
      <div className="bg-white border border-slate-200 rounded-lg p-8 text-center text-sm text-slate-500">
        Loading system reports...
      </div>
    );
  }

  const maxPurpose = Math.max(1, ...reports.byPurpose.map((p) => p.count));
  const maxDept = Math.max(1, ...reports.byDepartment.map((d) => d.count));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">System Reports &amp; Summary</h2>
          <p className="text-xs text-slate-500">
            Live counts computed directly from stored applications, certificates, and audit records.
          </p>
        </div>
        <button
          type="button"
          onClick={handleExportCsv}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" aria-hidden="true" />
          Export Issued Certificates CSV
        </button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200 rounded-lg divide-x divide-y lg:divide-y-0 divide-slate-200">
        <div className="p-5">
          <p className="text-xs text-slate-500">Registered Students</p>
          <p className="mt-1 text-2xl font-bold text-slate-900 tabular-nums">{reports.totalStudents}</p>
        </div>
        <div className="p-5">
          <p className="text-xs text-slate-500">Class Incharges</p>
          <p className="mt-1 text-2xl font-bold text-slate-900 tabular-nums">{reports.totalIncharges}</p>
        </div>
        <div className="p-5">
          <p className="text-xs text-slate-500">Duplicates Prevented</p>
          <p className="mt-1 text-2xl font-bold text-blue-900 tabular-nums">{summary.duplicatesBlocked}</p>
        </div>
        <div className="p-5">
          <p className="text-xs text-slate-500">Validation Warnings Flagged</p>
          <p className="mt-1 text-2xl font-bold text-amber-700 tabular-nums">{summary.warningsDetected}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-lg p-6">
          <h3 className="text-sm font-semibold text-slate-900 mb-4">Applications by Purpose</h3>
          <div className="space-y-3.5">
            {reports.byPurpose.map((item) => (
              <div key={item.purpose}>
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="text-slate-700">{item.purpose}</span>
                  <span className="font-mono font-medium text-slate-900 tabular-nums">{item.count}</span>
                </div>
                <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-blue-900 rounded-full"
                    style={{ width: `${(item.count / maxPurpose) * 100}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-6">
          <h3 className="text-sm font-semibold text-slate-900 mb-4">Applications by Department</h3>
          <div className="space-y-3.5">
            {reports.byDepartment.map((item) => (
              <div key={item.department}>
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="text-slate-700 truncate pr-4">{item.department}</span>
                  <span className="font-mono font-medium text-slate-900 tabular-nums">{item.count}</span>
                </div>
                <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-slate-700 rounded-full"
                    style={{ width: `${(item.count / maxDept) * 100}%` }}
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

/* ---------------- Admin Audit Logs ---------------- */
export function AuditLogsView({
  logs,
  loading,
}: {
  logs: AuditLogRecord[];
  loading: boolean;
}) {
  return (
    <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
      <div className="p-4 border-b border-slate-200">
        <h2 className="text-base font-semibold text-slate-900">Audit Activity Log</h2>
        <p className="text-xs text-slate-500">
          Record of logins, submissions, approvals, rejections, duplicate blocks, and issued certificates.
        </p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-slate-600">
              <th className="py-3 px-4 whitespace-nowrap">Timestamp</th>
              <th className="py-3 px-4 whitespace-nowrap">User</th>
              <th className="py-3 px-4 whitespace-nowrap">Action</th>
              <th className="py-3 px-4 whitespace-nowrap">Reference</th>
              <th className="py-3 px-4">Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 text-xs">
            {loading ? (
              <tr>
                <td colSpan={5} className="py-8 px-4 text-center text-slate-500">
                  Loading audit logs...
                </td>
              </tr>
            ) : logs.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-8 px-4 text-center text-slate-500">
                  No activity recorded yet.
                </td>
              </tr>
            ) : (
              logs.map((log) => (
                <tr key={log.id} className="hover:bg-slate-50/80">
                  <td className="py-3 px-4 font-mono text-slate-500 whitespace-nowrap tabular-nums">
                    {formatDateTime(log.created_at)}
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap">
                    <span className="font-medium text-slate-900">{log.user_name}</span>
                    <span className="text-slate-500"> · {getRoleLabel(log.user_role)}</span>
                  </td>
                  <td className="py-3 px-4 font-mono text-slate-800 whitespace-nowrap">
                    {log.action.replace(/_/g, ' ')}
                  </td>
                  <td className="py-3 px-4 font-mono text-blue-900 whitespace-nowrap">
                    {log.target_id}
                  </td>
                  <td className="py-3 px-4 text-slate-700">{log.details}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ---------------- Student Profile View ---------------- */
export function StudentProfileView({
  profile,
  onUpdated,
}: {
  profile: StudentProfile;
  onUpdated: (p: StudentProfile) => void;
}) {
  const [guardianName, setGuardianName] = useState(profile.guardian_name);
  const [phone, setPhone] = useState(profile.phone);
  const [semester, setSemester] = useState(profile.semester);
  const [section, setSection] = useState(profile.section);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    try {
      const res = await api.updateProfile({
        guardian_name: guardianName,
        phone,
        semester,
        section,
      });
      onUpdated(res.profile);
      setMsg({ type: 'ok', text: 'Student profile updated successfully.' });
    } catch (err) {
      setMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to save profile.',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-2xl bg-white border border-slate-200 rounded-lg p-6">
      <h2 className="text-lg font-semibold text-slate-900">Student Profile</h2>
      <p className="mt-1 text-sm text-slate-600">
        These details are cross-checked during application validation and included on your issued
        Bonafide Certificates.
      </p>

      <dl className="mt-5 pb-5 border-b border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
        <div>
          <dt className="text-xs text-slate-500">Full Name</dt>
          <dd className="mt-0.5 font-medium text-slate-900">{profile.full_name}</dd>
        </div>
        <div>
          <dt className="text-xs text-slate-500">Register Number</dt>
          <dd className="mt-0.5 font-mono font-medium text-slate-900">{profile.register_no}</dd>
        </div>
        <div>
          <dt className="text-xs text-slate-500">Department</dt>
          <dd className="mt-0.5 text-slate-900">{profile.department}</dd>
        </div>
        <div>
          <dt className="text-xs text-slate-500">Batch Year</dt>
          <dd className="mt-0.5 font-mono text-slate-900">{profile.batch_year}</dd>
        </div>
      </dl>

      <form onSubmit={handleSave} className="mt-5 space-y-4">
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
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-800/20"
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
              className="w-full px-3.5 py-2 text-sm font-mono border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-800/20"
            />
          </div>
          <div>
            <label htmlFor="prof-sem" className="block text-xs font-medium text-slate-700 mb-1.5">
              Current Semester
            </label>
            <select
              id="prof-sem"
              value={semester}
              onChange={(e) => setSemester(e.target.value)}
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-blue-800/20"
            >
              {['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'].map((s) => (
                <option key={s} value={s}>
                  Semester {s}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="prof-section" className="block text-xs font-medium text-slate-700 mb-1.5">
              Section
            </label>
            <input
              id="prof-section"
              type="text"
              maxLength={2}
              value={section}
              onChange={(e) => setSection(e.target.value.toUpperCase())}
              className="w-full px-3.5 py-2 text-sm uppercase border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-800/20"
            />
          </div>
        </div>

        {msg && (
          <p className={`text-xs font-medium ${msg.type === 'ok' ? 'text-emerald-700' : 'text-red-700'}`}>
            {msg.text}
          </p>
        )}

        <button
          type="submit"
          disabled={saving}
          className="px-5 py-2.5 text-sm font-medium text-white bg-blue-900 rounded-md hover:bg-blue-800 disabled:opacity-60 cursor-pointer"
        >
          {saving ? 'Saving...' : 'Save Profile Changes'}
        </button>
      </form>
    </div>
  );
}
