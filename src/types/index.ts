export type UserRole = 'passenger' | 'driver' | 'admin' | 'fare_mitra';
export type Language = 'en' | 'kn';
export type VerificationStatus = 'pending' | 'verified' | 'rejected' | 'suspended';
export type QrStatus = 'active' | 'revoked' | 'expired';
export type ViolationType =
  | 'overcharging'
  | 'refusal_of_service'
  | 'expired_permit'
  | 'expired_insurance'
  | 'uncalibrated_meter'
  | 'unsafe_driving'
  | 'missing_qr_display'
  | 'document_mismatch'
  | 'other';
export type ViolationSeverity = 'low' | 'medium' | 'high' | 'critical';
export type ViolationAction = 'warning' | 'notice' | 'fine_recorded' | 'suspension_recommended' | 'dismissed';
export type ViolationStatus = 'open' | 'under_review' | 'resolved' | 'appealed';
export type InspectionResult = 'passed' | 'warning' | 'failed';
export type DocumentType =
  | 'driving_license'
  | 'rc_book'
  | 'permit'
  | 'insurance'
  | 'fitness_certificate'
  | 'meter_calibration';
export type ComplaintCategory =
  | 'overcharging'
  | 'refusal_of_service'
  | 'harassment'
  | 'lost_property'
  | 'unsafe_driving'
  | 'other';
export type ComplaintStatus =
  | 'submitted'
  | 'under_review'
  | 'investigating'
  | 'driver_responded'
  | 'resolved'
  | 'dismissed';
export type PriorityLevel = 'low' | 'medium' | 'high' | 'urgent';

export interface Profile {
  id: string;
  email: string;
  fullName: string;
  phone: string;
  role: UserRole;
  preferredLanguage: Language;
  city: string;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  isActive: boolean;
  createdAt: string;
}

export interface Landmark {
  id: string;
  nameEn: string;
  nameKn: string;
  category: 'bus_stand' | 'railway' | 'hospital' | 'market' | 'education' | 'govt' | 'temple' | 'residential' | 'landmark';
  area: string;
  lat: number;
  lng: number;
  aliases: string[];
  isSavedDefault?: 'home' | 'hospital' | 'bus_stand' | 'railway';
}

export interface AutoStand {
  id: string;
  code: string;
  nameEn: string;
  nameKn: string;
  city: string;
  area: string;
  lat: number;
  lng: number;
  capacity: number;
  isParticipating: boolean;
}

export interface FareMitraLocation {
  id: string;
  code: string;
  nameEn: string;
  nameKn: string;
  locationType: 'auto_stand' | 'bus_station' | 'hospital' | 'govt_service_centre' | 'local_shop' | 'railway_station';
  address: string;
  city: string;
  lat: number;
  lng: number;
  operatingHours: string;
  contactPhone: string;
  partnerName: string;
  isActive: boolean;
}

export interface VehicleDocument {
  id: string;
  driverId: string;
  vehicleId?: string;
  documentType: DocumentType;
  fileName: string;
  filePreviewUrl?: string;
  storagePath?: string;
  signedUrl?: string;
  storageMode?: 'supabase_storage' | 'local_metadata';
  mimeType?: string;
  expiryDate?: string;
  reviewStatus: 'pending' | 'approved' | 'rejected' | 'mismatch_flagged';
  ocrExtracted?: {
    registrationNumber?: string;
    driverName?: string;
    licenseNumber?: string;
    expiryDate?: string;
    rawSummary: string;
    confidence: number;
  };
  ocrMismatchFlags: string[];
  ocrMode: 'live' | 'demo';
  reviewNotes?: string;
  createdAt: string;
}

