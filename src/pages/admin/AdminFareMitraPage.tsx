import React, { useState } from 'react';
import { Building2, Plus } from 'lucide-react';
import { StatusBadge } from '../../components/common/StatusBadge';
import { Modal } from '../../components/common/Modal';
import { useApp } from '../../store/AppContext';
import type { FareMitraLocation } from '../../types';

export const AdminFareMitraPage: React.FC = () => {
  const { fareMitraLocations, addFareMitraLocation, toggleFareMitraLocation } = useApp();
  const [open, setOpen] = useState(false);

  const [code, setCode] = useState('FM-SMG-06');
  const [nameEn, setNameEn] = useState('');
  const [nameKn, setNameKn] = useState('');
  const [locationType, setLocationType] = useState<FareMitraLocation['locationType']>('local_shop');
  const [address, setAddress] = useState('');
  const [partnerName, setPartnerName] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [operatingHours, setOperatingHours] = useState('08:00 AM - 08:00 PM');

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    addFareMitraLocation({
      code: code.toUpperCase(),
      nameEn,
      nameKn: nameKn || nameEn,
      locationType,
      address,
      city: 'Shivamogga',
      lat: 13.9299 + (Math.random() - 0.5) * 0.02,
      lng: 75.5681 + (Math.random() - 0.5) * 0.02,
      operatingHours,
      contactPhone,
      partnerName,
      isActive: true,
    });
    setOpen(false);
    setNameEn('');
    setNameKn('');
    setAddress('');
    setPartnerName('');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-navy flex items-center gap-2">
            <Building2 className="h-6 w-6 text-saffron-600" />
            <span>Fare Mitra Assistance Network Management</span>
          </h2>
          <p className="text-sm text-slate-600 mt-0.5">
            Register participating auto stands, hospitals, bus stations, citizen centres, and local shops.
          </p>
        </div>
        <button type="button" onClick={() => setOpen(true)} className="vs-btn-saffron">
          <Plus className="h-4 w-4" /> Register Assistance Partner
        </button>
      </div>

      <div className="vs-card overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-navy text-white text-xs uppercase">
            <tr>
              <th className="px-4 py-3">Code</th>
              <th className="px-4 py-3">Centre Name</th>
              <th className="px-4 py-3">Type</th>
              <th className="px-4 py-3">Partner / Hours</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Toggle</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {fareMitraLocations.map((loc) => (
              <tr key={loc.id} className="hover:bg-slate-50">
                <td className="px-4 py-3 font-mono text-xs font-bold text-navy">{loc.code}</td>
                <td className="px-4 py-3">
                  <p className="font-semibold text-navy">{loc.nameEn}</p>
                  <p className="text-xs text-slate-500">{loc.address}</p>
                </td>
                <td className="px-4 py-3 text-xs capitalize">{loc.locationType.replace(/_/g, ' ')}</td>
                <td className="px-4 py-3 text-xs">
                  <p className="font-medium">{loc.partnerName}</p>
                  <p className="text-slate-500">{loc.operatingHours} • {loc.contactPhone}</p>
                </td>
                <td className="px-4 py-3"><StatusBadge status={loc.isActive ? 'active' : 'closed'} /></td>
                <td className="px-4 py-3 text-right">
                  <button
                    type="button"
                    onClick={() => toggleFareMitraLocation(loc.id)}
                    className="vs-btn-outline text-xs py-1 px-2.5"
                  >
                    {loc.isActive ? 'Disable' : 'Enable'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal open={open} title="Add Participating Fare Mitra Location" onClose={() => setOpen(false)}>
        <form onSubmit={handleAdd} className="space-y-3.5 text-sm">
          <div className="grid grid-cols-2 gap-3">
            <div><label className="vs-label">Location Code</label><input required className="vs-input uppercase" value={code} onChange={(e) => setCode(e.target.value)} /></div>
            <div>
              <label className="vs-label">Location Type</label>
              <select className="vs-input" value={locationType} onChange={(e) => setLocationType(e.target.value as FareMitraLocation['locationType'])}>
                <option value="auto_stand">Auto Stand</option>
                <option value="bus_station">Bus Station</option>
                <option value="railway_station">Railway Station</option>
                <option value="hospital">Hospital Helpdesk</option>
                <option value="govt_service_centre">Citizen / Govt Service Centre</option>
                <option value="local_shop">Local Shop Volunteer</option>
              </select>
            </div>
          </div>
          <div><label className="vs-label">Name (English)</label><input required className="vs-input" value={nameEn} onChange={(e) => setNameEn(e.target.value)} /></div>
          <div><label className="vs-label">Name (Kannada, optional)</label><input className="vs-input" value={nameKn} onChange={(e) => setNameKn(e.target.value)} /></div>
          <div><label className="vs-label">Address</label><input required className="vs-input" value={address} onChange={(e) => setAddress(e.target.value)} /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className="vs-label">Partner / Committee</label><input required className="vs-input" value={partnerName} onChange={(e) => setPartnerName(e.target.value)} /></div>
            <div><label className="vs-label">Phone</label><input required className="vs-input" value={contactPhone} onChange={(e) => setContactPhone(e.target.value)} /></div>
          </div>
          <div><label className="vs-label">Operating Hours</label><input className="vs-input" value={operatingHours} onChange={(e) => setOperatingHours(e.target.value)} /></div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setOpen(false)} className="vs-btn-outline">Cancel</button>
            <button type="submit" className="vs-btn-primary">Register Location</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
