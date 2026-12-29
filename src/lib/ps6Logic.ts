import type { Complaint, Driver, QrStatus, Vehicle } from '../types';
import { daysUntil } from './exportUtils';

/**
 * Generates a cryptographically-friendlier 4-digit ride-start PIN for Prepaid Auto slips.
 */
export function generatePrepaidPin(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const arr = new Uint32Array(1);
    crypto.getRandomValues(arr);
    return String(1000 + (arr[0] % 9000));
  }
  return String(Math.floor(1000 + Math.random() * 9000));
}

export function validatePrepaidPin(expectedPin: string | undefined, enteredPin: string): boolean {
  if (!expectedPin) return true;
  const cleanExpected = expectedPin.replace(/\D/g, '');
  const cleanEntered = enteredPin.replace(/\D/g, '');
  return cleanExpected.length === 4 && cleanExpected === cleanEntered;
}

export function generateQrToken(registrationNumber: string, reissuedCount: number): string {
  const plateClean = registrationNumber.replace(/[^A-Z0-9]/gi, '').slice(-4).toUpperCase() || '0000';
  const suffix = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `VS-QR-SMG-${plateClean}-R${reissuedCount}-${suffix}`;
}

export function getEffectiveQrStatus(vehicle: Pick<Vehicle, 'qrStatus' | 'verificationStatus' | 'permitExpiry'>): {
  status: QrStatus;
  allowBoarding: boolean;
  reason?: string;
} {
  if (vehicle.qrStatus === 'revoked') {
    return {
      status: 'revoked',
      allowBoarding: false,
      reason: 'This QR card has been revoked by Traffic Police / Transport Authority.',
    };
  }
  const permitDays = daysUntil(vehicle.permitExpiry);
  if (vehicle.qrStatus === 'expired' || (permitDays !== null && permitDays < 0)) {
    return {
      status: 'expired',
      allowBoarding: false,
      reason: 'This QR card or vehicle permit has expired. Renew permit before boarding.',
    };
  }
  if (vehicle.verificationStatus !== 'verified') {
    return {
      status: 'active',
      allowBoarding: false,
      reason: `Vehicle status is ${vehicle.verificationStatus.toUpperCase()} — not yet approved.`,
    };
  }
  return { status: 'active', allowBoarding: true };
}

export interface DriverComplaintSummaryRow {
  driverId: string;
  driverName: string;
  vehicleRegistration: string;
  verificationStatus: Driver['verificationStatus'];
  totalComplaints: number;
  openComplaints: number;
  resolvedComplaints: number;
  overchargeCount: number;
  refusalCount: number;
}

export function computeDriverComplaintStats(
  drivers: Driver[],
  complaints: Complaint[]
): DriverComplaintSummaryRow[] {
  return drivers
    .map((d) => {
      const matched = complaints.filter(
        (c) =>
          c.driverId === d.id ||
          c.vehicleRegistration.replace(/[^A-Z0-9]/gi, '').toUpperCase() ===
            d.vehicle.registrationNumber.replace(/[^A-Z0-9]/gi, '').toUpperCase()
      );
      return {
        driverId: d.id,
        driverName: d.fullName,
        vehicleRegistration: d.vehicle.registrationNumber,
        verificationStatus: d.verificationStatus,
        totalComplaints: matched.length,
        openComplaints: matched.filter((c) => c.status !== 'resolved' && c.status !== 'dismissed').length,
        resolvedComplaints: matched.filter((c) => c.status === 'resolved').length,
        overchargeCount: matched.filter((c) => c.category === 'overcharging').length,
        refusalCount: matched.filter((c) => c.category === 'refusal_of_service').length,
      };
    })
    .filter((row) => row.totalComplaints > 0)
    .sort((a, b) => b.totalComplaints - a.totalComplaints);
}

export function countExpiringPermits(drivers: Driver[], withinDays = 30): number {
  return drivers.filter((d) => {
    const p = daysUntil(d.vehicle.permitExpiry);
    const ins = daysUntil(d.vehicle.insuranceExpiry);
    return (p !== null && p <= withinDays) || (ins !== null && ins <= withinDays);
  }).length;
}