export interface Vehicle {
  id: string;
  driverId: string;
  registrationNumber: string;
  makeModel: string;
  fuelType: 'LPG' | 'CNG' | 'Electric' | 'Petrol';
  manufactureYear: number;
  permitNumber: string;
  permitExpiry: string;
  insurancePolicyNumber: string;
  insuranceExpiry: string;
  fitnessExpiry: string;
  meterCalibratedAt?: string;
  qrCodeToken: string;
  qrStatus?: QrStatus;
  qrRevokedAt?: string;
  qrRevokedReason?: string;
  qrReissuedCount?: number;
  verificationStatus: VerificationStatus;
  lastLat: number;
  lastLng: number;
  isLocationSharing?: boolean;
  lastLocationUpdatedAt?: string;
  locationSource?: 'live_gps' | 'demo_seed';
}

export interface Driver {
  id: string;
  profileId: string;
  fullName: string;
  phone: string;
  licenseNumber: string;
  licenseExpiry: string;
  badgeNumber?: string;
  verificationStatus: VerificationStatus;
  rejectionReason?: string;
  verifiedAt?: string;
  verifiedBy?: string;
  isAvailable: boolean;
  currentStandId?: string;
  yearsExperience: number;
  languagesSpoken: string[];
  ratingSummary: { avg: number; count: number };
  vehicle: Vehicle;
  documents: VehicleDocument[];
}

export interface FareTariff {
  id: string;
  versionCode: string;
  city: string;
  title: string;
  isSampleDemo: boolean;
  minimumFare: number;
  includedDistanceKm: number;
  perKmRate: number;
  waitingChargePer15Min: number;
  nightSurchargePercent: number;
  nightStartHour: number;
  nightEndHour: number;
  luggageCharge: number;
  applicableConditionsEn: string;
  applicableConditionsKn: string;
  effectiveFrom: string;
  status: 'draft' | 'active' | 'archived';
  createdAt: string;
}

export interface FareEstimateResult {
  pickupName: string;
  destinationName: string;
  distanceKm: number;
  waitingMinutes: number;
  isNightTrip: boolean;
  hasExtraLuggage: boolean;
  baseFare: number;
  extraDistanceKm: number;
  extraDistanceCharge: number;
  waitingCharge: number;
  luggageCharge: number;
  subtotal: number;
  nightSurcharge: number;
  estimatedFare: number;
  tariff: FareTariff;
  calculatedAt: string;
}

export interface LatLngPoint {
  lat: number;
  lng: number;
}

export type RouteDeviationStatus = 'on_route' | 'checking' | 'deviated';

export type BookingState =
  | 'searching'
  | 'driver_assigned'
  | 'driver_accepted'
  | 'driver_approaching'
  | 'driver_arrived'
  | 'trip_started'
  | 'trip_completed'
  | 'no_drivers_available'
  | 'driver_rejected'
  | 'driver_cancelled'
  | 'passenger_cancelled'
  | 'timed_out'
  | 'passenger_no_show'
  | 'interrupted';

export interface BookingHistoryEntry {
  id: string;
  fromState?: BookingState;
  toState: BookingState;
  actorRole: UserRole | 'system';
  note: string;
  timestamp: string;
}

export interface TripReceipt {
  receiptNumber: string;
  bookingReference: string;
  issuedAt: string;
  pickupName: string;
  destinationName: string;
  driverName: string;
  vehicleRegistration: string;
  distanceKm: number;
  durationMinutes: number;
  waitingMinutes: number;
  baseFare: number;
  extraDistanceKm: number;
  extraDistanceCharge: number;
  waitingCharge: number;
  nightCharge: number;
  estimatedFare: number;
  finalFare: number;
  tariffVersionCode: string;
  isSampleTariff: boolean;
  disclaimer: string;
}

export interface RouteEvent {
  id: string;
  type: 'trip_started' | 'checking_route' | 'deviation_detected' | 'rerouted' | 'back_on_route' | 'trip_completed';
  message: string;
  distanceOffRouteM?: number;
  timestamp: string;
}

export interface LiveTripState {
  tripId: string;
  driverLocation?: LatLngPoint;
  driverAccuracyM?: number;
  lastDriverUpdateAt?: string;
  locationSource?: 'live_gps' | 'demo_simulation';
  passengerLocation?: LatLngPoint;
  plannedRoute: LatLngPoint[];
  activeRoute: LatLngPoint[];
  totalPlannedKm: number;
  distanceTravelledKm: number;
  remainingKm: number;
  etaMinutes: number;
  distanceOffRouteM: number;
  consecutiveOffRouteCount: number;
  deviationStatus: RouteDeviationStatus;
  rerouteCount: number;
  isSharingActive: boolean;
  events: RouteEvent[];
}

