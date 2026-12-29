import React, { useState } from 'react';
import { MessageSquareWarning, Plus, Sparkles, LocateFixed, MapPin, CheckCircle2 } from 'lucide-react';
import { StatusBadge } from '../../components/common/StatusBadge';
import { Modal } from '../../components/common/Modal';
import { EmptyState } from '../../components/common/EmptyState';
import { PassengerMapLibreView } from '../../components/common/PassengerMapLibreView';
import { useGeolocation } from '../../hooks/useGeolocation';
import { useApp } from '../../store/AppContext';
import { reverseGeocodeNominatim } from '../../lib/osmGeoService';
import { uploadPrivateFile } from '../../lib/supabaseDb';
import { SHIVAMOGGA_CENTER, SHIVAMOGGA_LANDMARKS } from '../../data/locations';
import { formatDateTime } from '../../lib/exportUtils';
import type { ComplaintCategory } from '../../types';

export const ComplaintsPage: React.FC = () => {
  const { currentUser, complaints, submitComplaint } = useApp();
  const gps = useGeolocation();
  const [open, setOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [vehicleReg, setVehicleReg] = useState('');
  const [category, setCategory] = useState<ComplaintCategory>('overcharging');
  const [pickup, setPickup] = useState('KSRTC Bus Stand');
  const [destination, setDestination] = useState('McGann District Hospital');
  const [estFare, setEstFare] = useState('36');
  const [quotedFare, setQuotedFare] = useState('');
  const [description, setDescription] = useState('');
  const [evidenceFile, setEvidenceFile] = useState<File | null>(null);
  const [evidenceName, setEvidenceName] = useState('');

  // Structured incident location capture (no fabricated coordinates!)
  const [coords, setCoords] = useState<{ lat: number; lng: number; accuracy?: number; source: 'gps' | 'manual_map' } | null>(null);
  const [address, setAddress] = useState('');
  const [landmark, setLandmark] = useState('');
  const [ward, setWard] = useState('');
  const [locationConfirmed, setLocationConfirmed] = useState(false);

  const myComplaints = complaints.filter((c) => c.reporterId === currentUser?.id);

  const captureGpsLocation = () => {
    gps.locateOnce();
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        async (pos) => {
          const lat = pos.coords.latitude;
          const lng = pos.coords.longitude;
          setCoords({ lat, lng, accuracy: Math.round(pos.coords.accuracy), source: 'gps' });
          setLocationConfirmed(false);
          const geo = await reverseGeocodeNominatim(lat, lng);
          setAddress(geo.address);
          if (geo.landmark) setLandmark(geo.landmark);
          if (geo.ward) setWard(geo.ward);
        },
        () => {}
      );
    }
  };

  const handleManualMapPick = async (lat: number, lng: number) => {
    setCoords({ lat, lng, source: 'manual_map' });
    setLocationConfirmed(false);
    const geo = await reverseGeocodeNominatim(lat, lng);
    setAddress(geo.address);
    if (geo.landmark) setLandmark(geo.landmark);
    if (geo.ward) setWard(geo.ward);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      let uploadedName = evidenceName || undefined;
      if (evidenceFile) {
        const up = await uploadPrivateFile({
          bucket: 'complaint-evidence',
          folder: currentUser?.id || 'guest',
          file: evidenceFile,
        });
        if (up.storagePath) uploadedName = `${evidenceFile.name} (${up.storagePath})`;
      }
      await submitComplaint({
        reporterRole: 'passenger',
        reporterName: currentUser?.fullName || 'Passenger',
        reporterPhone: currentUser?.phone,
        vehicleRegistration: vehicleReg,
        category,
        description,
        pickupLocation: landmark || pickup,
        destinationLocation: destination,
        latitude: coords && locationConfirmed ? coords.lat : undefined,
        longitude: coords && locationConfirmed ? coords.lng : undefined,
        address: address || undefined,
        landmark: landmark || undefined,
        ward: ward || undefined,
        locationAccuracy: coords?.accuracy,
        locationSource: coords && locationConfirmed ? coords.source : 'unavailable',
        estimatedFare: Number(estFare) || undefined,
        quotedFare: Number(quotedFare) || undefined,
        evidenceFileName: uploadedName,
      });
      setOpen(false);
      setVehicleReg('');
      setQuotedFare('');
      setDescription('');
      setEvidenceFile(null);
      setEvidenceName('');
      setCoords(null);
      setAddress('');
      setLandmark('');
      setWard('');
      setLocationConfirmed(false);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-navy flex items-center gap-2">
            <MessageSquareWarning className="h-6 w-6 text-red-700" />
            <span>My Complaints &amp; Tracking</span>
          </h2>
          <p className="text-sm text-slate-600 mt-0.5">
            Captures verified GPS or manually confirmed map coordinates for the Traffic Police Hotspot Map.
          </p>
        </div>
        <button type="button" onClick={() => setOpen(true)} className="vs-btn-saffron">
          <Plus className="h-4 w-4" /> Register Complaint
        </button>
      </div>

      {myComplaints.length === 0 ? (
        <EmptyState
          icon={MessageSquareWarning}
          title="No complaints submitted"
          description="Use the button above to report overcharging, refusal of service, unsafe driving, or lost items."
        />
      ) : (
        <div className="space-y-4">
          {myComplaints.map((c) => (
            <div key={c.id} className="vs-card p-5 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-mono text-slate-500">
                    {c.referenceNumber} &bull; {formatDateTime(c.createdAt)} &bull; Plate:{' '}
                    <strong className="text-navy">{c.vehicleRegistration}</strong>
                  </p>
                  <h3 className="text-base font-bold text-navy capitalize mt-0.5">
                    {c.category.replace(/_/g, ' ')}
                  </h3>
                </div>
                <div className="flex gap-2">
                  <StatusBadge status={c.priority} />
                  <StatusBadge status={c.status} />
                </div>
              </div>
              <p className="text-sm text-slate-700">{c.description}</p>
              <p className="text-xs text-slate-600 flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-saffron-600 shrink-0" />
                {c.latitude !== undefined && c.longitude !== undefined
                  ? `${c.address || c.landmark || c.pickupLocation || ''} (${c.latitude.toFixed(4)}, ${c.longitude.toFixed(4)} • ${c.locationSource})`
                  : 'Location unavailable (no verified coordinates attached)'}
              </p>
              <div className="rounded-md bg-navy-50 border border-navy/15 p-3 text-xs flex flex-wrap items-center gap-x-4 gap-y-1">
                <span className="inline-flex items-center gap-1 font-bold text-navy">
                  <Sparkles className="h-3.5 w-3.5 text-saffron-600" /> AI Triage ({c.analysis.aiMode.toUpperCase()}):
                </span>
                <span>Dept: <strong>{c.assignedDepartment || c.analysis.aiSuggestedDepartment}</strong></span>
                <span>Confidence: <strong>{Math.round(c.analysis.aiConfidence * 100)}%</strong></span>
              </div>
              {c.driverResponse && (
                <div className="rounded-md bg-blue-50 border border-blue-200 p-3 text-xs text-blue-900">
                  <strong>Driver Response:</strong> {c.driverResponse}
                </div>
              )}
              {c.resolutionNotes && (
                <div className="rounded-md bg-indiaGreen-50 border border-indiaGreen/30 p-3 text-xs text-indiaGreen-700">
                  <strong>Resolution:</strong> {c.resolutionNotes}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <Modal open={open} title="Register Transport Complaint (with Incident Location)" onClose={() => setOpen(false)} maxWidthClass="max-w-2xl">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="vs-label" htmlFor="cmp-plate">Vehicle Plate Number *</label>
              <input id="cmp-plate" required className="vs-input uppercase" placeholder="KA-14-A-4821" value={vehicleReg} onChange={(e) => setVehicleReg(e.target.value)} />
            </div>
            <div>
              <label className="vs-label" htmlFor="cmp-cat">Category *</label>
              <select id="cmp-cat" className="vs-input" value={category} onChange={(e) => setCategory(e.target.value as ComplaintCategory)}>
                <option value="overcharging">Overcharging</option>
                <option value="refusal_of_service">Refusal of Service</option>
                <option value="unsafe_driving">Unsafe Driving</option>
                <option value="harassment">Harassment / Misbehaviour</option>
                <option value="lost_property">Lost Property</option>
                <option value="other">Other</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div><label className="vs-label" htmlFor="cmp-pickup">Pickup Area</label><input id="cmp-pickup" className="vs-input" value={pickup} onChange={(e) => setPickup(e.target.value)} /></div>
            <div><label className="vs-label" htmlFor="cmp-dest">Destination</label><input id="cmp-dest" className="vs-input" value={destination} onChange={(e) => setDestination(e.target.value)} /></div>
            <div><label className="vs-label" htmlFor="cmp-est">Estimated Fare (₹)</label><input id="cmp-est" type="number" className="vs-input" value={estFare} onChange={(e) => setEstFare(e.target.value)} /></div>
            <div><label className="vs-label" htmlFor="cmp-quoted">Driver Quoted / Charged (₹)</label><input id="cmp-quoted" type="number" className="vs-input" value={quotedFare} onChange={(e) => setQuotedFare(e.target.value)} /></div>
          </div>

          {/* Incident Location Picker (GPS or Manual Google Map Pick + Confirmation) */}
          <div className="rounded-lg border border-slate-300 bg-slate-50 p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-bold text-navy uppercase">Incident Location (Optional — Verified GPS or Manual Map Pick)</p>
              <button type="button" onClick={captureGpsLocation} className="vs-btn-primary text-xs py-1.5 px-3">
                <LocateFixed className="h-3.5 w-3.5" /> Use My GPS
              </button>
            </div>

            <PassengerMapLibreView
              center={coords ? [coords.lat, coords.lng] : SHIVAMOGGA_CENTER}
              markers={coords ? [{ id: 'inc', lat: coords.lat, lng: coords.lng, title: 'Selected Incident Spot', color: '#DC2626', label: '!' }] : []}
              onMapClick={handleManualMapPick}
              gpsError={gps.errorMessage}
              heightClass="h-44"
            />

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
              <input className="vs-input text-xs" placeholder="Address" value={address} onChange={(e) => setAddress(e.target.value)} />
              <input className="vs-input text-xs" placeholder="Landmark" value={landmark} onChange={(e) => setLandmark(e.target.value)} />
              <input className="vs-input text-xs" placeholder="Ward / Area" value={ward} onChange={(e) => setWard(e.target.value)} />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <select
                className="rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                defaultValue=""
                onChange={(e) => {
                  const lm = SHIVAMOGGA_LANDMARKS.find((l) => l.id === e.target.value);
                  if (lm) {
                    setCoords({ lat: lm.lat, lng: lm.lng, source: 'manual_map' });
                    setLandmark(lm.nameEn);
                    setWard(lm.area);
                    setAddress(`${lm.nameEn}, ${lm.area}, Shivamogga`);
                    setLocationConfirmed(false);
                  }
                }}
              >
                <option value="">Or pick Shivamogga landmark manually...</option>
                {SHIVAMOGGA_LANDMARKS.map((l) => (
                  <option key={l.id} value={l.id}>{l.nameEn} ({l.area})</option>
                ))}
              </select>

              {coords && (
                <label className="inline-flex items-center gap-1.5 font-bold text-indiaGreen-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={locationConfirmed}
                    onChange={(e) => setLocationConfirmed(e.target.checked)}
                  />
                  <CheckCircle2 className="h-3.5 w-3.5" /> Confirm location ({coords.lat.toFixed(4)}, {coords.lng.toFixed(4)})
                </label>
              )}
            </div>
            {coords && !locationConfirmed && (
              <p className="text-[11px] text-amber-800">
                Tick &ldquo;Confirm location&rdquo; to attach these coordinates to the Police Hotspot Map; otherwise it will be saved as Location unavailable.
              </p>
            )}
          </div>

          <div>
            <label className="vs-label" htmlFor="cmp-desc">Describe what happened *</label>
            <textarea id="cmp-desc" required rows={3} className="vs-input" placeholder="Include Kannada or English details..." value={description} onChange={(e) => setDescription(e.target.value)} />
          </div>

          <div>
            <label className="vs-label" htmlFor="cmp-ev">Attach Evidence (optional photo/receipt name)</label>
            <input
              id="cmp-ev"
              type="file"
              className="block w-full text-xs text-slate-600 file:mr-3 file:rounded-md file:border-0 file:bg-navy-50 file:px-3 file:py-2 file:font-semibold file:text-navy"
              onChange={(e) => {
                const f = e.target.files?.[0] || null;
                setEvidenceFile(f);
                setEvidenceName(f?.name || '');
              }}
            />
          </div>

          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setOpen(false)} className="vs-btn-outline">Cancel</button>
            <button type="submit" disabled={submitting} className="vs-btn-primary">
              {submitting ? 'Analyzing & Submitting...' : 'Submit Complaint'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
