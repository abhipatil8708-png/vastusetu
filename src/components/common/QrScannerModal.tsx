import React, { useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import { QrCode, Upload, Search, Camera, StopCircle, AlertCircle } from 'lucide-react';
import { decodeQrFromImageFile, parseVehicleQrString } from '../../lib/qrUtils';
import { Modal } from './Modal';

export const QrScannerModal: React.FC<{
  open: boolean;
  onClose: () => void;
  onResult: (query: string) => void;
}> = ({ open, onClose, onResult }) => {
  const [manual, setManual] = useState('');
  const [error, setError] = useState('');
  const [scanningFile, setScanningFile] = useState(false);
  const [cameraActive, setCameraActive] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);

  const stopCamera = () => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    if (!open) stopCamera();
    return () => stopCamera();
  }, [open]);

  const startLiveCamera = async () => {
    setError('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setError('Live camera access is unavailable in this browser. Please upload a QR image or enter the plate manually.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
      });
      streamRef.current = stream;
      setCameraActive(true);
      window.requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
          scanLoop();
        }
      });
    } catch {
      setError('Camera permission denied or no camera detected. You can upload a QR photo or enter the plate below.');
      stopCamera();
    }
  };

  const scanLoop = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || !streamRef.current) return;

    if (video.readyState === video.HAVE_ENOUGH_DATA) {
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const code = jsQR(img.data, img.width, img.height);
        if (code?.data) {
          const parsed = parseVehicleQrString(code.data);
          stopCamera();
          onResult(parsed?.token || parsed?.registrationNumber || code.data);
          onClose();
          return;
        }
      }
    }
    rafRef.current = requestAnimationFrame(scanLoop);
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const parsed = parseVehicleQrString(manual);
    if (!parsed) {
      setError('Enter a valid registration plate (e.g. KA-14-A-4821) or QR token.');
      return;
    }
    stopCamera();
    onResult(parsed.token || parsed.registrationNumber || manual);
    onClose();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setScanningFile(true);
    try {
      const decoded = await decodeQrFromImageFile(file);
      if (!decoded) {
        setError('Could not read a QR code from this image. Try a clearer image or enter the plate manually.');
        return;
      }
      const parsed = parseVehicleQrString(decoded);
      stopCamera();
      onResult(parsed?.token || parsed?.registrationNumber || decoded);
      onClose();
    } finally {
      setScanningFile(false);
    }
  };

  return (
    <Modal open={open} title="Scan or Verify Auto QR Identity" onClose={() => { stopCamera(); onClose(); }}>
      <div className="space-y-4">
        {/* Live Camera Viewfinder */}
        <div className="rounded-lg border-2 border-navy/25 bg-slate-900 overflow-hidden text-center">
          {cameraActive ? (
            <div className="relative">
              <video ref={videoRef} playsInline muted className="w-full h-56 object-cover" />
              <div className="absolute inset-0 border-[3px] border-saffron/80 m-8 rounded-lg pointer-events-none" />
              <button
                type="button"
                onClick={stopCamera}
                className="absolute bottom-3 left-1/2 -translate-x-1/2 vs-btn-danger text-xs py-1.5 px-3"
              >
                <StopCircle className="h-4 w-4" /> Stop Camera
              </button>
              <canvas ref={canvasRef} className="hidden" />
            </div>
          ) : (
            <div className="p-5 text-white space-y-2">
              <Camera className="h-8 w-8 mx-auto text-saffron" />
              <p className="text-sm font-bold">Live Camera QR Scanner</p>
              <p className="text-xs text-slate-300">
                Point your camera at the auto-rickshaw's VahanaSetu QR card (decoded locally using jsQR).
              </p>
              <button type="button" onClick={startLiveCamera} className="vs-btn-saffron text-xs mt-1">
                <Camera className="h-4 w-4" /> Start Live Camera Scan
              </button>
            </div>
          )}
        </div>

        {/* Image Upload Fallback */}
        <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-bold text-navy">Or Upload QR Photo / Screenshot</p>
            <p className="text-[11px] text-slate-500">Works offline and without webcam access.</p>
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={scanningFile}
            className="vs-btn-outline text-xs py-1.5"
          >
            <Upload className="h-3.5 w-3.5" />
            {scanningFile ? 'Decoding...' : 'Select Image'}
          </button>
        </div>

        {/* Manual Entry */}
        <form onSubmit={handleManualSubmit} className="space-y-2">
          <label className="vs-label" htmlFor="manual-plate-input">
            Or enter Registration Number / QR Token
          </label>
          <div className="flex gap-2">
            <input
              id="manual-plate-input"
              className="vs-input"
              placeholder="e.g. KA-14-A-4821 or VS-QR-SMG-4821-VER"
              value={manual}
              onChange={(e) => setManual(e.target.value)}
            />
            <button type="submit" className="vs-btn-primary shrink-0 text-xs">
              <Search className="h-4 w-4" /> Verify
            </button>
          </div>
        </form>

        <div>
          <p className="text-xs font-semibold text-slate-500 uppercase mb-2">
            Quick Demo Verification Samples
          </p>
          <div className="flex flex-wrap gap-2">
            {['KA-14-A-4821', 'KA-14-A-1190', 'KA-14-B-7319', 'KA-14-UNREG-91'].map((plate) => (
              <button
                key={plate}
                type="button"
                onClick={() => {
                  stopCamera();
                  onResult(plate);
                  onClose();
                }}
                className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-navy hover:bg-navy-50"
              >
                <QrCode className="h-3.5 w-3.5" /> {plate}
              </button>
            ))}
          </div>
        </div>

        {error && (
          <div className="flex items-start gap-2 rounded-md border border-red-200 bg-red-50 p-3 text-xs text-red-700">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}
      </div>
    </Modal>
  );
};
