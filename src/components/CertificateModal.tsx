import { Printer, ShieldCheck, X } from 'lucide-react';
import { useState } from 'react';
import type { BonafideRequest, CertificateRecord } from '../types';
import { formatShortDate } from './StatusText';

interface CertificateModalProps {
  collegeName: string;
  collegeLocation: string;
  certificate: CertificateRecord;
  request?: BonafideRequest | null;
  onClose: () => void;
}

const CREST_URL = '/src/assets/images/college_crest_1798023438281.jpg';

export function CertificateModal({
  collegeName,
  collegeLocation,
  certificate,
  request,
  onClose,
}: CertificateModalProps) {
  const [crestFailed, setCrestFailed] = useState(false);

  const guardianName = certificate.guardianName || request?.guardianName || '';
  const semester = certificate.semester || request?.semester || '';
  const batchYear = certificate.batchYear || request?.batchYear || '';
  const section = certificate.section || request?.section || '';
  const letterDetails = certificate.letterDetails || request?.letterDetails || '';

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-slate-900/60 overflow-y-auto print-only-root"
      role="dialog"
      aria-modal="true"
      aria-labelledby="certificate-dialog-title"
    >
      {/* Action Toolbar (Hidden when printing) */}
      <div className="no-print sticky top-0 z-10 flex items-center justify-between gap-4 px-4 sm:px-6 py-3.5 bg-white border-b border-slate-200">
        <div className="min-w-0">
          <h2 id="certificate-dialog-title" className="text-sm font-semibold text-slate-900 truncate">
            Certificate Preview — {certificate.certificateNo}
          </h2>
          <p className="text-xs text-slate-500">
            Use Print or choose &ldquo;Save as PDF&rdquo; in your browser print dialog.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 text-xs font-medium text-white bg-blue-900 rounded-md hover:bg-blue-800 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5" aria-hidden="true" />
            Print / PDF
          </button>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
            Close
          </button>
        </div>
      </div>

      {/* Printable A4 Certificate Canvas */}
      <div className="flex-1 flex items-start justify-center p-3 sm:p-8 print-only-root">
        <article className="certificate-paper w-full max-w-[794px] bg-white border border-slate-300 shadow-lg p-4 sm:p-10 text-slate-900">
          <div className="border-2 border-blue-950 p-1.5">
            <div className="border border-blue-900/50 px-5 py-6 sm:px-10 sm:py-10">
              {/* Institutional Letterhead */}
              <header className="flex flex-col sm:flex-row items-center gap-4 pb-6 border-b border-blue-950/30 text-center sm:text-left">
                <div className="w-16 h-16 sm:w-20 sm:h-20 shrink-0 flex items-center justify-center bg-white">
                  {crestFailed ? (
                    <div className="w-16 h-16 border-2 border-blue-900 flex items-center justify-center text-blue-900 font-serif font-bold text-lg">
                      EGS
                    </div>
                  ) : (
                    <img
                      src={CREST_URL}
                      alt="College Emblem"
                      referrerPolicy="no-referrer"
                      decoding="async"
                      onError={() => setCrestFailed(true)}
                      className="w-16 h-16 sm:w-20 sm:h-20 object-contain"
                    />
                  )}
                </div>
                <div className="flex-1">
                  <h1 className="font-serif text-xl sm:text-[26px] font-bold tracking-tight text-blue-950 leading-tight">
                    {collegeName}
                  </h1>
                  <p className="mt-1 text-xs text-slate-600">{collegeLocation}</p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Office of the Principal · Student Academic Records Section
                  </p>
                </div>
              </header>

              {/* Certificate Number & Issue Date Row */}
              <div className="flex flex-wrap items-center justify-between gap-2 py-4 text-xs text-slate-700 font-mono tabular-nums">
                <div>
                  <span className="text-slate-500">Certificate No: </span>
                  <span className="font-semibold text-blue-950">{certificate.certificateNo}</span>
                </div>
                <div>
                  <span className="text-slate-500">Date of Issue: </span>
                  <span className="font-semibold text-slate-900">
                    {formatShortDate(certificate.issueDate)}
                  </span>
                </div>
              </div>

              {/* Certificate Title */}
              <div className="my-6 sm:my-8 text-center">
                <h2 className="font-serif text-xl sm:text-2xl font-bold tracking-wide text-blue-950 underline decoration-blue-900/40 underline-offset-8">
                  Bonafide Certificate
                </h2>
              </div>

              {/* Formal Body Prose */}
              <div className="font-serif text-[15px] sm:text-[16px] leading-[1.9] text-slate-800 space-y-5 text-justify">
                <p>
                  This is to certify that{' '}
                  <strong className="font-semibold text-slate-950">{certificate.studentName}</strong>
                  {guardianName ? (
                    <>
                      , son / daughter / ward of{' '}
                      <strong className="font-semibold text-slate-950">{guardianName}</strong>
                    </>
                  ) : null}
                  , bearing Register Number{' '}
                  <strong className="font-mono text-[14px] sm:text-[15px] font-semibold text-slate-950">
                    {certificate.registerNo}
                  </strong>
                  , is a bonafide student of this institution pursuing a regular degree programme in
                  the Department of{' '}
                  <strong className="font-semibold text-slate-950">{certificate.department}</strong>
                  {semester && batchYear ? (
                    <>
                      {' '}
                      (Semester {semester}, Batch {batchYear}
                      {section ? `, Section ${section}` : ''})
                    </>
                  ) : null}{' '}
                  during the academic year{' '}
                  <strong className="font-mono text-[14px] sm:text-[15px] font-semibold text-slate-950">
                    {certificate.academicYear}
                  </strong>
                  .
                </p>

                <p>
                  This certificate is issued on the student&apos;s request strictly for the purpose
                  of <strong className="font-semibold text-slate-950">{certificate.purpose}</strong>.
                  {letterDetails ? (
                    <span className="text-slate-700"> Reference details: {letterDetails}</span>
                  ) : null}
                </p>

                <p>
                  To the best of our knowledge and institutional records, his / her conduct and
                  character during the period of study have been satisfactory.
                </p>
              </div>

              {/* Compact Verification Record Grid */}
              <div className="mt-8 sm:mt-10 pt-5 border-t border-slate-200 grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
                <div>
                  <p className="text-slate-500">Register Number</p>
                  <p className="mt-0.5 font-mono font-medium text-slate-900">
                    {certificate.registerNo}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500">Academic Year</p>
                  <p className="mt-0.5 font-mono font-medium text-slate-900">
                    {certificate.academicYear}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500">Purpose</p>
                  <p className="mt-0.5 font-medium text-slate-900">{certificate.purpose}</p>
                </div>
                <div>
                  <p className="text-slate-500">Issuing Authority</p>
                  <p className="mt-0.5 font-medium text-slate-900">{certificate.issuedBy}</p>
                </div>
              </div>

              {/* Authorized Signatures */}
              <div className="mt-14 sm:mt-16 grid grid-cols-3 gap-4 sm:gap-6 text-center items-end">
                <div className="flex flex-col items-center">
                  <div className="w-full max-w-[160px] h-10 border-b border-slate-400" />
                  <p className="mt-2 text-[11px] sm:text-xs font-semibold text-slate-900">
                    Class Incharge
                  </p>
                  <p className="text-[10px] sm:text-[11px] text-slate-500 truncate max-w-full">
                    {request?.inchargeReviewedBy || 'Signature & Date'}
                  </p>
                </div>
                <div className="flex flex-col items-center">
                  <div className="w-14 h-14 sm:w-16 sm:h-16 border border-dashed border-slate-300 flex items-center justify-center text-[9px] sm:text-[10px] text-slate-400">
                    College Seal
                  </div>
                </div>
                <div className="flex flex-col items-center">
                  <div className="w-full max-w-[160px] h-10 border-b border-slate-400" />
                  <p className="mt-2 text-[11px] sm:text-xs font-semibold text-slate-900">
                    Principal / Officer
                  </p>
                  <p className="text-[10px] sm:text-[11px] text-slate-500 truncate max-w-full">
                    {certificate.issuedBy}
                  </p>
                </div>
              </div>

              {/* Authentic Record Verification Footer */}
              <footer className="mt-10 pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-blue-900" aria-hidden="true" />
                  Verified cloud record · Duplicate issuance prevented by policy
                </span>
                <span className="font-mono tabular-nums">
                  Ref: {certificate.certificateNo} / {certificate.registerNo}
                </span>
              </footer>
            </div>
          </div>
        </article>
      </div>
    </div>
  );
}