export interface Trip {
  id: string;
  referenceCode: string;
  passengerId?: string;
  passengerName: string;
  driverId?: string;
  driverName?: string;
  vehicleRegistration?: string;
  tariffVersionCode: string;
  pickupName: string;
  pickupLat: number;
  pickupLng: number;
  destinationName: string;
  destinationLat: number;
  destinationLng: number;
  distanceKm: number;
  waitingMinutes: number;
  isNightTrip: boolean;
  estimatedFare: number;
  quotedFare?: number;
  finalFarePaid?: number;
  fareDiscrepancyFlagged: boolean;
  status: 'estimated' | 'requested' | 'accepted' | 'in_progress' | 'completed' | 'cancelled';
  bookingState?: BookingState;
  pickupLandmark?: string;
  driverAssignedAt?: string;
  driverAcceptedAt?: string;
  driverArrivedAt?: string;
  cancelledBy?: 'passenger' | 'driver' | 'system' | 'admin';
  cancellationReason?: string;
  rejectedDriverIds?: string[];
  vehicleConfirmedByPassenger?: boolean;
  receiptNumber?: string;
  receiptIssuedAt?: string;
  isPrepaid?: boolean;
  prepaidPin?: string;
  prepaidPinVerified?: boolean;
  prepaidCounterName?: string;
  prepaidPaidAt?: string;
  delayAlertCount?: number;
  bookingHistory?: BookingHistoryEntry[];
  passengerRating?: number;
  passengerFeedback?: string;
  startedAt?: string;
  endLat?: number;
  endLng?: number;
  distanceTravelledKm?: number;
  routeDeviationDetected?: boolean;
  rerouteCount?: number;
  createdAt: string;
  completedAt?: string;
}

export interface TripShare {
  id: string;
  tripId: string;
  sharedBy: string;
  shareToken: string;
  recipientName: string;
  recipientPhone: string;
  channel: 'link' | 'sms_preview' | 'whatsapp_preview';
  expiresAt: string;
  isActive: boolean;
  revokedAt?: string;
  createdAt: string;
}

export interface TripMessage {
  id: string;
  tripId: string;
  senderId: string;
  senderRole: 'passenger' | 'driver' | 'admin';
  senderName: string;
  body: string;
  deliveryStatus: 'sent' | 'delivered' | 'read';
  createdAt: string;
}

export interface ComplaintAnalysis {
  aiCategory: ComplaintCategory;
  aiSummary: string;
  aiUrgencyIndicators: string[];
  aiSuggestedDepartment: string;
  aiConfidence: number;
  aiSuggestedPriority: PriorityLevel;
  aiMode: 'live' | 'demo';
}

