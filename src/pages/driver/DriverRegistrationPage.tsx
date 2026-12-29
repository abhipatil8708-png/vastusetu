import React, { useState } from 'react';
import { CarFront, Upload, Sparkles, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { StatusBadge } from '../../components/common/StatusBadge';
import { useApp } from '../../store/AppContext';
import { runOcrDocumentAssistant } from '../../lib/ocrAssistant';
import { uploadPrivateFile } from '../../lib/supabaseDb';
import { formatDateTime } from '../../lib/exportUtils';
import type { DocumentType, Driver } from '../../types';

export const DriverRegistrationPage: React.FC = () => {
  const { currentUser, drivers, autoStands, registerOrUpdateDriver, addDriverDocument } = useApp();
  const existing = drivers.find((d) => d.profileId === currentUser?.id);

  const [fullName, setFullName] = useState(existing?.fullName || currentUser?.fullName || '');
  const [phone, setPhone] = useState(existing?.phone || currentUser?.phone || '');
  const [licenseNumber, setLicenseNumber] = useState(existing?.licenseNumber || '');
  const [licenseExpiry, setLicenseExpiry] = useState(existing?.licenseExpiry || '2028-12-31');
  const [yearsExperience, setYearsExperience] = useState(existing?.yearsExperience || 2);
  const [regNumber, setRegNumber] = useState(existing?.vehicle.registrationNumber || '');
  const [makeModel, setMakeModel] = useState(existing?.vehicle.makeModel || 'Bajaj RE Compact LPG');
  const [fuelType, setFuelType] = useState<Driver['vehicle']['fuelType']>(
    existing?.vehicle.fuelType || 'LPG'
  );
  const [manufactureYear, setManufactureYear] = useState(existing?.vehicle.manufactureYear || 2023);
  const [permitNumber, setPermitNumber] = useState(existing?.vehicle.permitNumber || '');
  const [permitExpiry, setPermitExpiry] = useState(existing?.vehicle.permitExpiry || '2028-06-30');
  const [insurancePolicyNumber, setInsurancePolicyNumber] = useState(
    existing?.vehicle.insurancePolicyNumber || ''
  );
  const [insuranceExpiry, setInsuranceExpiry] = useState(
    existing?.vehicle.insuranceExpiry || '2027-12-31'
  );
  const [fitnessExpiry, setFitnessExpiry] = useState(existing?.vehicle.fitnessExpiry || '2028-06-30');
  const [standId, setStandId] = useState(existing?.currentStandId || autoStands[0]?.id || 'stand-1');

  // OCR Upload state
  const [docType, setDocType] = useState<DocumentType>('rc_book');
  const [docExpiry, setDocExpiry] = useState('');
  const [pastedOcrText, setPastedOcrText] = useState('');
  const [uploading, setUploading] = useState(false);

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    registerOrUpdateDriver({
      fullName,
      phone,
      licenseNumber,
      licenseExpiry,
      yearsExperience,
      languagesSpoken: ['Kannada', 'English'],
      registrationNumber: regNumber,
      makeModel,
      fuelType,
      manufactureYear,
      permitNumber,
      permitExpiry,
      insurancePolicyNumber,
      insuranceExpiry,
      fitnessExpiry,
      currentStandId: standId,
    });
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !existing) return;
    setUploading(true);
    try {
      const ocr = await runOcrDocumentAssistant({
        file,
        documentType: docType,
        submittedDriverName: fullName,
        submittedRegNumber: regNumber,
        submittedLicenseNumber: licenseNumber,
        submittedExpiryDate: docExpiry || undefined,
        optionalPastedText: pastedOcrText || undefined,
      });

      const uploadRes = await uploadPrivateFile({
        bucket: 'driver-documents',
        folder: existing.id,
        file,
      });

      addDriverDocument(existing.id, {
        vehicleId: existing.vehicle.id,
        documentType: docType,
        fileName: file.name,
        storagePath: uploadRes.storagePath,
        signedUrl: uploadRes.signedUrl,
        storageMode: uploadRes.storageMode,
        mimeType: file.type,
        expiryDate: docExpiry || ocr.expiryDate,
        reviewStatus: ocr.mismatchFlags.length > 0 ? 'mismatch_flagged' : 'pending',
        ocrExtracted: {
          registrationNumber: ocr.registrationNumber,
          driverName: ocr.driverName,
          licenseNumber: ocr.licenseNumber,
          expiryDate: ocr.expiryDate,
          rawSummary: ocr.rawSummary,
          confidence: ocr.confidence,
        },
        ocrMismatchFlags: ocr.mismatchFlags,
        ocrMode: ocr.mode,
      });
      setPastedOcrText('');
      e.target.value = '';
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-navy flex items-center gap-2">
            <CarFront className="h-6 w-6 text-saffron-600" />
            <span>Driver Registration &amp; Document Verification</span>
          </h2>
          <p className="text-sm text-slate-600 mt-0.5">
            Only authorized Traffic Police / Admin officers can change verification status.
          </p>
        </div>
        {existing && <StatusBadge status={existing.verificationStatus} />}
      </div>

      <form onSubmit={handleSaveProfile} className="vs-card p-6 space-y-5">
        <h3 className="font-bold text-navy border-b pb-2">1. Personal &amp; Licence Details</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="vs-label" htmlFor="dr-name">Full Name *</label>
            <input id="dr-name" required className="vs-input" value={fullName} onChange={(e) => setFullName(e.target.value)} />
          </div>
          <div>
            <label className="vs-label" htmlFor="dr-phone">Phone *</label>
            <input id="dr-phone" required className="vs-input" value={phone} onChange={(e) => setPhone(e.target.value)} />
          </div>
          <div>
            <label className="vs-label" htmlFor="dr-dl">Driving Licence # *</label>
            <input id="dr-dl" required className="vs-input uppercase" placeholder="KA1420200012345" value={licenseNumber} onChange={(e) => setLicenseNumber(e.target.value)} />
          </div>
          <div>
            <label className="vs-label" htmlFor="dr-dl-exp">Licence Expiry *</label>
            <input id="dr-dl-exp" type="date" required className="vs-input" value={licenseExpiry} onChange={(e) => setLicenseExpiry(e.target.value)} />
          </div>
        </div>

        <h3 className="font-bold text-navy border-b pb-2 pt-2">2. Vehicle, Permit &amp; Insurance</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="vs-label" htmlFor="dr-plate">Registration Number *</label>
            <input id="dr-plate" required className="vs-input uppercase" placeholder="KA-14-A-1234" value={regNumber} onChange={(e) => setRegNumber(e.target.value)} />
          </div>
          <div>
            <label className="vs-label" htmlFor="dr-model">Make &amp; Model *</label>
            <input id="dr-model" required className="vs-input" value={makeModel} onChange={(e) => setMakeModel(e.target.value)} />
          </div>
          <div>
            <label className="vs-label" htmlFor="dr-fuel">Fuel Type</label>
            <select id="dr-fuel" className="vs-input" value={fuelType} onChange={(e) => setFuelType(e.target.value as Driver['vehicle']['fuelType'])}>
              <option value="LPG">LPG</option>
              <option value="CNG">CNG</option>
              <option value="Electric">Electric</option>
              <option value="Petrol">Petrol</option>
            </select>
          </div>
          <div>
            <label className="vs-label" htmlFor="dr-year">Manufacture Year</label>
            <input id="dr-year" type="number" min={1995} max={2030} className="vs-input" value={manufactureYear} onChange={(e) => setManufactureYear(Number(e.target.value))} />
          </div>
          <div>
            <label className="vs-label" htmlFor="dr-permit">Permit Number *</label>
            <input id="dr-permit" required className="vs-input" value={permitNumber} onChange={(e) => setPermitNumber(e.target.value)} />
          </div>
          <div>
            <label className="vs-label" htmlFor="dr-permit-exp">Permit Expiry *</label>
            <input id="dr-permit-exp" type="date" required className="vs-input" value={permitExpiry} onChange={(e) => setPermitExpiry(e.target.value)} />
          </div>
          <div>
            <label className="vs-label" htmlFor="dr-ins">Insurance Policy # *</label>
            <input id="dr-ins" required className="vs-input" value={insurancePolicyNumber} onChange={(e) => setInsurancePolicyNumber(e.target.value)} />
          </div>
          <div>
            <label className="vs-label" htmlFor="dr-ins-exp">Insurance Expiry *</label>
            <input id="dr-ins-exp" type="date" required className="vs-input" value={insuranceExpiry} onChange={(e) => setInsuranceExpiry(e.target.value)} />
          </div>
          <div>
            <label className="vs-label" htmlFor="dr-fit-exp">Fitness Expiry</label>
            <input id="dr-fit-exp" type="date" className="vs-input" value={fitnessExpiry} onChange={(e) => setFitnessExpiry(e.target.value)} />
          </div>
          <div>
            <label className="vs-label" htmlFor="dr-exp">Experience (years)</label>
            <input id="dr-exp" type="number" min={0} max={50} className="vs-input" value={yearsExperience} onChange={(e) => setYearsExperience(Number(e.target.value))} />
          </div>
          <div className="lg:col-span-2">
            <label className="vs-label" htmlFor="dr-stand">Primary Auto Stand</label>
            <select id="dr-stand" className="vs-input" value={standId} onChange={(e) => setStandId(e.target.value)}>
              {autoStands.map((s) => (
                <option key={s.id} value={s.id}>{s.nameEn} ({s.area})</option>
              ))}
            </select>
          </div>
        </div>

        <button type="submit" className="vs-btn-primary">
          {existing ? 'Update Application Details' : 'Submit Driver Application'}
        </button>
      </form>

      {/* OCR Document Upload Section */}
      <div className="vs-card p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h3 className="font-bold text-navy flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-saffron-600" />
              <span>3. Document Uploads &amp; OCR Verification Assistant</span>
            </h3>
            <p className="text-xs text-slate-600 mt-0.5">
              Compares extracted details with your submitted form and flags mismatches for manual authority review.
              (Demo preview unless <code>VITE_OCR_API_ENDPOINT</code> is configured. Tip: include a different plate like <code>KA-14-Z-9999</code> in the optional text box to test mismatch flagging!)
            </p>
          </div>
        </div>

        {!existing ? (
          <p className="text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-md p-3">
            Save your driver &amp; vehicle details above first to enable document uploads.
          </p>
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
              <div>
                <label className="vs-label" htmlFor="doc-type">Document Type</label>
                <select id="doc-type" className="vs-input" value={docType} onChange={(e) => setDocType(e.target.value as DocumentType)}>
                  <option value="driving_license">Driving Licence</option>
                  <option value="rc_book">RC Book</option>
                  <option value="permit">Auto Permit</option>
                  <option value="insurance">Motor Insurance</option>
                  <option value="fitness_certificate">Fitness Certificate</option>
                  <option value="meter_calibration">Meter Calibration Certificate</option>
                </select>
              </div>
              <div>
                <label className="vs-label" htmlFor="doc-exp">Document Expiry (optional)</label>
                <input id="doc-exp" type="date" className="vs-input" value={docExpiry} onChange={(e) => setDocExpiry(e.target.value)} />
              </div>
              <div>
                <label className="vs-label" htmlFor="doc-ocr-text">Optional Sample OCR Text</label>
                <input
                  id="doc-ocr-text"
                  className="vs-input"
                  placeholder="e.g. KA-14-Z-9999 (optional test)"
                  value={pastedOcrText}
                  onChange={(e) => setPastedOcrText(e.target.value)}
                />
              </div>
            </div>

            <label className="inline-flex cursor-pointer items-center gap-2 rounded-md bg-saffron px-4 py-2.5 text-sm font-semibold text-white hover:bg-saffron-600">
              <Upload className="h-4 w-4" />
              <span>{uploading ? 'Running OCR Assistant...' : 'Upload Document & Run OCR Check'}</span>
              <input type="file" accept="image/*,.pdf" className="hidden" onChange={handleFileUpload} disabled={uploading} />
            </label>

            <div className="space-y-3 pt-2">
              {existing.documents.map((doc) => (
                <div
                  key={doc.id}
                  className={`rounded-md border p-4 text-sm ${
                    doc.ocrMismatchFlags.length > 0 ? 'border-red-300 bg-red-50/40' : 'border-slate-200 bg-slate-50'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-bold text-navy capitalize">
                        {doc.documentType.replace(/_/g, ' ')} — <span className="font-mono text-xs font-normal">{doc.fileName}</span>
                      </p>
                      <p className="text-xs text-slate-500">
                        Uploaded {formatDateTime(doc.createdAt)} • OCR Mode: <strong>{doc.ocrMode.toUpperCase()}</strong>
                      </p>
                    </div>
                    <StatusBadge status={doc.reviewStatus} />
                  </div>
                  {doc.ocrExtracted && (
                    <p className="text-xs text-slate-700 mt-2">{doc.ocrExtracted.rawSummary}</p>
                  )}
                  {doc.ocrMismatchFlags.length > 0 ? (
                    <ul className="mt-2 space-y-1 text-xs font-semibold text-red-700">
                      {doc.ocrMismatchFlags.map((flag, i) => (
                        <li key={i} className="flex items-start gap-1.5">
                          <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5" /> {flag}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-2 text-xs font-semibold text-indiaGreen-700 inline-flex items-center gap-1">
                      <CheckCircle2 className="h-3.5 w-3.5" /> No OCR field mismatches flagged.
                    </p>
                  )}
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
};
