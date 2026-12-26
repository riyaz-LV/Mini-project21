import { AlertTriangle, Eye, FileText, RotateCcw, Search, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { BonafideRequest, UserRole } from '../types';
import { StatusText, formatDateTime, formatShortDate } from './StatusText';

interface RequestTableProps {
  role: UserRole;
  requests: BonafideRequest[];
  loading: boolean;
  statusFilter: string;
  searchQuery: string;
  onStatusFilterChange: (value: string) => void;
  onSearchChange: (value: string) => void;
  onInchargeDecision?: (id: number, decision: 'approve' | 'reject', remarks: string) => Promise<void>;
  onAdminDecision?: (id: number, decision: 'approve' | 'reject', remarks: string) => Promise<void>;
  onOpenCertificate: (certificateNo: string) => void;
  onReapply?: (req: BonafideRequest) => void;
  emptyActionLabel?: string;
  onEmptyAction?: () => void;
}

const STATUS_TABS = ['All', 'Pending Incharge', 'Pending Admin', 'Issued', 'Rejected'] as const;

export function RequestTable({
  role,
  requests,
  loading,
  statusFilter,
  searchQuery,
  onStatusFilterChange,
  onSearchChange,
  onInchargeDecision,
  onAdminDecision,
  onOpenCertificate,
  onReapply,
  emptyActionLabel,
  onEmptyAction,
}: RequestTableProps) {
  const [selected, setSelected] = useState<BonafideRequest | null>(null);
  const [remarks, setRemarks] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const openDetails = (req: BonafideRequest) => {
    setSelected(req);
    setRemarks('');
    setActionError(null);
  };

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

  const handleDecision = async (decision: 'approve' | 'reject') => {
    if (!selected) return;
    setActionError(null);

    if (decision === 'reject' && remarks.trim().length < 5) {
      setActionError('Please enter rejection remarks (at least 5 characters) before rejecting.');
      return;
    }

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

  return (
    <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
      {/* Toolbar: Segmented Status Filter + Search */}
      <div className="p-4 border-b border-slate-200 flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-md w-fit">
          {STATUS_TABS.map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => onStatusFilterChange(tab)}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                statusFilter === tab
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        <div className="relative w-full xl:w-72">
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search register no, name, purpose..."
            aria-label="Search applications"
            className="w-full pl-9 pr-3 py-2 text-xs text-slate-900 bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-800/20 focus:border-blue-800"
          />
        </div>
      </div>

      {/* Table Content */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-slate-600">
              <th className="py-3 px-4 whitespace-nowrap">Request ID</th>
              {role !== 'student' && (
                <>
                  <th className="py-3 px-4 whitespace-nowrap">Student</th>
                  <th className="py-3 px-4 whitespace-nowrap">Register No</th>
                </>
              )}
              <th className="py-3 px-4 whitespace-nowrap">Purpose</th>
              <th className="py-3 px-4 whitespace-nowrap">Academic Year</th>
              <th className="py-3 px-4 whitespace-nowrap">Status</th>
              <th className="py-3 px-4 whitespace-nowrap">Submitted</th>
              <th className="py-3 px-4 text-right whitespace-nowrap">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 text-sm">
            {loading ? (
              Array.from({ length: 4 }).map((_, i) => (
                <tr key={i}>
                  <td colSpan={role === 'student' ? 6 : 8} className="py-4 px-4">
                    <div className="h-4 bg-slate-100 rounded animate-pulse w-3/4" />
                  </td>
                </tr>
              ))
            ) : requests.length === 0 ? (
              <tr>
                <td colSpan={role === 'student' ? 6 : 8} className="py-12 px-4 text-center">
                  <p className="text-sm font-medium text-slate-900">No applications found</p>
                  <p className="mt-1 text-xs text-slate-500">
                    Try adjusting your status filter or search query.
                  </p>
                  {emptyActionLabel && onEmptyAction && (
                    <button
                      type="button"
                      onClick={onEmptyAction}
                      className="mt-4 px-4 py-2 text-xs font-medium text-white bg-blue-900 rounded-md hover:bg-blue-800 cursor-pointer"
                    >
                      {emptyActionLabel}
                    </button>
                  )}
                </td>
              </tr>
            ) : (
              requests.map((req) => (
                <tr key={req.id} className="hover:bg-slate-50/80 transition-colors">
                  <td className="py-3 px-4 font-mono text-xs text-slate-700 whitespace-nowrap tabular-nums">
                    {req.request_code}
                  </td>
                  {role !== 'student' && (
                    <>
                      <td className="py-3 px-4 text-slate-900 font-medium whitespace-nowrap">
                        <div>{req.student_name}</div>
                        <div className="text-[11px] font-normal text-slate-500 truncate max-w-[200px]">
                          {req.department}
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-slate-700 whitespace-nowrap">
                        {req.register_no}
                      </td>
                    </>
                  )}
                  <td className="py-3 px-4 text-slate-900">
                    <div className="font-medium text-xs sm:text-sm">{req.purpose}</div>
                    {req.duplicate_certificate_no && (
                      <div className="mt-0.5 text-[11px] text-amber-800">
                        Existing cert: {req.duplicate_certificate_no}
                      </div>
                    )}
                    {!req.duplicate_certificate_no && (req.error_flags ?? []).length > 0 && (
                      <div className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-amber-700">
                        <AlertTriangle className="w-3 h-3" aria-hidden="true" />
                        {(req.error_flags ?? []).length} review note{(req.error_flags ?? []).length > 1 ? 's' : ''}
                      </div>
                    )}
                  </td>
                  <td className="py-3 px-4 font-mono text-xs text-slate-700 whitespace-nowrap tabular-nums">
                    {req.academic_year}
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap">
                    <StatusText status={req.status} />
                  </td>
                  <td className="py-3 px-4 text-xs text-slate-500 whitespace-nowrap tabular-nums">
                    {formatShortDate(req.created_at)}
                  </td>
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    <div className="inline-flex items-center justify-end gap-2">
                      {req.status === 'Issued' && req.linked_certificate_no && (
                        <button
                          type="button"
                          onClick={() => onOpenCertificate(req.linked_certificate_no!)}
                          className="inline-flex items-center gap-1 text-xs font-medium text-blue-900 hover:underline cursor-pointer"
                        >
                          <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                          Certificate
                        </button>
                      )}
                      {role === 'student' && req.status === 'Rejected' && onReapply && (
                        <button
                          type="button"
                          onClick={() => onReapply(req)}
                          className="inline-flex items-center gap-1 text-xs font-medium text-blue-900 hover:underline cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                          Re-apply
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => openDetails(req)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 border border-slate-300 rounded hover:bg-slate-100 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                        {(role === 'incharge' && req.status === 'Pending Incharge') ||
                        (role === 'admin' && req.status === 'Pending Admin')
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

      {/* Application Detail & Approval Modal */}
      {selected && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-slate-900/50"
          role="dialog"
          aria-modal="true"
          aria-labelledby="request-detail-title"
          onClick={(e) => {
            if (e.target === e.currentTarget && !busy) setSelected(null);
          }}
        >
          <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-white border border-slate-200 rounded-lg shadow-xl">
            <div className="sticky top-0 flex items-center justify-between gap-4 px-6 py-4 bg-white border-b border-slate-200">
              <div>
                <h3 id="request-detail-title" className="text-base font-semibold text-slate-900">
                  Application {selected.request_code}
                </h3>
                <div className="mt-1 flex items-center gap-2 text-xs text-slate-500">
                  <StatusText status={selected.status} />
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">Submitted {formatDateTime(selected.created_at)}</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded cursor-pointer"
                aria-label="Close details"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="p-6 space-y-5">
              {/* Duplicate Certificate Alert for Reviewers */}
              {selected.duplicate_certificate_no && (
                <div className="p-4 bg-amber-50 border border-amber-300 rounded-md text-xs text-amber-950">
                  <p className="font-semibold">
                    Certificate already issued for this purpose and academic year.
                  </p>
                  <p className="mt-1 text-amber-900">
                    Existing certificate number:{' '}
                    <span className="font-mono font-semibold">{selected.duplicate_certificate_no}</span>.
                    Approving a duplicate certificate is blocked by the system.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      const certNo = selected.duplicate_certificate_no!;
                      setSelected(null);
                      onOpenCertificate(certNo);
                    }}
                    className="mt-2 font-medium text-blue-900 underline cursor-pointer"
                  >
                    Open existing certificate
                  </button>
                </div>
              )}

              {/* Student Details Grid */}
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4 text-sm">
                <div>
                  <dt className="text-xs text-slate-500">Student Name</dt>
                  <dd className="mt-0.5 font-medium text-slate-900">{selected.student_name}</dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Register Number</dt>
                  <dd className="mt-0.5 font-mono font-medium text-slate-900">{selected.register_no}</dd>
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
                {selected.student_profile && (
                  <>
                    <div>
                      <dt className="text-xs text-slate-500">Batch / Semester / Section</dt>
                      <dd className="mt-0.5 text-xs text-slate-800">
                        {selected.student_profile.batch_year} · Sem {selected.student_profile.semester} · Sec{' '}
                        {selected.student_profile.section}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-slate-500">Guardian / Contact</dt>
                      <dd className="mt-0.5 text-xs text-slate-800">
                        {selected.student_profile.guardian_name || '—'} ·{' '}
                        <span className="font-mono">{selected.student_profile.phone || '—'}</span>
                      </dd>
                    </div>
                  </>
                )}
              </dl>

              {/* Required Letter Details */}
              <div className="pt-4 border-t border-slate-200">
                <p className="text-xs text-slate-500 mb-1.5">Required Letter Details</p>
                <p className="text-sm text-slate-800 leading-relaxed bg-slate-50 border border-slate-200 rounded-md p-3.5">
                  {selected.letter_details}
                </p>
              </div>

              {/* Validation Review Notes */}
              {(selected.error_flags ?? []).length > 0 && (
                <div className="pt-4 border-t border-slate-200">
                  <p className="text-xs font-semibold text-amber-900 mb-2">
                    Validation Review Notes
                  </p>
                  <ul className="space-y-1.5 text-xs text-amber-800">
                    {(selected.error_flags ?? []).map((flag, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                        <span>{flag.message}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Reviewer Remarks History */}
              {(selected.incharge_remarks || selected.admin_remarks) && (
                <div className="pt-4 border-t border-slate-200 space-y-3">
                  <p className="text-xs font-semibold text-slate-900">Review History</p>
                  {selected.incharge_remarks && (
                    <div className="p-3 bg-slate-50 border border-slate-200 rounded-md text-xs">
                      <p className="font-medium text-slate-900">
                        Class Incharge ({selected.incharge_reviewed_by || 'Reviewer'})
                        {selected.incharge_reviewed_at && (
                          <span className="font-normal text-slate-500">
                            {' '}· {formatDateTime(selected.incharge_reviewed_at)}
                          </span>
                        )}
                      </p>
                      <p className="mt-1 text-slate-700 leading-relaxed">{selected.incharge_remarks}</p>
                    </div>
                  )}
                  {selected.admin_remarks && (
                    <div className="p-3 bg-slate-50 border border-slate-200 rounded-md text-xs">
                      <p className="font-medium text-slate-900">
                        Administrator ({selected.admin_reviewed_by || 'Admin'})
                        {selected.admin_reviewed_at && (
                          <span className="font-normal text-slate-500">
                            {' '}· {formatDateTime(selected.admin_reviewed_at)}
                          </span>
                        )}
                      </p>
                      <p className="mt-1 text-slate-700 leading-relaxed">{selected.admin_remarks}</p>
                    </div>
                  )}
                </div>
              )}

              {/* Action Controls for Class Incharge / Admin */}
              {((role === 'incharge' && selected.status === 'Pending Incharge') ||
                (role === 'admin' && selected.status === 'Pending Admin')) && (
                <div className="pt-4 border-t border-slate-200 space-y-3">
                  <label htmlFor="review-remarks" className="block text-xs font-semibold text-slate-900">
                    Remarks (required when rejecting)
                  </label>
                  <textarea
                    id="review-remarks"
                    rows={3}
                    value={remarks}
                    onChange={(e) => setRemarks(e.target.value)}
                    placeholder={
                      role === 'incharge'
                        ? 'Enter verification note or reason for rejection...'
                        : 'Enter approval note or reason for rejection...'
                    }
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-800/20 focus:border-blue-800"
                  />

                  {actionError && (
                    <p role="alert" className="text-xs text-red-700 font-medium">
                      {actionError}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleDecision('reject')}
                      className="px-4 py-2 text-xs font-medium text-red-700 bg-white border border-red-300 rounded-md hover:bg-red-50 disabled:opacity-60 cursor-pointer"
                    >
                      {busy ? 'Saving...' : 'Reject Application'}
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleDecision('approve')}
                      className="px-4 py-2 text-xs font-medium text-white bg-blue-900 rounded-md hover:bg-blue-800 disabled:opacity-60 cursor-pointer"
                    >
                      {busy
                        ? 'Processing...'
                        : role === 'incharge'
                          ? 'Approve & Forward to Admin'
                          : 'Approve & Issue Certificate'}
                    </button>
                  </div>
                </div>
              )}

              {/* Student Quick Actions */}
              {role === 'student' && (
                <div className="pt-4 border-t border-slate-200 flex items-center justify-end gap-3">
                  {selected.status === 'Issued' && selected.linked_certificate_no && (
                    <button
                      type="button"
                      onClick={() => {
                        const certNo = selected.linked_certificate_no!;
                        setSelected(null);
                        onOpenCertificate(certNo);
                      }}
                      className="px-4 py-2 text-xs font-medium text-white bg-blue-900 rounded-md hover:bg-blue-800 cursor-pointer"
                    >
                      View &amp; Print Certificate
                    </button>
                  )}
                  {selected.status === 'Rejected' && onReapply && (
                    <button
                      type="button"
                      onClick={() => {
                        const target = selected;
                        setSelected(null);
                        onReapply(target);
                      }}
                      className="px-4 py-2 text-xs font-medium text-white bg-blue-900 rounded-md hover:bg-blue-800 cursor-pointer"
                    >
                      Correct &amp; Re-apply
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
