import React from 'react';
import { AlertTriangle } from 'lucide-react';
import { Modal } from './Modal';

export const ConfirmDialog: React.FC<{
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'primary' | 'danger' | 'saffron' | 'green';
  onConfirm: () => void;
  onCancel: () => void;
}> = ({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  variant = 'primary',
  onConfirm,
  onCancel,
}) => {
  const btnClass =
    variant === 'danger'
      ? 'vs-btn-danger'
      : variant === 'saffron'
        ? 'vs-btn-saffron'
        : variant === 'green'
          ? 'vs-btn-green'
          : 'vs-btn-primary';

  return (
    <Modal open={open} title={title} onClose={onCancel} maxWidthClass="max-w-md">
      <div className="space-y-4">
        <div className="flex items-start gap-3">
          <div
            className={`rounded-full p-2 shrink-0 ${
              variant === 'danger' ? 'bg-red-50 text-red-700' : 'bg-saffron-50 text-saffron-700'
            }`}
          >
            <AlertTriangle className="h-5 w-5" />
          </div>
          <p className="text-sm text-slate-700 leading-relaxed">{message}</p>
        </div>
        <div className="flex justify-end gap-2.5 pt-2 border-t border-slate-100">
          <button type="button" onClick={onCancel} className="vs-btn-outline text-sm py-2">
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={() => {
              onConfirm();
              onCancel();
            }}
            className={`${btnClass} text-sm py-2`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </Modal>
  );
};
