import React, { useState } from 'react';
import { PackageSearch, Plus } from 'lucide-react';
import { StatusBadge } from '../../components/common/StatusBadge';
import { Modal } from '../../components/common/Modal';
import { useApp } from '../../store/AppContext';
import { formatDateTime } from '../../lib/exportUtils';

export const LostFoundPage: React.FC = () => {
  const { currentUser, lostFoundReports, submitLostFound, updateLostFoundStatus } = useApp();
  const [open, setOpen] = useState(false);
  const [reportType, setReportType] = useState<'lost' | 'found'>('lost');
  const [itemCategory, setItemCategory] = useState('Bag / Wallet');
  const [itemDescription, setItemDescription] = useState('');
  const [vehicleReg, setVehicleReg] = useState('');
  const [routeDetails, setRouteDetails] = useState('');
  const [contactPhone, setContactPhone] = useState(currentUser?.phone || '');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    submitLostFound({
      reporterId: currentUser?.id,
      reporterName: currentUser?.fullName || 'User',
      reportType,
      itemCategory,
      itemDescription,
      vehicleRegistration: vehicleReg.toUpperCase() || undefined,
      routeDetails,
      contactPhone,
    });
    setOpen(false);
    setItemDescription('');
    setVehicleReg('');
    setRouteDetails('');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-navy flex items-center gap-2">
            <PackageSearch className="h-6 w-6 text-saffron-600" />
            <span>Lost &amp; Found Registry</span>
          </h2>
          <p className="text-sm text-slate-600 mt-0.5">
            Connect forgotten belongings directly to auto registration plates and trip routes.
          </p>
        </div>
        <button type="button" onClick={() => setOpen(true)} className="vs-btn-saffron">
          <Plus className="h-4 w-4" /> New Lost / Found Report
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {lostFoundReports.map((r) => (
          <div key={r.id} className="vs-card p-5 space-y-2.5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="text-xs font-mono text-slate-500">{r.referenceNumber}</span>
                <h3 className="font-bold text-navy text-base">{r.itemCategory}</h3>
              </div>
              <div className="flex gap-1.5">
                <StatusBadge status={r.reportType === 'lost' ? 'pending' : 'verified'} label={r.reportType.toUpperCase()} />
                <StatusBadge status={r.status} />
              </div>
            </div>
            <p className="text-sm text-slate-700">{r.itemDescription}</p>
            <div className="text-xs text-slate-600 space-y-0.5">
              <p>Vehicle: <strong className="font-mono">{r.vehicleRegistration || 'Unknown'}</strong></p>
              <p>Route: {r.routeDetails || '—'}</p>
              <p>Reported by: {r.reporterName} ({r.contactPhone}) • {formatDateTime(r.createdAt)}</p>
            </div>
            {r.status === 'open' && (r.reporterId === currentUser?.id || currentUser?.role === 'admin') && (
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => updateLostFoundStatus(r.id, 'returned')}
                  className="vs-btn-outline text-xs py-1.5 px-3"
                >
                  Mark Item Returned
                </button>
              </div>
            )}
          </div>
        ))}
      </div>

      <Modal open={open} title="Submit Lost or Found Report" onClose={() => setOpen(false)}>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="vs-label" htmlFor="lf-type">Report Type</label>
              <select id="lf-type" className="vs-input" value={reportType} onChange={(e) => setReportType(e.target.value as 'lost' | 'found')}>
                <option value="lost">I Lost an Item</option>
                <option value="found">I Found an Item</option>
              </select>
            </div>
            <div>
              <label className="vs-label" htmlFor="lf-cat">Item Category</label>
              <input id="lf-cat" required className="vs-input" value={itemCategory} onChange={(e) => setItemCategory(e.target.value)} />
            </div>
          </div>
          <div>
            <label className="vs-label" htmlFor="lf-desc">Item Description</label>
            <textarea id="lf-desc" required rows={2} className="vs-input" value={itemDescription} onChange={(e) => setItemDescription(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="vs-label" htmlFor="lf-plate">Auto Plate (if known)</label>
              <input id="lf-plate" className="vs-input uppercase" placeholder="KA-14-A-4821" value={vehicleReg} onChange={(e) => setVehicleReg(e.target.value)} />
            </div>
            <div>
              <label className="vs-label" htmlFor="lf-phone">Contact Phone</label>
              <input id="lf-phone" required className="vs-input" value={contactPhone} onChange={(e) => setContactPhone(e.target.value)} />
            </div>
          </div>
          <div>
            <label className="vs-label" htmlFor="lf-route">Route / Stand Details</label>
            <input id="lf-route" className="vs-input" placeholder="Bus Stand → McGann Hospital" value={routeDetails} onChange={(e) => setRouteDetails(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setOpen(false)} className="vs-btn-outline">Cancel</button>
            <button type="submit" className="vs-btn-primary">Submit Report</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
