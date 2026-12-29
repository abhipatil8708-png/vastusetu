import React from 'react';
import { CheckCircle2, AlertTriangle, Info, XCircle, X } from 'lucide-react';
import { useApp } from '../../store/AppContext';

export const ToastContainer: React.FC = () => {
  const { toasts, dismissToast } = useApp();
  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-4 right-4 z-[60] flex flex-col gap-2 max-w-sm w-full px-4 sm:px-0 no-print">
      {toasts.map((t) => {
        const iconMap = {
          success: <CheckCircle2 className="h-4 w-4 text-indiaGreen shrink-0" />,
          error: <XCircle className="h-4 w-4 text-red-600 shrink-0" />,
          warning: <AlertTriangle className="h-4 w-4 text-saffron-600 shrink-0" />,
          info: <Info className="h-4 w-4 text-navy shrink-0" />,
        };
        const borderMap = {
          success: 'border-l-indiaGreen',
          error: 'border-l-red-600',
          warning: 'border-l-saffron',
          info: 'border-l-navy',
        };
        return (
          <div
            key={t.id}
            role="status"
            className={`vs-card border-l-4 ${borderMap[t.type]} flex items-start gap-2.5 p-3 shadow-card-hover`}
          >
            {iconMap[t.type]}
            <p className="text-sm text-slate-800 flex-1">{t.message}</p>
            <button
              type="button"
              onClick={() => dismissToast(t.id)}
              className="text-slate-400 hover:text-slate-700"
              aria-label="Dismiss notification"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
