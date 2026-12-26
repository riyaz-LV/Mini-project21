import {
  CheckCircle2,
  Database,
  Download,
  FileText,
  Search,
  ShieldAlert,
  Trash2,
  UserPlus,
} from 'lucide-react';
import { type FormEvent, useState } from 'react';
import {
  assignStaffRole,
  checkDuplicateCertificateKey,
  removeStaffRole,
  updateStudentProfile,
} from '../lib/bonafideService';
import { friendlyErrorMessage } from '../lib/firebase';
import type {
  AdminReports,
  AppMeta,
  AuditLogRecord,
  CertificateKeyRecord,
  CertificateRecord,
  DashboardSummary,
  SafeUser,
  StaffRoleRecord,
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
                    {cert.certificateNo}
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap">
                    <div className="font-medium text-slate-900 text-xs sm:text-sm">{cert.studentName}</div>
                    <div className="text-[11px] text-slate-500">{cert.department}</div>
                  </td>
                  <td className="py-3 px-4 font-mono text-xs text-slate-700 whitespace-nowrap">
                    {cert.registerNo}
                  </td>
                  <td className="py-3 px-4 text-xs sm:text-sm text-slate-900">{cert.purpose}</td>
                  <td className="py-3 px-4 font-mono text-xs text-slate-700 whitespace-nowrap">
                    {cert.academicYear}
                  </td>
                  <td className="py-3 px-4 text-xs text-slate-500 whitespace-nowrap tabular-nums">
                    {formatShortDate(cert.issueDate)}
                  </td>
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => onOpenCertificate(cert.certificateNo)}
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
    keyRecord: CertificateKeyRecord | null;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleCheck = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setChecking(true);
    try {
      const res = await checkDuplicateCertificateKey(
        registerNo.trim().toUpperCase(),
        purpose,
        academicYear
      );
      setResult(res);
    } catch (err) {
      setError(friendlyErrorMessage(err, 'Unable to check duplicate records.'));
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="max-w-3xl bg-white border border-slate-200 rounded-lg p-5 sm:p-6">
      <h2 className="text-lg font-semibold text-slate-900">Duplicate Certificate Verification</h2>
      <p className="mt-1 text-sm text-slate-600">
        Verify whether a student already holds an active Bonafide Certificate in cloud records for
        a specific purpose and academic year before issuing a new one.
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
              {result.keyRecord && (
                <div className="mt-2 text-xs text-amber-900 space-y-1">
                  <p>
                    Certificate No:{' '}
                    <span className="font-mono font-semibold">{result.keyRecord.certificateNo}</span>
                  </p>
                  <p>Register No: {result.keyRecord.registerNo}</p>
                  <p>Academic Year: {result.keyRecord.academicYear}</p>
                  <button
                    type="button"
                    onClick={() => onOpenCertificate(result.keyRecord!.certificateNo)}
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
  onSeedSample,
  seeding,
}: {
  summary: DashboardSummary | null;
  reports: AdminReports | null;
  certificates: CertificateRecord[];
  onSeedSample?: () => void;
  seeding?: boolean;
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
      c.certificateNo,
      c.studentName,
      c.registerNo,
      c.department,
      c.purpose,
      c.academicYear,
      c.issueDate,
      c.issuedBy,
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
            Live counts computed directly from persistent Firebase Firestore records.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {onSeedSample && (
            <button
              type="button"
              onClick={onSeedSample}
              disabled={seeding}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-blue-900 bg-blue-50 border border-blue-200 rounded-md hover:bg-blue-100 disabled:opacity-60 cursor-pointer"
            >
              <Database className="w-3.5 h-3.5" aria-hidden="true" />
              {seeding ? 'Loading Sample Data...' : 'Load Sample Records'}
            </button>
          )}
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Export CSV
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200 rounded-lg divide-x divide-y lg:divide-y-0 divide-slate-200">
        <div className="p-5">
          <p className="text-xs text-slate-500">Registered Students</p>
          <p className="mt-1 text-2xl font-bold text-slate-900 tabular-nums">{reports.totalStudents}</p>
        </div>
        <div className="p-5">
          <p className="text-xs text-slate-500">Assigned Staff</p>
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
          {reports.byPurpose.length === 0 ? (
            <p className="text-xs text-slate-500">No applications yet.</p>
          ) : (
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
          )}
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-6">
          <h3 className="text-sm font-semibold text-slate-900 mb-4">Applications by Department</h3>
          {reports.byDepartment.length === 0 ? (
            <p className="text-xs text-slate-500">No applications yet.</p>
          ) : (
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
          )}
        </div>
      </div>
    </div>
  );
}

/* ---------------- Admin Staff Roles Management ---------------- */
export function StaffRolesView({
  meta,
  adminUser,
  allUsers,
  staffRoles,
  onChanged,
}: {
  meta: AppMeta;
  adminUser: SafeUser;
  allUsers: StudentProfile[];
  staffRoles: StaffRoleRecord[];
  onChanged: () => Promise<void>;
}) {
  const [selectedUid, setSelectedUid] = useState('');
  const [role, setRole] = useState<'incharge' | 'admin'>('incharge');
  const [department, setDepartment] = useState(meta.departments[0] ?? 'Computer Science and Engineering');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const handleAssign = async (e: FormEvent) => {
    e.preventDefault();
    const target = allUsers.find((u) => u.uid === selectedUid);
    if (!target) {
      setMsg({ type: 'err', text: 'Select a signed-in user first.' });
      return;
    }
    setBusy(true);
    setMsg(null);
    try {
      await assignStaffRole({
        targetUid: target.uid,
        role,
        department,
        displayName: target.name,
        email: target.email,
        adminUser,
      });
      await onChanged();
      setSelectedUid('');
      setMsg({ type: 'ok', text: `Assigned ${role} role to ${target.name}.` });
    } catch (err) {
      setMsg({ type: 'err', text: friendlyErrorMessage(err, 'Unable to assign role.') });
    } finally {
      setBusy(false);
    }
  };

  const handleRemove = async (rec: StaffRoleRecord) => {
    setBusy(true);
    setMsg(null);
    try {
      await removeStaffRole(rec.uid);
      await onChanged();
      setMsg({ type: 'ok', text: `Removed staff role from ${rec.displayName}.` });
    } catch (err) {
      setMsg({ type: 'err', text: friendlyErrorMessage(err, 'Unable to remove role.') });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="bg-white border border-slate-200 rounded-lg p-5 sm:p-6">
        <h2 className="text-lg font-semibold text-slate-900">Assign Class Incharge / Admin</h2>
        <p className="mt-1 text-sm text-slate-600">
          Once a faculty member signs in once with Google, select their account below to grant
          department Class Incharge or Admin privileges.
        </p>

        <form onSubmit={handleAssign} className="mt-5 grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
          <div>
            <label htmlFor="staff-user" className="block text-xs font-medium text-slate-700 mb-1.5">
              Registered User
            </label>
            <select
              id="staff-user"
              value={selectedUid}
              onChange={(e) => setSelectedUid(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
            >
              <option value="">Choose account...</option>
              {allUsers.map((u) => (
                <option key={u.uid} value={u.uid}>
                  {u.name} ({u.email})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="staff-role" className="block text-xs font-medium text-slate-700 mb-1.5">
              Role
            </label>
            <select
              id="staff-role"
              value={role}
              onChange={(e) => setRole(e.target.value as 'incharge' | 'admin')}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
            >
              <option value="incharge">Class Incharge</option>
              <option value="admin">Administrator</option>
            </select>
          </div>
          <div>
            <label htmlFor="staff-dept" className="block text-xs font-medium text-slate-700 mb-1.5">
              Department
            </label>
            <select
              id="staff-dept"
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
            >
              {meta.departments.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-3 flex items-center gap-3">
            <button
              type="submit"
              disabled={busy || !selectedUid}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-900 rounded-md hover:bg-blue-800 disabled:opacity-60 cursor-pointer"
            >
              <UserPlus className="w-4 h-4" aria-hidden="true" />
              {busy ? 'Saving...' : 'Assign Role'}
            </button>
            {msg && (
              <span className={`text-xs font-medium ${msg.type === 'ok' ? 'text-emerald-700' : 'text-red-700'}`}>
                {msg.text}
              </span>
            )}
          </div>
        </form>
      </div>

      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="p-4 border-b border-slate-200">
          <h3 className="text-sm font-semibold text-slate-900">Active Staff Assignments</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-slate-600">
                <th className="py-3 px-4">Name</th>
                <th className="py-3 px-4">Email</th>
                <th className="py-3 px-4">Role</th>
                <th className="py-3 px-4">Department</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {staffRoles.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 px-4 text-center text-slate-500">
                    No extra staff roles assigned yet. The primary Admin account has full access.
                  </td>
                </tr>
              ) : (
                staffRoles.map((rec) => (
                  <tr key={rec.uid}>
                    <td className="py-3 px-4 font-medium text-slate-900">{rec.displayName}</td>
                    <td className="py-3 px-4 text-slate-600">{rec.email}</td>
                    <td className="py-3 px-4 font-medium text-blue-900">{getRoleLabel(rec.role)}</td>
                    <td className="py-3 px-4 text-slate-700">{rec.department}</td>
                    <td className="py-3 px-4 text-right">
                      {rec.uid !== adminUser.uid && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleRemove(rec)}
                          className="inline-flex items-center gap-1 text-red-700 hover:underline cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          Remove
                        </button>
                      )}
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
          Immutable cloud record of submissions, approvals, rejections, duplicate blocks, and issued certificates.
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
                    {formatDateTime(log.createdAt)}
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap">
                    <span className="font-medium text-slate-900">{log.actorName}</span>
                    <span className="text-slate-500"> · {getRoleLabel(log.actorRole)}</span>
                  </td>
                  <td className="py-3 px-4 font-mono text-slate-800 whitespace-nowrap">
                    {log.action.replace(/_/g, ' ')}
                  </td>
                  <td className="py-3 px-4 font-mono text-blue-900 whitespace-nowrap">
                    {log.targetId}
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
  meta,
  profile,
  onUpdated,
}: {
  meta: AppMeta;
  profile: StudentProfile;
  onUpdated: (p: StudentProfile) => void;
}) {
  const [name, setName] = useState(profile.name);
  const [registerNo, setRegisterNo] = useState(profile.registerNo);
  const [department, setDepartment] = useState(profile.department);
  const [batchYear, setBatchYear] = useState(profile.batchYear);
  const [guardianName, setGuardianName] = useState(profile.guardianName);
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
      const updated = await updateStudentProfile(profile.uid, {
        name,
        registerNo,
        department,
        batchYear,
        semester,
        section,
        guardianName,
        phone,
      });
      onUpdated(updated);
      setMsg({ type: 'ok', text: 'Profile saved permanently in Firestore.' });
    } catch (err) {
      setMsg({
        type: 'err',
        text: friendlyErrorMessage(err, 'Unable to save profile.'),
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-2xl bg-white border border-slate-200 rounded-lg p-5 sm:p-6">
      <h2 className="text-lg font-semibold text-slate-900">Student Profile</h2>
      <p className="mt-1 text-sm text-slate-600">
        Keep your college details updated. These values are cross-checked during validation and
        printed on your Bonafide Certificates.
      </p>

      <p className="mt-4 text-xs text-slate-500">
        Signed-in email: <span className="font-mono text-slate-800">{profile.email}</span>
      </p>

      <form onSubmit={handleSave} className="mt-5 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="prof-name" className="block text-xs font-medium text-slate-700 mb-1.5">
              Full Name
            </label>
            <input
              id="prof-name"
              type="text"
              required
              maxLength={100}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-800/20"
            />
          </div>
          <div>
            <label htmlFor="prof-reg" className="block text-xs font-medium text-slate-700 mb-1.5">
              Register Number
            </label>
            <input
              id="prof-reg"
              type="text"
              maxLength={16}
              value={registerNo}
              onChange={(e) => setRegisterNo(e.target.value.toUpperCase())}
              placeholder="e.g., 22CSE045"
              className="w-full px-3.5 py-2 text-sm font-mono uppercase border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-800/20"
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="prof-dept" className="block text-xs font-medium text-slate-700 mb-1.5">
              Department
            </label>
            <select
              id="prof-dept"
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-blue-800/20"
            >
              {meta.departments.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="prof-batch" className="block text-xs font-medium text-slate-700 mb-1.5">
              Batch Year
            </label>
            <input
              id="prof-batch"
              type="text"
              maxLength={20}
              value={batchYear}
              onChange={(e) => setBatchYear(e.target.value)}
              placeholder="2023-2027"
              className="w-full px-3.5 py-2 text-sm font-mono border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-800/20"
            />
          </div>
          <div>
            <label htmlFor="prof-guardian" className="block text-xs font-medium text-slate-700 mb-1.5">
              Parent / Guardian Name
            </label>
            <input
              id="prof-guardian"
              type="text"
              maxLength={100}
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
              maxLength={10}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="9840112233"
              className="w-full px-3.5 py-2 text-sm font-mono border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-800/20"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="prof-sem" className="block text-xs font-medium text-slate-700 mb-1.5">
                Semester
              </label>
              <select
                id="prof-sem"
                value={semester}
                onChange={(e) => setSemester(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-blue-800/20"
              >
                {['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'].map((s) => (
                  <option key={s} value={s}>
                    {s}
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
                className="w-full px-3 py-2 text-sm uppercase border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-800/20"
              />
            </div>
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
