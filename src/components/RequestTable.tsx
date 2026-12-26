import { AlertTriangle, Eye, Printer, ShieldAlert, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { BonafideRequest, UserRole } from '../types';
import { StatusText, formatDateTime } from './StatusText';

interface RequestTableProps {
  requests: BonafideRequest[];
  role: UserRole;
  emptyMessage?: string;
  onInchargeDecision?: (id: number, decision: 'approve' | 'reject', remarks: string) => Promise<void>;
  onAdminDecision?: (id: number, decision: 'approve' | 'reject', remarks: string) => Promise<void>;
  onViewCertificate: (certificateNo: string) => void;
}

export function RequestTable({
  requests,
  role,
  emptyMessage = 'No applications match the current filter.',
  onInchargeDecision,
  onAdminDecision,
  onViewCertificate,
}: RequestTableProps) {
  const [selected, setSelected] = useState<BonafideRequest | null>(null);
  const [remarks, setRemarks] = useState('');
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    if (!selected) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) {
        setSelected(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selected, busy]);

  const openDetails = (row: BonafideRequest) => {
    setSelected(row);
    setRemarks('');
    setActionError(null);
  };

  const handleDecision = async (decision: 'approve' | 'reject') => {
    if (!selected) return;
    if (decision === 'reject' && remarks.trim().length < 5) {
      setActionError('Please enter clear rejection remarks (minimum 5 characters).');
      return;
    }
    setActionError(null);
    setBusy(true);
    try {
      if (role === 'incharge' && onInchargeDecision) {
        await onInchargeDecision(selected.id, decision, remarks.trim());
      } else if (role === 'admin' && onAdminDecision) {
        await onAdminDecision(selected.id, decision, remarks.trim());
      }
      setSelected(null);
      setRemarks('');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to save decision.');
    } finally {
      setBusy(false);
    }
  };

  const canReviewAsIncharge =
    role === 'incharge' && selected?.status === 'Pending Incharge' && Boolean(onInchargeDecision);
  const canReviewAsAdmin =
    role === 'admin' && selected?.status === 'Pending Admin' && Boolean(onAdminDecision);

  return (
    <>
      <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold text-slate-600 uppercase tracking-wider">
                <th className="py-3 px-4">Request ID</th>
                <th className="py-3 px-4">Student</th>
                <th className="py-3 px-4">Register No</th>
                <th className="py-3 px-4">Purpose</th>
                <th className="py-3 px-4">Year</th>
                <th className="py-3 px-4">Checks</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {requests.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 px-4 text-center text-sm text-slate-500">
                    {emptyMessage}
                  </td>
                </tr>
              ) : (
                requests.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-4 font-mono text-xs text-slate-700 whitespace-nowrap tabular-nums">
                      {row.request_code}
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-medium text-slate-900 whitespace-nowrap">{row.student_name}</p>
                      <p className="text-xs text-slate-500 whitespace-nowrap">{row.department}</p>
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-800 whitespace-nowrap tabular-nums">
                      {row.register_no}
                    </td>
                    <td className="py-3 px-4 text-slate-800 whitespace-nowrap">{row.purpose}</td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-700 whitespace-nowrap tabular-nums">
                      {row.academic_year}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      {row.duplicate_certificate_no ? (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-red-700">
                          <ShieldAlert className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          Duplicate
                        </span>
                      ) : row.error_flags.length > 0 ? (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-700">
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          {row.error_flags.length} {row.error_flags.length === 1 ? 'note' : 'notes'}
                        </span>
                      ) : (
                        <span className="text-xs text-slate-400">Clear</span>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <StatusText status={row.status} />
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        {row.linked_certificate_no && (
                          <button
                            type="button"
                            onClick={() => onViewCertificate(row.linked_certificate_no!)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded hover:bg-emerald-100 transition-colors cursor-pointer"
                          >
                            <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                            Certificate
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openDetails(row)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded hover:bg-slate-50 transition-colors cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                          {(role === 'incharge' && row.status === 'Pending Incharge') ||
                          (role === 'admin' && row.status === 'Pending Admin')
                            ? 'Review'
                            : 'View'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Application Detail & Approval Modal */}
      {selected && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/50 p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="request-detail-title"
          onClick={(e) => {
            if (e.target === e.currentTarget && !busy) {
              setSelected(null);
            }
          }}
        >
          <div className="w-full max-w-2xl bg-white border border-slate-200 rounded-md shadow-xl overflow-hidden my-8">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-3">
                  <h3 id="request-detail-title" className="text-base font-semibold text-slate-900">
                    Application {selected.request_code}
                  </h3>
                  <StatusText status={selected.status} />
                </div>
                <p className="mt-0.5 text-xs text-slate-500">
                  Submitted {formatDateTime(selected.created_at)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                aria-label="Close application details"
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-5 max-h-[75vh] overflow-y-auto">
              {/* Duplicate Warning */}
              {selected.duplicate_certificate_no && (
                <div className="p-3.5 bg-red-50 border border-red-200 rounded-md flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-2.5 text-xs text-red-900">
                    <ShieldAlert className="w-4 h-4 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
                    <div>
                      <p className="font-semibold">
                        Certificate already issued for this purpose and academic year.
                      </p>
                      <p className="mt-0.5 text-red-800">
                        Active certificate:{' '}
                        <span className="font-mono font-semibold">
                          {selected.duplicate_certificate_no}
                        </span>
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const certNo = selected.duplicate_certificate_no!;
                      setSelected(null);
                      onViewCertificate(certNo);
                    }}
                    className="px-3 py-1.5 text-xs font-medium text-white bg-red-800 rounded hover:bg-red-900 cursor-pointer whitespace-nowrap"
                  >
                    Open Existing
                  </button>
                </div>
              )}

              {/* Validation Warnings */}
              {selected.error_flags.length > 0 && (
                <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-md">
                  <p className="text-xs font-semibold text-amber-900 mb-1.5">
                    Intelligent Validation Notes
                  </p>
                  <ul className="space-y-1 text-xs text-amber-800 list-disc list-inside">
                    {selected.error_flags.map((flag, i) => (
                      <li key={`${flag.code}-${i}`}>{flag.message}</li>
                    ))}
                  </ul>
                </div>
              )}

              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4 text-sm">
                <div>
                  <dt className="text-xs text-slate-500">Student Name</dt>
                  <dd className="mt-0.5 font-medium text-slate-900">{selected.student_name}</dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Register Number</dt>
                  <dd className="mt-0.5 font-mono text-slate-900">{selected.register_no}</dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Department</dt>
                  <dd className="mt-0.5 text-slate-900">{selected.department}</dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Academic Year</dt>
                  <dd className="mt-0.5 font-mono text-slate-900">{selected.academic_year}</dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-xs text-slate-500">Purpose</dt>
                  <dd className="mt-0.5 font-medium text-slate-900">{selected.purpose}</dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-xs text-slate-500">Required Letter Details</dt>
                  <dd className="mt-1 p-3 bg-slate-50 border border-slate-200 rounded text-sm text-slate-800 leading-relaxed">
                    {selected.letter_details}
                  </dd>
                </div>
                {selected.student_profile && (
                  <>
                    <div>
                      <dt className="text-xs text-slate-500">Batch / Semester / Section</dt>
                      <dd className="mt-0.5 text-slate-800">
                        {selected.student_profile.batch_year} · Sem {selected.student_profile.semester}
                        {selected.student_profile.section ? ` · Sec ${selected.student_profile.section}` : ''}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-slate-500">Guardian / Phone</dt>
                      <dd className="mt-0.5 text-slate-800">
                        {selected.student_profile.guardian_name || '—'}
                        {selected.student_profile.phone ? ` · ${selected.student_profile.phone}` : ''}
                      </dd>
                    </div>
                  </>
                )}
              </dl>

              {/* Review Trail */}
              {(selected.incharge_remarks || selected.admin_remarks) && (
                <div className="pt-4 border-t border-slate-200 space-y-3">
                  <h4 className="text-xs font-semibold text-slate-700 uppercase tracking-wider">
                    Approval History
                  </h4>
                  {selected.incharge_remarks && (
                    <div className="pl-3 border-l-2 border-blue-900/40 text-xs">
                      <p className="font-medium text-slate-900">
                        Class Incharge: {selected.incharge_reviewed_by || 'Reviewed'}
                        <span className="ml-2 font-normal text-slate-500">
                          {formatDateTime(selected.incharge_reviewed_at)}
                        </span>
                      </p>
                      <p className="mt-0.5 text-slate-700">{selected.incharge_remarks}</p>
                    </div>
                  )}
                  {selected.admin_remarks && (
                    <div className="pl-3 border-l-2 border-emerald-700/40 text-xs">
                      <p className="font-medium text-slate-900">
                        Administrator: {selected.admin_reviewed_by || 'Reviewed'}
                        <span className="ml-2 font-normal text-slate-500">
                          {formatDateTime(selected.admin_reviewed_at)}
                        </span>
                      </p>
                      <p className="mt-0.5 text-slate-700">{selected.admin_remarks}</p>
                    </div>
                  )}
                </div>
              )}

              {/* Decision Controls */}
              {(canReviewAsIncharge || canReviewAsAdmin) && (
                <div className="pt-4 border-t border-slate-200 space-y-3">
                  <label htmlFor="review-remarks" className="block text-xs font-medium text-slate-700">
                    {canReviewAsIncharge
                      ? 'Class Incharge Remarks (mandatory if rejecting)'
                      : 'Administrator Remarks (mandatory if rejecting)'}
                  </label>
                  <textarea
                    id="review-remarks"
                    rows={3}
                    value={remarks}
                    onChange={(e) => setRemarks(e.target.value)}
                    placeholder={
                      canReviewAsIncharge
                        ? 'Enter verification notes or reason for rejection...'
                        : 'Enter final approval notes or reason for rejection...'
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-800/20 focus:border-blue-800"
                  />

                  {actionError && (
                    <div
                      role="alert"
                      className="px-3 py-2 text-xs text-red-800 bg-red-50 border border-red-200 rounded"
                    >
                      {actionError}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-end gap-2.5">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleDecision('reject')}
                      className="px-4 py-2 text-xs font-medium text-red-800 bg-white border border-red-300 rounded-md hover:bg-red-50 transition-colors cursor-pointer disabled:opacity-60"
                    >
                      {busy ? 'Saving...' : 'Reject Application'}
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleDecision('approve')}
                      className="px-4 py-2 text-xs font-medium text-white bg-blue-900 rounded-md hover:bg-blue-800 transition-colors cursor-pointer disabled:opacity-60"
                    >
                      {busy
                        ? 'Processing...'
                        : canReviewAsIncharge
                          ? 'Approve & Forward to Admin'
                          : 'Approve & Issue Certificate'}
                    </button>
                  </div>
                </div>
              )}

              {selected.linked_certificate_no && (
                <div className="pt-4 border-t border-slate-200 flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      const certNo = selected.linked_certificate_no!;
                      setSelected(null);
                      onViewCertificate(certNo);
                    }}
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-emerald-700 rounded-md hover:bg-emerald-800 cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                    Preview &amp; Print Certificate ({selected.linked_certificate_no})
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
