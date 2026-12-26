import { CheckCircle2, Database, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { signInWithGoogle } from '../lib/bonafideService';
import { friendlyErrorMessage } from '../lib/firebase';
import type { AppMeta } from '../types';

interface LoginViewProps {
  meta: AppMeta;
  notice?: string | null;
  authLoading?: boolean;
}

const CAMPUS_IMAGE_URL = '/src/assets/images/campus_architecture_1798023439543.jpg';
const CREST_IMAGE_URL = '/src/assets/images/college_crest_1798023438281.jpg';

export function LoginView({ meta, notice, authLoading = false }: LoginViewProps) {
  const [signingIn, setSigningIn] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [campusFailed, setCampusFailed] = useState(false);
  const [crestFailed, setCrestFailed] = useState(false);

  const handleGoogleSignIn = async () => {
    setError(null);
    setSigningIn(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      setError(friendlyErrorMessage(err, 'Unable to sign in with Google. Please try again.'));
      setSigningIn(false);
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
            Class Incharge and Administrator, and automated duplicate certificate prevention —
            permanently stored in the cloud.
          </p>

          <dl className="mt-8 pt-6 border-t border-white/20 grid grid-cols-3 gap-6 text-left">
            <div>
              <dt className="text-xs text-blue-200">Workflow</dt>
              <dd className="mt-1 text-sm font-semibold text-white">3-Stage Approval</dd>
            </div>
            <div>
              <dt className="text-xs text-blue-200">Storage</dt>
              <dd className="mt-1 text-sm font-semibold text-white">Cloud Database</dd>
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

          <h2 className="text-2xl font-bold tracking-tight text-slate-900">
            Sign in to portal
          </h2>
          <p className="mt-1.5 text-sm text-slate-600">
            Use your Google account to access the Student, Class Incharge, or Admin portal with
            permanent cloud storage.
          </p>

          {notice && !error && (
            <div
              role="status"
              className="mt-5 px-4 py-3 text-sm text-blue-900 bg-blue-50 border border-blue-200 rounded-md"
            >
              {notice}
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="mt-5 px-4 py-3 text-sm text-red-800 bg-red-50 border border-red-200 rounded-md"
            >
              {error}
            </div>
          )}

          <div className="mt-7">
            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={signingIn || authLoading}
              className="w-full inline-flex items-center justify-center gap-3 py-3 px-4 text-sm font-semibold text-slate-900 bg-white border border-slate-300 rounded-md hover:bg-slate-50 hover:border-slate-400 disabled:opacity-60 transition-colors cursor-pointer shadow-xs"
            >
              <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
                />
              </svg>
              {authLoading
                ? 'Checking session...'
                : signingIn
                  ? 'Signing in with Google...'
                  : 'Continue with Google'}
            </button>
          </div>

          <div className="mt-8 pt-6 border-t border-slate-200 space-y-3.5 text-xs text-slate-600">
            <div className="flex items-start gap-2.5">
              <Database className="w-4 h-4 text-blue-900 shrink-0 mt-0.5" aria-hidden="true" />
              <p>
                <strong className="text-slate-800">Permanent Cloud Storage:</strong> Every
                application, approval remark, certificate, and audit log is saved safely in
                Firebase Firestore across devices and redeployments.
              </p>
            </div>
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-blue-900 shrink-0 mt-0.5" aria-hidden="true" />
              <p>
                <strong className="text-slate-800">Role-Based Access:</strong> New Google accounts
                start as Students. The Admin can assign Class Incharge roles and switch views to
                demonstrate the complete 3-stage workflow.
              </p>
            </div>
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-blue-900 shrink-0 mt-0.5" aria-hidden="true" />
              <p>
                <strong className="text-slate-800">Mobile Ready:</strong> Works smoothly on mobile
                browsers and prints A4 Bonafide Certificates directly to PDF.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
