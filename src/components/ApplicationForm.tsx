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

interface ApplicationFormProps {
  meta: AppMeta;
  user: SafeUser;
  profile: StudentProfile | null;
  prefill?: BonafideRequest | null;
  onSubmitted: (req: BonafideRequest) => void;
  onOpenCertificate: (certificateNo: string) => void;
  onCancelPrefill?: () => void;
}

export function ApplicationForm({
  meta,
  user,
  profile,
  prefill,
  onSubmitted,
  onOpenCertificate,
  onCancelPrefill,
}: ApplicationFormProps) {
  const [studentName, setStudentName] = useState(prefill?.student_name || profile?.full_name || user.name);
  const [registerNo, setRegisterNo] = useState(prefill?.register_no || profile?.register_no || user.register_no || '');
  const [department, setDepartment] = useState(prefill?.department || profile?.department || user.department);
  const [academicYear, setAcademicYear] = useState(prefill?.academic_year || '2026-2027');
  const [selectedPurpose, setSelectedPurpose] = useState<string>(() => {
    if (!prefill?.purpose) return meta.purposes[0] ?? 'Education Loan';
    return meta.purposes.includes(prefill.purpose) ? prefill.purpose : 'Other';
  });
  const [customPurpose, setCustomPurpose] = useState(() => {
    if (!prefill?.purpose) return '';
    return meta.purposes.includes(prefill.purpose) ? '' : prefill.purpose;
  });
  const [letterDetails, setLetterDetails] = useState(prefill?.letter_details || '');

  const [validation, setValidation] = useState<ValidationResult | null>(null);
  const [checking, setChecking] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    if (!prefill) return;
    setStudentName(prefill.student_name);
    setRegisterNo(prefill.register_no);
    setDepartment(prefill.department);
    setAcademicYear(prefill.academic_year);
    if (meta.purposes.includes(prefill.purpose)) {
      setSelectedPurpose(prefill.purpose);
      setCustomPurpose('');
    } else {
      setSelectedPurpose('Other');
      setCustomPurpose(prefill.purpose);
    }
    setLetterDetails(prefill.letter_details);
  }, [prefill, meta.purposes]);

  const resolvedPurpose =
    selectedPurpose === 'Other' ? customPurpose.trim() : selectedPurpose;

  const runServerValidation = async () => {
    setChecking(true);
    setSubmitError(null);
    try {
      const result = await api.validateRequest({
        student_name: studentName,
        register_no: registerNo,
        department,
        academic_year: academicYear,
        purpose: resolvedPurpose,
        letter_details: letterDetails,
      });
      setValidation(result);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Validation check failed.');
    } finally {
      setChecking(false);
    }
  };

  // Automatic quiet duplicate check only when key uniqueness fields change
  useEffect(() => {
    const cleanReg = registerNo.trim().toUpperCase();
    const cleanPurpose = resolvedPurpose.trim();
    if (!cleanReg || cleanReg.length < 6 || !cleanPurpose || cleanPurpose.length < 4 || !academicYear) {
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(() => {
      api
        .validateRequest({
          student_name: studentName || user.name,
          register_no: cleanReg,
          department,
          academic_year: academicYear,
          purpose: cleanPurpose,
          letter_details: 'Checking duplicate records for this purpose.',
        })
        .then((res) => {
          if (cancelled) return;
          setValidation((prev) => {
            if (res.hasDuplicateCertificate || res.hasActiveDuplicateRequest) {
              return res;
            }
            if (prev?.hasDuplicateCertificate || prev?.hasActiveDuplicateRequest) {
              return null;
            }
            return prev;
          });
        })
        .catch(() => {
          // Silent background check
        });
    }, 400);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
    // Intentionally scoped to uniqueness key fields to avoid API spam while typing
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [registerNo, resolvedPurpose, academicYear]);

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
      if (err instanceof ApiError) {
        setSubmitError(err.message);
        const maybeValidation = (err.data as { validation?: ValidationResult } | undefined)?.validation;
        if (maybeValidation) {
          setValidation(maybeValidation);
        }
      } else {
        setSubmitError('Unable to submit application. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const fieldErrors = (field: string) =>
    (validation?.errors ?? []).filter((i) => i.field === field);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Main Form */}
      <div className="lg:col-span-8 bg-white border border-slate-200 rounded-lg p-6">
        <div className="flex flex-wrap items-start justify-between gap-3 pb-5 mb-6 border-b border-slate-200">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              {prefill ? 'Re-apply for Bonafide Certificate' : 'New Bonafide Certificate Application'}
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Complete every field below. Our rule-based checker validates format errors and checks
              for existing issued certificates before submission.
            </p>
          </div>
          {prefill && onCancelPrefill && (
            <button
              type="button"
              onClick={onCancelPrefill}
              className="text-xs font-medium text-slate-600 hover:text-slate-900 underline cursor-pointer whitespace-nowrap"
            >
              Clear prefill
            </button>
          )}
        </div>

        {/* Duplicate Issued Certificate Banner (Certificate Reuse) */}
        {validation?.hasDuplicateCertificate && validation.existingCertificate && (
          <div
            role="alert"
            className="mb-6 p-4 bg-amber-50 border border-amber-300 rounded-md"
          >
            <div className="flex items-start gap-3">
              <ShieldAlert className="w-5 h-5 text-amber-800 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="flex-1">
                <p className="text-sm font-semibold text-amber-950">
                  Certificate already issued for this purpose and academic year.
                </p>
                <p className="mt-1 text-xs text-amber-900">
                  Certificate <span className="font-mono font-semibold">{validation.existingCertificate.certificate_no}</span>{' '}
                  was already issued on{' '}
                  <span className="font-mono">{validation.existingCertificate.issue_date}</span>.
                  Duplicate issuance is blocked so you can reuse your existing official certificate.
                </p>
                <button
                  type="button"
                  onClick={() => onOpenCertificate(validation.existingCertificate!.certificate_no)}
                  className="mt-3 inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-900 rounded-md hover:bg-blue-800 transition-colors cursor-pointer"
                >
                  View &amp; Print Existing Certificate
                </button>
              </div>
            </div>
          </div>
        )}

        {submitError && !validation?.hasDuplicateCertificate && (
          <div
            role="alert"
            className="mb-5 px-4 py-3 text-sm text-red-800 bg-red-50 border border-red-200 rounded-md"
          >
            {submitError}
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="app-name" className="block text-xs font-medium text-slate-700 mb-1.5">
                Student Full Name <span className="text-red-600">*</span>
              </label>
              <input
                id="app-name"
                type="text"
                value={studentName}
                onChange={(e) => setStudentName(e.target.value)}
                placeholder="Enter full name as per college records"
                className={`w-full px-3.5 py-2.5 text-sm border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-800/20 ${
                  fieldErrors('student_name').length > 0
                    ? 'border-red-400 bg-red-50/30'
                    : 'border-slate-300 bg-white'
                }`}
              />
              {fieldErrors('student_name').map((err) => (
                <p key={err.code} className="mt-1 text-xs text-red-700">
                  {err.message}
                </p>
              ))}
            </div>

            <div>
              <label htmlFor="app-reg" className="block text-xs font-medium text-slate-700 mb-1.5">
                Register Number <span className="text-red-600">*</span>
              </label>
              <input
                id="app-reg"
                type="text"
                value={registerNo}
                onChange={(e) => setRegisterNo(e.target.value.toUpperCase())}
                placeholder="e.g., 22CSE045"
                className={`w-full px-3.5 py-2.5 text-sm font-mono uppercase border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-800/20 ${
                  fieldErrors('register_no').length > 0
                    ? 'border-red-400 bg-red-50/30'
                    : 'border-slate-300 bg-white'
                }`}
              />
              {fieldErrors('register_no').map((err) => (
                <p key={err.code} className="mt-1 text-xs text-red-700">
                  {err.message}
                </p>
              ))}
            </div>

            <div>
              <label htmlFor="app-dept" className="block text-xs font-medium text-slate-700 mb-1.5">
                Department <span className="text-red-600">*</span>
              </label>
              <select
                id="app-dept"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className={`w-full px-3.5 py-2.5 text-sm border rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-blue-800/20 ${
                  fieldErrors('department').length > 0 ? 'border-red-400' : 'border-slate-300'
                }`}
              >
                {meta.departments.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
              {fieldErrors('department').map((err) => (
                <p key={err.code} className="mt-1 text-xs text-red-700">
                  {err.message}
                </p>
              ))}
            </div>

            <div>
              <label htmlFor="app-year" className="block text-xs font-medium text-slate-700 mb-1.5">
                Academic Year <span className="text-red-600">*</span>
              </label>
              <select
                id="app-year"
                value={academicYear}
                onChange={(e) => setAcademicYear(e.target.value)}
                className={`w-full px-3.5 py-2.5 text-sm font-mono border rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-blue-800/20 ${
                  fieldErrors('academic_year').length > 0 ? 'border-red-400' : 'border-slate-300'
                }`}
              >
                {meta.academicYears.map((yr) => (
                  <option key={yr} value={yr}>
                    {yr}
                  </option>
                ))}
              </select>
              {fieldErrors('academic_year').map((err) => (
                <p key={err.code} className="mt-1 text-xs text-red-700">
                  {err.message}
                </p>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className={selectedPurpose === 'Other' ? '' : 'sm:col-span-2'}>
              <label htmlFor="app-purpose" className="block text-xs font-medium text-slate-700 mb-1.5">
                Certificate Purpose <span className="text-red-600">*</span>
              </label>
              <select
                id="app-purpose"
                value={selectedPurpose}
                onChange={(e) => setSelectedPurpose(e.target.value)}
                className={`w-full px-3.5 py-2.5 text-sm border rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-blue-800/20 ${
                  fieldErrors('purpose').length > 0 ? 'border-red-400' : 'border-slate-300'
                }`}
              >
                {meta.purposes.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>

            {selectedPurpose === 'Other' && (
              <div>
                <label htmlFor="app-custom-purpose" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Specify Purpose <span className="text-red-600">*</span>
                </label>
                <input
                  id="app-custom-purpose"
                  type="text"
                  value={customPurpose}
                  onChange={(e) => setCustomPurpose(e.target.value)}
                  placeholder="Enter exact certificate purpose"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-800/20"
                />
              </div>
            )}
          </div>
          {fieldErrors('purpose').map((err) => (
            <p key={err.code} className="-mt-3 text-xs text-red-700">
              {err.message}
            </p>
          ))}

          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label htmlFor="app-letter" className="block text-xs font-medium text-slate-700">
                Required Letter Details <span className="text-red-600">*</span>
              </label>
              <span className="text-xs font-mono tabular-nums text-slate-400">
                {letterDetails.trim().length} / 20 min
              </span>
            </div>
            <textarea
              id="app-letter"
              rows={4}
              value={letterDetails}
              onChange={(e) => setLetterDetails(e.target.value)}
              placeholder="Mention the bank/branch, scholarship scheme, passport office, company HR, or exact authority requesting this certificate."
              className={`w-full px-3.5 py-2.5 text-sm border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-800/20 ${
                fieldErrors('letter_details').length > 0
                  ? 'border-red-400 bg-red-50/30'
                  : 'border-slate-300 bg-white'
              }`}
            />
            {fieldErrors('letter_details').map((err) => (
              <p key={err.code} className="mt-1 text-xs text-red-700">
                {err.message}
              </p>
            ))}
          </div>

          <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={submitting || checking}
              className="px-5 py-2.5 text-sm font-medium text-white bg-blue-900 rounded-md hover:bg-blue-800 disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
            >
              {submitting ? 'Submitting...' : 'Submit Application'}
            </button>
            <button
              type="button"
              onClick={runServerValidation}
              disabled={checking || submitting}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
            >
              <FileSearch className="w-4 h-4" aria-hidden="true" />
              {checking ? 'Checking...' : 'Check Errors & Duplicates'}
            </button>
          </div>
        </form>
      </div>

      {/* Right Column: Validation Rules & Live Report */}
      <aside className="lg:col-span-4 space-y-5">
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <h3 className="text-sm font-semibold text-slate-900">
            Validation &amp; Duplicate Report
          </h3>
          <p className="mt-1 text-xs text-slate-500 leading-relaxed">
            Deterministic server-side checks verify formatting, profile consistency, and existing
            certificates.
          </p>

          <div className="mt-4 pt-4 border-t border-slate-200">
            {!validation ? (
              <p className="text-xs text-slate-500 leading-relaxed">
                Click <strong className="font-medium text-slate-700">Check Errors &amp; Duplicates</strong>{' '}
                or submit your form to inspect validation results.
              </p>
            ) : validation.issues.length === 0 ? (
              <div className="flex items-start gap-2.5 text-xs text-emerald-800">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <p className="font-semibold">All checks passed</p>
                  <p className="mt-0.5 text-emerald-700">
                    No format errors, profile mismatches, or duplicate issued certificates detected.
                  </p>
                </div>
              </div>
            ) : (
              <ul className="space-y-3">
                {validation.issues.map((issue, idx) => (
                  <li key={`${issue.code}-${idx}`} className="flex items-start gap-2.5 text-xs">
                    {issue.severity === 'error' ? (
                      <ShieldAlert className="w-4 h-4 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" aria-hidden="true" />
                    )}
                    <div>
                      <p
                        className={`font-medium ${
                          issue.severity === 'error' ? 'text-red-800' : 'text-amber-800'
                        }`}
                      >
                        {issue.severity === 'error' ? 'Error' : 'Suggestion'}
                      </p>
                      <p className="mt-0.5 text-slate-600 leading-relaxed">{issue.message}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-lg p-5">
          <h3 className="text-xs font-semibold text-slate-900">Approval Workflow</h3>
          <ol className="mt-3 space-y-2.5 text-xs text-slate-600">
            <li className="flex gap-2.5">
              <span className="font-mono font-medium text-blue-900">1.</span>
              <span>Submit application — status becomes <strong className="text-slate-800">Pending Incharge</strong>.</span>
            </li>
            <li className="flex gap-2.5">
              <span className="font-mono font-medium text-blue-900">2.</span>
              <span>Class Incharge reviews details and forwards to <strong className="text-slate-800">Pending Admin</strong>.</span>
            </li>
            <li className="flex gap-2.5">
              <span className="font-mono font-medium text-blue-900">3.</span>
              <span>Admin checks duplicates and issues certificate (<strong className="text-slate-800">Issued</strong>).</span>
            </li>
            <li className="flex gap-2.5">
              <span className="font-mono font-medium text-blue-900">4.</span>
              <span>If <strong className="text-slate-800">Rejected</strong>, view remarks and submit a corrected application.</span>
            </li>
          </ol>
        </div>
      </aside>
    </div>
  );
}
