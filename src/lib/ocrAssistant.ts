import type { DocumentType } from '../types';

export interface OcrExtractionResult {
  registrationNumber?: string;
  driverName?: string;
  licenseNumber?: string;
  expiryDate?: string;
  rawSummary: string;
  confidence: number;
  mismatchFlags: string[];
  mode: 'live' | 'demo';
}

const REG_REGEX = /KA[-\s]?\d{2}[-\s]?[A-Z]{1,2}[-\s]?\d{4}/i;
const DL_REGEX = /KA\d{2}\s?\d{4}\s?\d{7}/i;
const DATE_REGEX = /(\d{4}-\d{2}-\d{2})|(\d{2}[/-]\d{2}[/-]\d{4})/;

function normalizePlate(plate?: string): string {
  return (plate || '').replace(/[^A-Z0-9]/gi, '').toUpperCase();
}

export async function runOcrDocumentAssistant(params: {
  file: File;
  documentType: DocumentType;
  submittedDriverName: string;
  submittedRegNumber: string;
  submittedLicenseNumber: string;
  submittedExpiryDate?: string;
  optionalPastedText?: string;
}): Promise<OcrExtractionResult> {
  const endpoint = import.meta.env.VITE_OCR_API_ENDPOINT as string | undefined;

  if (endpoint) {
    try {
      const formData = new FormData();
      formData.append('file', params.file);
      formData.append('document_type', params.documentType);
      const res = await fetch(endpoint, { method: 'POST', body: formData });
      if (res.ok) {
        const data = await res.json();
        const mismatches = computeMismatches(
          data,
          params.submittedDriverName,
          params.submittedRegNumber,
          params.submittedLicenseNumber,
          params.submittedExpiryDate
        );
        return {
          registrationNumber: data.registrationNumber,
          driverName: data.driverName,
          licenseNumber: data.licenseNumber,
          expiryDate: data.expiryDate,
          rawSummary: data.rawSummary || 'Extracted via configured live OCR service.',
          confidence: Number(data.confidence ?? 0.85),
          mismatchFlags: mismatches,
          mode: 'live',
        };
      }
    } catch {
      // Fall through to deterministic demo preview
    }
  }

  // Demo client-side extraction from filename / optional pasted OCR text
  const sourceText = `${params.file.name.replace(/[_-]/g, ' ')} ${params.optionalPastedText || ''}`;
  const matchedReg = sourceText.match(REG_REGEX)?.[0]?.toUpperCase().replace(/\s+/g, '-');
  const matchedDl = sourceText.match(DL_REGEX)?.[0]?.toUpperCase().replace(/\s+/g, '');
  const matchedDate = sourceText.match(DATE_REGEX)?.[0];

  const isNameMismatchTest = /mismatch|wrong|diff|test/i.test(params.file.name);
  const extractedReg =
    matchedReg ||
    (params.documentType !== 'driving_license'
      ? isNameMismatchTest
        ? 'KA-14-Z-9999'
        : params.submittedRegNumber
      : undefined);

  const extractedLicense =
    matchedDl ||
    (params.documentType === 'driving_license' ? params.submittedLicenseNumber : undefined);

  const extractedName = isNameMismatchTest
    ? 'Unmatched Sample Holder'
    : params.submittedDriverName;

  const extractedExpiry = matchedDate || params.submittedExpiryDate;

  const mismatchFlags = computeMismatches(
    {
      registrationNumber: extractedReg,
      driverName: extractedName,
      licenseNumber: extractedLicense,
      expiryDate: extractedExpiry,
    },
    params.submittedDriverName,
    params.submittedRegNumber,
    params.submittedLicenseNumber,
    params.submittedExpiryDate
  );

  const labelMap: Record<DocumentType, string> = {
    driving_license: 'Driving Licence',
    rc_book: 'RC Book',
    permit: 'Auto-Rickshaw Permit',
    insurance: 'Motor Insurance',
    fitness_certificate: 'Fitness Certificate',
    meter_calibration: 'Meter Calibration Certificate',
  };

  return {
    registrationNumber: extractedReg,
    driverName: extractedName,
    licenseNumber: extractedLicense,
    expiryDate: extractedExpiry,
    rawSummary: `DEMO OCR PREVIEW (${labelMap[params.documentType]}): Parsed "${params.file.name}" (${Math.max(1, Math.round(params.file.size / 1024))} KB). Configure VITE_OCR_API_ENDPOINT for live optical character recognition.`,
    confidence: params.optionalPastedText ? 0.84 : 0.72,
    mismatchFlags,
    mode: 'demo',
  };
}

function computeMismatches(
  extracted: {
    registrationNumber?: string;
    driverName?: string;
    licenseNumber?: string;
    expiryDate?: string;
  },
  submittedName: string,
  submittedReg: string,
  submittedLicense: string,
  submittedExpiry?: string
): string[] {
  const flags: string[] = [];

  if (
    extracted.registrationNumber &&
    submittedReg &&
    normalizePlate(extracted.registrationNumber) !== normalizePlate(submittedReg)
  ) {
    flags.push(
      `Vehicle registration mismatch: OCR found "${extracted.registrationNumber}", form has "${submittedReg}".`
    );
  }

  if (
    extracted.licenseNumber &&
    submittedLicense &&
    normalizePlate(extracted.licenseNumber) !== normalizePlate(submittedLicense)
  ) {
    flags.push(
      `Licence number mismatch: OCR found "${extracted.licenseNumber}", form has "${submittedLicense}".`
    );
  }

  if (
    extracted.driverName &&
    submittedName &&
    !extracted.driverName.toLowerCase().includes(submittedName.toLowerCase().split(' ')[0]) &&
    !submittedName.toLowerCase().includes(extracted.driverName.toLowerCase().split(' ')[0])
  ) {
    flags.push(
      `Name mismatch: OCR found "${extracted.driverName}", form has "${submittedName}".`
    );
  }

  if (extracted.expiryDate && submittedExpiry && extracted.expiryDate !== submittedExpiry) {
    flags.push(
      `Expiry date mismatch: OCR found "${extracted.expiryDate}", form has "${submittedExpiry}".`
    );
  }

  return flags;
}
