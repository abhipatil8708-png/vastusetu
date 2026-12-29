import React, { useEffect, useState } from 'react';
import { Download, Printer } from 'lucide-react';
import { generateQrDataUrl } from '../../lib/qrUtils';

export const QrCodeCard: React.FC<{
  value: string;
  title: string;
  subtitle?: string;
  badgeText?: string;
  footerNote?: string;
  downloadName?: string;
}> = ({ value, title, subtitle, badgeText, footerNote, downloadName = 'vahanasetu-qr.png' }) => {
  const [dataUrl, setDataUrl] = useState<string>('');

  useEffect(() => {
    let active = true;
    generateQrDataUrl(value).then((url) => {
      if (active) setDataUrl(url);
    });
    return () => {
      active = false;
    };
  }, [value]);

  const handleDownload = () => {
    if (!dataUrl) return;
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = downloadName;
    a.click();
  };

  return (
    <div className="vs-card overflow-hidden max-w-sm w-full mx-auto">
      <div className="bg-navy text-white px-4 py-3 text-center">
        <p className="text-xs font-semibold uppercase tracking-wider text-saffron-200">
          VahanaSetu Identity Prototype
        </p>
        <h3 className="text-base font-bold mt-0.5">{title}</h3>
        {subtitle && <p className="text-xs text-slate-200 mt-0.5">{subtitle}</p>}
      </div>
      <div className="tricolor-bar" />
      <div className="p-5 flex flex-col items-center bg-white">
        {dataUrl ? (
          <img
            src={dataUrl}
            alt={`QR code for ${title}`}
            className="h-52 w-52 rounded-md border border-slate-200 p-1.5"
          />
        ) : (
          <div className="h-52 w-52 rounded-md border border-slate-200 bg-slate-100 animate-pulse" />
        )}
        {badgeText && (
          <span className="mt-3 rounded-full bg-navy-50 border border-navy/20 px-3 py-1 text-xs font-bold tracking-wide text-navy">
            {badgeText}
          </span>
        )}
        {footerNote && <p className="mt-2 text-center text-xs text-slate-500">{footerNote}</p>}
        <div className="mt-4 flex gap-2 w-full no-print">
          <button type="button" onClick={handleDownload} className="vs-btn-outline flex-1 text-xs py-2">
            <Download className="h-4 w-4" /> Download
          </button>
          <button type="button" onClick={() => window.print()} className="vs-btn-primary flex-1 text-xs py-2">
            <Printer className="h-4 w-4" /> Print
          </button>
        </div>
      </div>
    </div>
  );
};
