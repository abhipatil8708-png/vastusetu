import { useNavigate } from 'react-router-dom';
import React, { useState } from 'react';
import { MapPin, ShieldCheck, Star, Phone, CarFront, Navigation } from 'lucide-react';
import { PassengerMapLibreView } from '../../components/common/PassengerMapLibreView';
import { StatusBadge } from '../../components/common/StatusBadge';
import { Modal } from '../../components/common/Modal';
import { useGeolocation } from '../../hooks/useGeolocation';
import { useApp } from '../../store/AppContext';
import { SHIVAMOGGA_CENTER, SHIVAMOGGA_LANDMARKS } from '../../data/locations';
import { formatDate } from '../../lib/exportUtils';
import type { Driver } from '../../types';

export const NearbyAutosPage: React.FC = () => {
  const { drivers, autoStands, createTrip, currentUser, activeTariff } = useApp();
  const navigate = useNavigate();
  const gps = useGeolocation();
  const [selected, setSelected] = useState<Driver | null>(null);
  const [onlyAvailable, setOnlyAvailable] = useState(false);

  // Strictly show only APPROVED verified drivers in verified discovery!
  const verifiedDrivers = drivers.filter(
    (d) => d.verificationStatus === 'verified' && (!onlyAvailable || d.isAvailable)
  );

  const markers = [
    ...verifiedDrivers.map((d) => ({
      id: d.id,
      lat: d.vehicle.lastLat,
      lng: d.vehicle.lastLng,
      title: `${d.vehicle.registrationNumber} — ${d.fullName}`,
      subtitle: `${d.vehicle.isLocationSharing ? 'Live GPS Shared' : 'Demo Sample Location'} • ${d.isAvailable ? 'Available' : 'Busy'}`,
      color: d.isAvailable ? '#138808' : '#183153',
      isLiveGps: Boolean(d.vehicle.isLocationSharing),
    })),
    ...autoStands.map((s) => ({
      id: s.id,
      lat: s.lat,
      lng: s.lng,
      title: `Stand: ${s.nameEn}`,
      subtitle: `Capacity: ${s.capacity}`,
      color: '#F28C28',
    })),
  ];

  const handleRequestRide = (driver: Driver) => {
    const pickupLat = gps.position?.lat ?? SHIVAMOGGA_CENTER[0];
    const pickupLng = gps.position?.lng ?? SHIVAMOGGA_CENTER[1];
    const dest = SHIVAMOGGA_LANDMARKS[2]; // McGann Hospital default target
    const trip = createTrip({
      passengerId: currentUser?.id,
      passengerName: currentUser?.fullName || 'Passenger',
      driverId: driver.id,
      driverName: driver.fullName,
      vehicleRegistration: driver.vehicle.registrationNumber,
      tariffVersionCode: activeTariff.versionCode,
      pickupName: gps.position ? 'My GPS Location' : 'KSRTC Bus Stand',
      pickupLat,
      pickupLng,
      destinationName: dest.nameEn,
      destinationLat: dest.lat,
      destinationLng: dest.lng,
      distanceKm: 1.5,
      waitingMinutes: 0,
      isNightTrip: false,
      estimatedFare: activeTariff.minimumFare,
      status: 'requested',
    });
    setSelected(null);
    navigate(`/passenger/tracking/${trip.id}`);
  };

  return (
    <div className="space-y-5 animate-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-navy flex items-center gap-2">
            <MapPin className="h-6 w-6 text-indiaGreen" />
            <span>Find Nearby Participating Verified Autos</span>
          </h2>
          <p className="text-sm text-slate-600 mt-0.5">
            Only drivers with approved <strong>verified</strong> status appear here. Demo locations are explicitly labelled unless Live GPS is shared.
          </p>
        </div>
        <label className="flex items-center gap-2 text-sm font-semibold text-navy bg-white border border-slate-300 rounded-md px-3 py-2 cursor-pointer">
          <input
            type="checkbox"
            checked={onlyAvailable}
            onChange={(e) => setOnlyAvailable(e.target.checked)}
          />
          Available Only
        </label>
      </div>

      <div className="vs-card p-4">
        <PassengerMapLibreView
          center={gps.position ? [gps.position.lat, gps.position.lng] : SHIVAMOGGA_CENTER}
          markers={markers}
          userPosition={gps.position}
          onLocateMe={gps.locateOnce}
          locating={gps.status === 'locating'}
          gpsError={gps.errorMessage}
          heightClass="h-80"
        />
        <div className="flex flex-wrap gap-4 mt-3 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-indiaGreen" /> Available Verified Auto</span>
          <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-navy" /> On Duty / Busy</span>
          <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-saffron" /> Auto Stand</span>
          <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-blue-600" /> Your GPS Position</span>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {verifiedDrivers.map((d) => (
          <div key={d.id} className="vs-card p-5 flex flex-col gap-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-mono text-base font-bold text-navy">{d.vehicle.registrationNumber}</p>
                <p className="text-sm font-semibold text-slate-700">{d.fullName}</p>
              </div>
              <StatusBadge status="verified" />
            </div>
            <div className="text-xs text-slate-600 space-y-1">
              <p className="flex items-center gap-1.5"><CarFront className="h-3.5 w-3.5" /> {d.vehicle.makeModel} ({d.vehicle.fuelType})</p>
              <p className="flex items-center gap-1.5"><Star className="h-3.5 w-3.5 text-saffron" /> {d.ratingSummary.avg} ({d.ratingSummary.count} ratings)</p>
              <p className="flex items-center gap-1.5"><Phone className="h-3.5 w-3.5" /> {d.phone}</p>
              <p className="text-[11px] font-semibold">
                Location:{' '}
                <span className={d.vehicle.isLocationSharing ? 'text-indiaGreen-700' : 'text-amber-700'}>
                  {d.vehicle.isLocationSharing ? '● Live GPS Shared' : 'Demo Sample Point'}
                </span>
              </p>
            </div>
            <div className="mt-auto pt-2 flex items-center justify-between gap-2 border-t border-slate-100">
              <button type="button" onClick={() => setSelected(d)} className="vs-btn-outline text-xs py-1.5 px-3">
                Profile
              </button>
              {d.isAvailable && (
                <button type="button" onClick={() => handleRequestRide(d)} className="vs-btn-saffron text-xs py-1.5 px-3">
                  <Navigation className="h-3.5 w-3.5" /> Request Auto
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      <Modal open={Boolean(selected)} title="Verified Driver & Vehicle Profile" onClose={() => setSelected(null)}>
        {selected && (
          <div className="space-y-4 text-sm">
            <div className="flex items-center gap-3 rounded-lg bg-indiaGreen-50 border border-indiaGreen/30 p-3.5">
              <ShieldCheck className="h-8 w-8 text-indiaGreen shrink-0" />
              <div>
                <p className="font-bold text-navy text-base">{selected.fullName}</p>
                <p className="text-xs text-indiaGreen-700 font-semibold">
                  Badge: {selected.badgeNumber} &bull; Verified by {selected.verifiedBy || 'Authority'}
                </p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="bg-slate-50 border rounded p-3">
                <p className="text-[11px] uppercase text-slate-500 font-semibold">Vehicle Plate</p>
                <p className="font-mono font-bold text-navy">{selected.vehicle.registrationNumber}</p>
              </div>
              <div className="bg-slate-50 border rounded p-3">
                <p className="text-[11px] uppercase text-slate-500 font-semibold">Model &amp; Fuel</p>
                <p className="font-semibold text-navy">{selected.vehicle.makeModel} ({selected.vehicle.fuelType})</p>
              </div>
              <div className="bg-slate-50 border rounded p-3">
                <p className="text-[11px] uppercase text-slate-500 font-semibold">Permit Valid Until</p>
                <p className="font-semibold text-navy">{formatDate(selected.vehicle.permitExpiry)}</p>
              </div>
              <div className="bg-slate-50 border rounded p-3">
                <p className="text-[11px] uppercase text-slate-500 font-semibold">Insurance Valid Until</p>
                <p className="font-semibold text-navy">{formatDate(selected.vehicle.insuranceExpiry)}</p>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              {selected.isAvailable && (
                <button type="button" onClick={() => handleRequestRide(selected)} className="vs-btn-saffron text-xs">
                  Request Auto Now
                </button>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
