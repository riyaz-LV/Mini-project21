import { CheckCircle2, Clock, FileCheck2, XCircle } from 'lucide-react';
import type { RequestStatus } from '../types';

export function StatusText({ status }: { status: RequestStatus }) {
  if (status === 'Pending Incharge') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 whitespace-nowrap">
        <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        Pending Incharge
      </span>
    );
  }
  if (status === 'Pending Admin') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-800 whitespace-nowrap">
        <FileCheck2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        Pending Admin
      </span>
    );
  }
  if (status === 'Issued') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 whitespace-nowrap">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        Issued
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700 whitespace-nowrap">
      <XCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      Rejected
    </span>
  );
}

export function formatShortDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function getRoleLabel(role: string): string {
  if (role === 'student') return 'Student';
  if (role === 'incharge') return 'Class Incharge';
  if (role === 'admin') return 'Administrator';
  return role;
}