export interface Complaint {
  id: string;
  referenceNumber: string;
  reporterId?: string;
  reporterRole: 'passenger' | 'fare_mitra' | 'driver' | 'anonymous';
  reporterName: string;
  reporterPhone?: string;
  tripId?: string;
  driverId?: string;
  vehicleRegistration: string;
  isVehicleRegistered: boolean;
  category: ComplaintCategory;
  description: string;
  pickupLocation?: string;
  destinationLocation?: string;
  incidentLat?: number;
  incidentLng?: number;
  latitude?: number;
  longitude?: number;
  address?: string;
  landmark?: string;
  ward?: string;
  locationAccuracy?: number;
  locationSource?: 'gps' | 'manual_map' | 'demo_seed' | 'unavailable';
  estimatedFare?: number;
  quotedFare?: number;
  finalFarePaid?: number;
  status: ComplaintStatus;
  priority: PriorityLevel;
  analysis: ComplaintAnalysis;
  humanReviewedBy?: string;
  humanReviewedAt?: string;
  humanOverrideNote?: string;
  assignedTo?: string;
  assignedDepartment?: string;
  driverResponse?: string;
  driverAppealStatus: 'none' | 'appealed' | 'upheld' | 'accepted';
  resolutionNotes?: string;
  evidenceFiles: {
    id: string;
    fileName: string;
    storagePath?: string;
    signedUrl?: string;
    storageMode?: 'supabase_storage' | 'local_metadata';
    note?: string;
    uploadedAt: string;
  }[];
  incidentAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface FareMitraAssistanceRecord {
  id: string;
  referenceNumber: string;
  helperId: string;
  helperName: string;
  locationId: string;
  locationName: string;
  passengerLabel: string;
  languageUsed: Language;
  pickupName: string;
  destinationName: string;
  distanceKm: number;
  estimatedFare: number;
  vehicleRegistration?: string;
  driverQuotedFare?: number;
  finalFarePaid?: number;
  incidentType: 'fare_check' | 'overcharge_dispute' | 'service_refusal' | 'elderly_guidance';
  discrepancyFlagged: boolean;
  escalatedComplaintId?: string;
  notes?: string;
  status: 'assisted' | 'flagged_for_review' | 'escalated_to_authority' | 'resolved';
  createdAt: string;
}

export interface QueueToken {
  id: string;
  tokenNumber: string;
  standId: string;
  standName: string;
  driverId?: string;
  driverName?: string;
  vehicleRegistration?: string;
  passengerId?: string;
  passengerName?: string;
  destinationName?: string;
  queueType: 'driver_stand' | 'passenger_wait';
  status: 'waiting' | 'called' | 'completed' | 'cancelled';
  issuedAt: string;
  completedAt?: string;
}

export interface LostFoundReport {
  id: string;
  referenceNumber: string;
  reporterId?: string;
  reporterName: string;
  tripId?: string;
  vehicleRegistration?: string;
  reportType: 'lost' | 'found';
  itemCategory: string;
  itemDescription: string;
  routeDetails?: string;
  contactPhone: string;
  status: 'open' | 'matched' | 'returned' | 'closed';
  createdAt: string;
}

export interface AppNotification {
  id: string;
  userId: string;
  title: string;
  message: string;
  category: 'info' | 'success' | 'warning' | 'alert';
  linkPath?: string;
  isRead: boolean;
  createdAt: string;
}

export interface AuditLog {
  id: string;
  actorId?: string;
  actorName: string;
  actorRole: string;
  action: string;
  entityType: string;
  entityId: string;
  details: string;
  createdAt: string;
}

export interface SavedPlace {
  key: 'home' | 'hospital' | 'bus_stand' | 'railway';
  labelEn: string;
  labelKn: string;
  landmarkId: string;
}

export interface EmergencyContact {
  id: string;
  nameEn: string;
  nameKn: string;
  number: string;
  descriptionEn: string;
  descriptionKn: string;
  isOfficialHelpline: boolean;
}

export interface Violation {
  id: string;
  referenceNumber: string;
  driverId?: string;
  driverName?: string;
  vehicleId?: string;
  vehicleRegistration: string;
  complaintId?: string;
  violationType: ViolationType;
  severity: ViolationSeverity;
  actionTaken: ViolationAction;
  description: string;
  fineAmount: number;
  status: ViolationStatus;
  issuedBy?: string;
  issuedByName?: string;
  issuedAt: string;
  resolutionNote?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Inspection {
  id: string;
  referenceNumber: string;
  driverId?: string;
  driverName?: string;
  vehicleId?: string;
  vehicleRegistration: string;
  inspectorId?: string;
  inspectorName?: string;
  inspectionDate: string;
  meterStatus: 'ok' | 'needs_calibration' | 'tampered' | 'missing';
  permitStatus: 'valid' | 'expiring_soon' | 'expired';
  insuranceStatus: 'valid' | 'expiring_soon' | 'expired';
  fitnessStatus: 'valid' | 'expiring_soon' | 'expired';
  safetyItemsOk: boolean;
  result: InspectionResult;
  notes?: string;
  nextDueDate?: string;
  createdAt: string;
}
