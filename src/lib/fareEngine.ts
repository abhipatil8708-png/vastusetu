import type { FareEstimateResult, FareTariff } from '../types';

export function isHourInNightWindow(hour: number, startHour: number, endHour: number): boolean {
  if (startHour === endHour) return false;
  if (startHour > endHour) {
    return hour >= startHour || hour < endHour;
  }
  return hour >= startHour && hour < endHour;
}

export function calculateFare(params: {
  pickupName: string;
  destinationName: string;
  distanceKm: number;
  tariff: FareTariff;
  waitingMinutes?: number;
  isNightTrip?: boolean;
  hasExtraLuggage?: boolean;
}): FareEstimateResult {
  const distanceKm = Math.max(0.1, Number(params.distanceKm.toFixed(2)));
  const waitingMinutes = Math.max(0, Math.round(params.waitingMinutes ?? 0));
  const isNightTrip = Boolean(params.isNightTrip);
  const hasExtraLuggage = Boolean(params.hasExtraLuggage);
  const { tariff } = params;

  const baseFare = tariff.minimumFare;
  const extraDistanceKm = Math.max(0, Number((distanceKm - tariff.includedDistanceKm).toFixed(2)));
  const extraDistanceCharge = Number((extraDistanceKm * tariff.perKmRate).toFixed(2));

  // First 5 minutes free waiting before 15-min billing blocks
  const billableWaitMins = Math.max(0, waitingMinutes - 5);
  const waitingBlocks = billableWaitMins > 0 ? Math.ceil(billableWaitMins / 15) : 0;
  const waitingCharge = Number((waitingBlocks * tariff.waitingChargePer15Min).toFixed(2));

  const luggageCharge = hasExtraLuggage ? tariff.luggageCharge : 0;
  const subtotal = Number((baseFare + extraDistanceCharge + waitingCharge + luggageCharge).toFixed(2));
  const nightSurcharge = isNightTrip
    ? Number(((subtotal * tariff.nightSurchargePercent) / 100).toFixed(2))
    : 0;

  const estimatedFare = Math.round(subtotal + nightSurcharge);

  return {
    pickupName: params.pickupName,
    destinationName: params.destinationName,
    distanceKm,
    waitingMinutes,
    isNightTrip,
    hasExtraLuggage,
    baseFare,
    extraDistanceKm,
    extraDistanceCharge,
    waitingCharge,
    luggageCharge,
    subtotal,
    nightSurcharge,
    estimatedFare,
    tariff,
    calculatedAt: new Date().toISOString(),
  };
}

export interface FareDiscrepancyCheck {
  flagged: boolean;
  difference: number;
  percentOver: number;
  severity: 'normal' | 'minor' | 'significant' | 'severe';
  summaryEn: string;
  summaryKn: string;
}

export function compareFareDiscrepancy(
  estimatedFare: number,
  quotedOrPaidFare?: number
): FareDiscrepancyCheck {
  if (!quotedOrPaidFare || quotedOrPaidFare <= 0 || estimatedFare <= 0) {
    return {
      flagged: false,
      difference: 0,
      percentOver: 0,
      severity: 'normal',
      summaryEn: 'No driver-quoted fare entered for comparison.',
      summaryKn: 'ಹೋಲಿಕೆಗಾಗಿ ಚಾಲಕರು ಕೇಳಿದ ದರ ನಮೂದಿಸಿಲ್ಲ.',
    };
  }

  const difference = Math.round(quotedOrPaidFare - estimatedFare);
  const percentOver = Number(((difference / estimatedFare) * 100).toFixed(1));

  // Allow small rounding/traffic variance threshold of ₹10 or 10%
  if (difference <= 10 || percentOver <= 10) {
    return {
      flagged: false,
      difference,
      percentOver,
      severity: 'normal',
      summaryEn:
        difference <= 0
          ? `Quoted fare (₹${quotedOrPaidFare}) is within or below the estimated tariff range (₹${estimatedFare}).`
          : `Quoted fare (₹${quotedOrPaidFare}) is within normal tolerance of the estimated fare (₹${estimatedFare}).`,
      summaryKn: `ಕೇಳಿದ ದರ (₹${quotedOrPaidFare}) ಅಂದಾಜು ದರದ (₹${estimatedFare}) ಮಿತಿಯಲ್ಲಿದೆ.`,
    };
  }

  if (percentOver >= 60 || difference >= 80) {
    return {
      flagged: true,
      difference,
      percentOver,
      severity: 'severe',
      summaryEn: `Potential major discrepancy: ₹${difference} (+${percentOver}%) above estimated tariff. Flagged for human review — not an automatic finding of guilt.`,
      summaryKn: `ಗಂಭೀರ ದರ ವ್ಯತ್ಯಾಸದ ಸಾಧ್ಯತೆ: ಅಂದಾಜು ದರಕ್ಕಿಂತ ₹${difference} (+${percentOver}%) ಹೆಚ್ಚು. ಮಾನವ ಪರಿಶೀಲನೆಗೆ ಗುರುತಿಸಲಾಗಿದೆ.`,
    };
  }

  if (percentOver >= 30 || difference >= 35) {
    return {
      flagged: true,
      difference,
      percentOver,
      severity: 'significant',
      summaryEn: `Potential overcharge discrepancy: ₹${difference} (+${percentOver}%) above estimated tariff. Flagged for review.`,
      summaryKn: `ಹೆಚ್ಚುವರಿ ದರ ವ್ಯತ್ಯಾಸದ ಸಾಧ್ಯತೆ: ಅಂದಾಜು ದರಕ್ಕಿಂತ ₹${difference} (+${percentOver}%) ಹೆಚ್ಚು. ಪರಿಶೀಲನೆಗೆ ಗುರುತಿಸಲಾಗಿದೆ.`,
    };
  }

  return {
    flagged: true,
    difference,
    percentOver,
    severity: 'minor',
    summaryEn: `Minor discrepancy of ₹${difference} (+${percentOver}%) above estimated tariff. Verify waiting time or meter reading before escalation.`,
    summaryKn: `ಅಂದಾಜು ದರಕ್ಕಿಂತ ₹${difference} (+${percentOver}%) ಸಣ್ಣ ವ್ಯತ್ಯಾಸ. ದೂರು ನೀಡುವ ಮೊದಲು ಕಾಯುವ ಸಮಯ ಅಥವಾ ಮೀಟರ್ ಪರಿಶೀಲಿಸಿ.`,
  };
}
