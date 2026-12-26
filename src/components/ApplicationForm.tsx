import { AlertTriangle, CheckCircle2, FileSearch, ShieldAlert } from 'lucide-react';
import { type FormEvent, useEffect, useState } from 'react';
import { ApiError, api } from '../api';
import type {
  AppMeta,
  BonafideRequest,
  SafeUser,
  StudentProfile,
  ValidationResult,
} from '../types';
import { formatShortDate } from './StatusText';

interface ApplicationFormProps {
  meta: AppMeta;
  user: SafeUser;
  profile: StudentProfile | null;
  onSubmitted: (req: BonafideRequest) => void;
  onOpenExistingCertificate: (certificateNo: string) => void;
  onCancel: () => void;
}

export function ApplicationForm({
  meta,
  user,
  profile,
  onSubmitted,
  onOpenExistingCertificate,
  onCancel,
}: ApplicationFormProps) {
  const [studentName, setStudentName] = useState(profile?.full_name ?? user.name);
  const [registerNo, setRegisterNo] = useState(profile?.register_no ?? user.register_no ?? '');
  const [department, setDepartment] = useState(
    profile?.department ?? user.department ?? meta.departments[0] ?? 'Computer Science and Engineering'
  );
  const [academicYear, setAcademicYear] = useState(meta.academicYears[1] ?? '2026-2027');
  const [purposeSelect, setPurposeSelect] = useState<string>(meta.purposes[0] ?? 'Education Loan');
  const [customPurpose, setCustomPurpose] = useState('');
  const [letterDetails, setLetterDetails] = useState('');

  const [checking, setChecking] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [validation, setValidation] = useState<ValidationResult | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const resolvedPurpose = purposeSelect === 'Other' ? customPurpose.trim() : purposeSelect;

  const fieldError = (field: string) =>
    validation?.errors.find((e) => e.field === field)?.message ?? null;

  const fieldWarning = (field: string) =>
    validation?.warnings.find((w) => w.field === field)?.message ?? null;

  // Live quiet duplicate check when purpose + academic year + register no change
  useEffect(() => {
    if (!registerNo.trim() || !resolvedPurpose || resolvedPurpose.length < 4 || !academicYear.trim()) {
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      try {
        const res = await api.validateRequest({
          student_name: studentName,
          register_no: registerNo,
          department,
          academic_year: academicYear,
          purpose: resolvedPurpose,
          letter_details:
            letterDetails.trim().length >= 20
              ? letterDetails
              : 'Preliminary duplicate verification check for official certificate.',
        });
        if (!cancelled) {
          setValidation((prev) => {
            if (letterDetails.trim().length < 20) {
              const dupErrors = res.errors.filter(
                (e) => e.code === 'DUPLICATE_ISSUED_CERTIFICATE' || e.code === 'DUPLICATE_PENDING_REQUEST'
              );
              const keepOtherErrors = (prev?.errors ?? []).filter(
                (e) => e.code !== 'DUPLICATE_ISSUED_CERTIFICATE' && e.code !== 'DUPLICATE_PENDING_REQUEST'
              );
              return {
                ...res,
                errors: [...keepOtherErrors, ...dupErrors],
                valid: keepOtherErrors.length === 0 && dupErrors.length === 0,
              };
            }
            return res;
          });
        }
      } catch {
        // Ignore transient background check failures
      }
    }, 350);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [academicYear, department, letterDetails, registerNo, resolvedPurpose, studentName]);

  const handleRunValidation = async () => {
    setSubmitError(null);
    setChecking(true);
    try {
      const res = await api.validateRequest({
        student_name: studentName,
        register_no: registerNo,
        department,
        academic_year: academicYear,
        purpose: resolvedPurpose,
        letter_details: letterDetails,
      });
      setValidation(res);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Unable to run validation check.');
    } finally {
      setChecking(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    setSubmitting(true);
    try {
      const res = await api.submitRequest({
        student_name: studentName,
        register_no: registerNo,
        department,
        academic_year: academicYear,
        purpose: resolvedPurpose,
        letter_details: letterDetails,
      });
      setValidation(res.validation);
      onSubmitted(res.request);
    } catch (err) {
      if (err instanceof ApiError && err.data && typeof err.data === 'object') {
        const data = err.data as { validation?: ValidationResult };
        if (data.validation) {
          setValidation(data.validation);
        }
      }
      setSubmitError(err instanceof Error ? err.message : 'Submission failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const hasDuplicateCert = Boolean(validation?.hasDuplicateCertificate && validation.existingCertificate);

  return (
    <div className="max-w-3xl">
      <div className="pb-5 border-b border-slate-200 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900">
            New Bonafide Certificate Application
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Every submission runs deterministic error detection and checks previously issued
            certificates for reuse before reaching your Class Incharge.
          </p>
        </div>
        <button
          type="button"
          onClick={onCancel}
          className="text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
        >
          Back to Overview
        </button>
      </div>

      {/* Duplicate Certificate Reuse Banner */}
      {hasDuplicateCert && validation?.existingCertificate && (
        <div
          role="alert"
          className="mt-6 p-4 bg-red-50 border border-red-200 rounded-md flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="flex items-start gap-3">
            <ShieldAlert className="w-5 h-5 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="text-sm font-semibold text-red-900">
                Certificate already issued for this purpose and academic year.
              </p>
              <p className="mt-1 text-xs text-red-800">
                Existing Certificate{' '}
                <span className="font-mono font-semibold">
                  {validation.existingCertificate.certificate_no}
                </span>{' '}
                was issued on {formatShortDate(validation.existingCertificate.issue_date)}. Reuse the
                existing certificate instead of submitting a duplicate application.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onOpenExistingCertificate(validation.existingCertificate!.certificate_no)}
            className="shrink-0 inline-flex items-center justify-center px-3.5 py-2 text-xs font-medium text-white bg-red-800 rounded-md hover:bg-red-900 transition-colors cursor-pointer whitespace-nowrap"
          >
            View &amp; Print Existing Certificate
          </button>
        </div>
      )}

      {/* Active Pending Duplicate Notice */}
      {!hasDuplicateCert && validation?.hasActiveDuplicateRequest && validation.existingActiveRequest && (
        <div
          role="alert"
          className="mt-6 p-4 bg-amber-50 border border-amber-200 rounded-md flex items-start gap-3"
        >
          <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <p className="text-sm font-semibold text-amber-900">
              Duplicate Active Application Detected
            </p>
            <p className="mt-1 text-xs text-amber-800">
              Request{' '}
              <span className="font-mono font-semibold">
                {validation.existingActiveRequest.request_code}
              </span>{' '}
              is already <strong>{validation.existingActiveRequest.status}</strong> for{' '}
              {validation.existingActiveRequest.purpose} ({validation.existingActiveRequest.academic_year}).
            </p>
          </div>
        </div>
      )}

      {submitError && !hasDuplicateCert && (
        <div
          role="alert"
          className="mt-6 px-4 py-3 text-sm text-red-800 bg-red-50 border border-red-200 rounded-md"
        >
          {submitError}
        </div>
      )}

      {/* Live Validation Summary Panel */}
      {validation && validation.errors.length === 0 && validation.warnings.length === 0 && (
        <div className="mt-6 px-4 py-3 bg-emerald-50 border border-emerald-200 rounded-md flex items-center gap-2.5 text-sm text-emerald-900">
          <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
          All validation checks passed. No duplicate certificates found — ready to submit.
        </div>
      )}

      {validation && validation.errors.length === 0 && validation.warnings.length > 0 && (
        <div className="mt-6 p-4 bg-amber-50 border border-amber-200 rounded-md">
          <p className="text-xs font-semibold text-amber-900 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" aria-hidden="true" />
            Suggestions before submission ({validation.warnings.length})
          </p>
          <ul className="mt-2 space-y-1 text-xs text-amber-800 list-disc list-inside">
            {validation.warnings.map((w) => (
              <li key={w.code}>{w.message}</li>
            ))}
          </ul>
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-6 space-y-6 bg-white border border-slate-200 rounded-md p-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div>
            <label htmlFor="app-name" className="block text-xs font-medium text-slate-700 mb-1.5">
              Student Full Name
            </label>
            <input
              id="app-name"
              type="text"
              required
              value={studentName}
              onChange={(e) => setStudentName(e.target.value)}
              placeholder="As in university records"
              className={`w-full px-3.5 py-2 text-sm border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-800/20 ${
                fieldError('student_name')
                  ? 'border-red-400 focus:border-red-600'
                  : 'border-slate-300 focus:border-blue-800'
              }`}
            />
            {fieldError('student_name') && (
              <p className="mt-1 text-xs text-red-700">{fieldError('student_name')}</p>
            )}
            {!fieldError('student_name') && fieldWarning('student_name') && (
              <p className="mt-1 text-xs text-amber-700">{fieldWarning('student_name')}</p>
            )}
          </div>

          <div>
            <label htmlFor="app-regno" className="block text-xs font-medium text-slate-700 mb-1.5">
              Register Number
            </label>
            <input
              id="app-regno"
              type="text"
              required
              value={registerNo}
              onChange={(e) => setRegisterNo(e.target.value.toUpperCase())}
              placeholder="22CSE045"
              className={`w-full px-3.5 py-2 text-sm font-mono uppercase border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-800/20 ${
                fieldError('register_no')
                  ? 'border-red-400 focus:border-red-600'
                  : 'border-slate-300 focus:border-blue-800'
              }`}
            />
            {fieldError('register_no') && (
              <p className="mt-1 text-xs text-red-700">{fieldError('register_no')}</p>
            )}
          </div>

          <div>
            <label htmlFor="app-dept" className="block text-xs font-medium text-slate-700 mb-1.5">
              Department
            </label>
            <select
              id="app-dept"
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-blue-800/20 focus:border-blue-800"
            >
              {meta.departments.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
            {fieldWarning('department') && (
              <p className="mt-1 text-xs text-amber-700">{fieldWarning('department')}</p>
            )}
          </div>

          <div>
            <label htmlFor="app-year" className="block text-xs font-medium text-slate-700 mb-1.5">
              Academic Year
            </label>
            <select
              id="app-year"
              value={academicYear}
              onChange={(e) => setAcademicYear(e.target.value)}
              className={`w-full px-3.5 py-2 text-sm font-mono border rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-blue-800/20 ${
                fieldError('academic_year')
                  ? 'border-red-400 focus:border-red-600'
                  : 'border-slate-300 focus:border-blue-800'
              }`}
            >
              {meta.academicYears.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
            {fieldError('academic_year') && (
              <p className="mt-1 text-xs text-red-700">{fieldError('academic_year')}</p>
            )}
          </div>

          <div className={purposeSelect === 'Other' ? '' : 'sm:col-span-2'}>
            <label htmlFor="app-purpose" className="block text-xs font-medium text-slate-700 mb-1.5">
              Purpose of Certificate
            </label>
            <select
              id="app-purpose"
              value={purposeSelect}
              onChange={(e) => setPurposeSelect(e.target.value)}
              className={`w-full px-3.5 py-2 text-sm border rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-blue-800/20 ${
                fieldError('purpose')
                  ? 'border-red-400 focus:border-red-600'
                  : 'border-slate-300 focus:border-blue-800'
              }`}
            >
              {meta.purposes.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
            {fieldError('purpose') && purposeSelect !== 'Other' && (
              <p className="mt-1 text-xs text-red-700">{fieldError('purpose')}</p>
            )}
          </div>

          {purposeSelect === 'Other' && (
            <div>
              <label htmlFor="app-custom-purpose" className="block text-xs font-medium text-slate-700 mb-1.5">
                Specify Purpose
              </label>
              <input
                id="app-custom-purpose"
                type="text"
                required
                value={customPurpose}
                onChange={(e) => setCustomPurpose(e.target.value)}
                placeholder="e.g., Sports Quota Verification"
                className={`w-full px-3.5 py-2 text-sm border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-800/20 ${
                  fieldError('purpose')
                    ? 'border-red-400 focus:border-red-600'
                    : 'border-slate-300 focus:border-blue-800'
                }`}
              />
              {fieldError('purpose') && (
                <p className="mt-1 text-xs text-red-700">{fieldError('purpose')}</p>
              )}
            </div>
          )}

          <div className="sm:col-span-2">
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="app-details" className="block text-xs font-medium text-slate-700">
                Required Letter Details &amp; Recipient Context
              </label>
              <span className="text-[11px] font-mono tabular-nums text-slate-500">
                {letterDetails.trim().length} / 20 min chars
              </span>
            </div>
            <textarea
              id="app-details"
              rows={4}
              required
              value={letterDetails}
              onChange={(e) => setLetterDetails(e.target.value)}
              placeholder="Example: Needed for State Bank of India, Nagapattinam Main Branch education loan verification under Vidyalakshmi portal."
              className={`w-full px-3.5 py-2.5 text-sm border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-800/20 ${
                fieldError('letter_details')
                  ? 'border-red-400 focus:border-red-600'
                  : 'border-slate-300 focus:border-blue-800'
              }`}
            />
            {fieldError('letter_details') && (
              <p className="mt-1 text-xs text-red-700">{fieldError('letter_details')}</p>
            )}
            {!fieldError('letter_details') && fieldWarning('letter_details') && (
              <p className="mt-1 text-xs text-amber-700">{fieldWarning('letter_details')}</p>
            )}
          </div>
        </div>

        <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={handleRunValidation}
            disabled={checking || submitting}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-blue-900 bg-blue-50 border border-blue-200 rounded-md hover:bg-blue-100 transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
          >
            <FileSearch className="w-3.5 h-3.5" aria-hidden="true" />
            {checking ? 'Checking errors...' : 'Run Error Detection Check'}
          </button>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onCancel}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || hasDuplicateCert || Boolean(validation?.hasActiveDuplicateRequest)}
              className="px-5 py-2 text-xs font-medium text-white bg-blue-900 rounded-md hover:bg-blue-800 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
            >
              {submitting ? 'Submitting...' : 'Submit Application'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
