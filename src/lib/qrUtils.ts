import QRCode from 'qrcode';
import jsQR from 'jsqr';

export interface VehicleQrPayload {
  system: 'VAHANASETU';
  version: 1;
  token: string;
  registrationNumber: string;
}

export function buildVehicleQrString(token: string, registrationNumber: string): string {
  const payload: VehicleQrPayload = {
    system: 'VAHANASETU',
    version: 1,
    token,
    registrationNumber,
  };
  return JSON.stringify(payload);
}

export function parseVehicleQrString(raw: string): { token?: string; registrationNumber?: string } | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = JSON.parse(trimmed);
    if (parsed?.system === 'VAHANASETU' && (parsed.token || parsed.registrationNumber)) {
      return {
        token: typeof parsed.token === 'string' ? parsed.token : undefined,
        registrationNumber:
          typeof parsed.registrationNumber === 'string' ? parsed.registrationNumber : undefined,
      };
    }
  } catch {
    // Allow plain token or registration plate scan
  }
  if (trimmed.toUpperCase().startsWith('VS-QR-')) {
    return { token: trimmed };
  }
  if (/^KA[-\s]?\d{2}/i.test(trimmed)) {
    return { registrationNumber: trimmed.toUpperCase() };
  }
  return { token: trimmed, registrationNumber: trimmed };
}

export async function generateQrDataUrl(content: string): Promise<string> {
  return QRCode.toDataURL(content, {
    width: 300,
    margin: 2,
    color: {
      dark: '#183153',
      light: '#FFFFFF',
    },
    errorCorrectionLevel: 'M',
  });
}

export async function decodeQrFromImageFile(file: File): Promise<string | null> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const maxDim = 900;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const code = jsQR(imageData.data, imageData.width, imageData.height);
        resolve(code?.data || null);
      };
      img.onerror = () => resolve(null);
      img.src = String(reader.result);
    };
    reader.onerror = () => resolve(null);
    reader.readAsDataURL(file);
  });
}
