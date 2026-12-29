import React from 'react';
import { Loader2 } from 'lucide-react';

export const LoadingSpinner: React.FC<{ label?: string }> = ({ label = 'Loading...' }) => (
  <div className="flex items-center justify-center gap-2 py-10 text-sm font-medium text-slate-600">
    <Loader2 className="h-5 w-5 animate-spin text-navy" />
    <span>{label}</span>
  </div>
);
