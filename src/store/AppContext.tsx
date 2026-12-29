import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import type {
  Profile,
  UserRole,
  Driver,
  VehicleDocument,
  FareTariff,
  Trip,
  TripShare,
  TripMessage,
  BookingState,
  BookingHistoryEntry,
  LiveTripState,
  LatLngPoint,
  RouteEvent,
  Complaint,
  ComplaintStatus,
  ComplaintCategory,
  PriorityLevel,
  FareMitraLocation,
  FareMitraAssistanceRecord,
  AutoStand,
  QueueToken,
  LostFoundReport,
  AppNotification,
  AuditLog,
  VerificationStatus,
  FareEstimateResult,
  Language,
  Violation,
  ViolationStatus,
  Inspection,
} from '../types';
import {
  DEMO_ACCOUNTS,
  SEED_AUTO_STANDS,
  SEED_FARE_MITRA_LOCATIONS,
  SEED_TARIFFS,
  SEED_DRIVERS,
  SEED_TRIPS,
  SEED_TRIP_SHARES,
  SEED_COMPLAINTS,
  SEED_FARE_MITRA_RECORDS,
  SEED_QUEUE_TOKENS,
  SEED_LOST_FOUND,
  SEED_NOTIFICATIONS,
  SEED_AUDIT_LOGS,
  SEED_VIOLATIONS,
  SEED_INSPECTIONS,
  type DemoAccount,
} from '../data/seedData';
import { EMERGENCY_CONTACTS } from '../data/locations';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import {
  ensureProfileForAuthenticatedUser,
  hydratePs6Collections,
  persistAuditLogRow,
  persistComplaintRow,
  persistInspectionRow,
  persistLostFoundRow,
  persistQueueTokenRow,
  persistTariffRow,
  persistTripRow,
  persistViolationRow,
  signUpProfileInSupabase,
  updateComplaintStatusRow,
  updateVehicleQrRow,
  updateViolationStatusRow,
} from '../lib/supabaseDb';
import { generatePrepaidPin, generateQrToken, validatePrepaidPin } from '../lib/ps6Logic';
import { generateRefCode } from '../lib/exportUtils';
import { analyzeComplaintWithAI } from '../lib/aiComplaint';
import { compareFareDiscrepancy } from '../lib/fareEngine';
import {
  buildInterpolatedRoute,
  distanceKm as calcDistanceKm,
  evaluateDeviation,
  estimateEtaMinutes,
  polylineLengthKm,
} from '../lib/routeTracking';
import {
  findEligibleDrivers,
  canTransitionBooking,
  mapTripStatusToBookingState,
  mapBookingStateToLegacyStatus,
  checkPickupArrival,
  checkVehiclePlateMatch,
} from '../lib/bookingEngine';
import { broadcastTrackingEvent } from '../lib/liveTrackingChannel';
import { calculateGoogleRoute } from '../lib/googleMaps';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info' | 'warning';
  message: string;
}

interface PersistedState {
  accounts: DemoAccount[];
  drivers: Driver[];
  tariffs: FareTariff[];
  trips: Trip[];
  tripShares: TripShare[];
  complaints: Complaint[];
  fareMitraLocations: FareMitraLocation[];
  fareMitraRecords: FareMitraAssistanceRecord[];
  autoStands: AutoStand[];
  queueTokens: QueueToken[];
  lostFoundReports: LostFoundReport[];
  notifications: AppNotification[];
  auditLogs: AuditLog[];
  violations?: Violation[];
  inspections?: Inspection[];
  savedFareEstimates: FareEstimateResult[];
  liveTripStates?: Record<string, LiveTripState>;
  tripMessages?: TripMessage[];
}

const STORAGE_KEY = 'vahanasetu_state_v1';
const SESSION_KEY = 'vahanasetu_session_user_id';

function loadInitialState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as PersistedState;
      if (parsed && Array.isArray(parsed.drivers) && Array.isArray(parsed.tariffs)) {
        return {
          ...parsed,
          violations: Array.isArray(parsed.violations) ? parsed.violations : SEED_VIOLATIONS,
          inspections: Array.isArray(parsed.inspections) ? parsed.inspections : SEED_INSPECTIONS,
        };
      }
    }
  } catch {
    // ignore corrupted local storage
  }
  return {
    accounts: DEMO_ACCOUNTS,
    drivers: SEED_DRIVERS,
    tariffs: SEED_TARIFFS,
    trips: SEED_TRIPS,
    tripShares: SEED_TRIP_SHARES,
    complaints: SEED_COMPLAINTS,
    fareMitraLocations: SEED_FARE_MITRA_LOCATIONS,
    fareMitraRecords: SEED_FARE_MITRA_RECORDS,
    autoStands: SEED_AUTO_STANDS,
    queueTokens: SEED_QUEUE_TOKENS,
    lostFoundReports: SEED_LOST_FOUND,
    notifications: SEED_NOTIFICATIONS,
    auditLogs: SEED_AUDIT_LOGS,
    violations: SEED_VIOLATIONS,
    inspections: SEED_INSPECTIONS,
    savedFareEstimates: [],
  };
}

interface AppContextValue {
  // Mode & connectivity
  isLiveSupabase: boolean;
  isOffline: boolean;
  // Auth
  currentUser: Profile | null;
  authLoading: boolean;
  login: (
    identifier: string,
    password: string,
    expectedRole?: UserRole
  ) => Promise<{ ok: boolean; error?: string; role?: UserRole }>;
  loginAsDemo: (email: string) => Promise<{ ok: boolean; role?: UserRole }>;
  registerUser: (data: {
    fullName: string;
    email: string;
    phone: string;
    password: string;
    role: UserRole;
    city: string;
    preferredLanguage: Language;
  }) => Promise<{
    ok: boolean;
    error?: string;
    role?: UserRole;
    emailConfirmationRequired?: boolean;
    userId?: string;
  }>;
  logout: () => Promise<void>;
  updateProfile: (patch: Partial<Profile>) => void;
  resetDemoData: () => void;
  // State collections
  drivers: Driver[];
  tariffs: FareTariff[];
  activeTariff: FareTariff;
  trips: Trip[];
  tripShares: TripShare[];
  complaints: Complaint[];
  fareMitraLocations: FareMitraLocation[];
  fareMitraRecords: FareMitraAssistanceRecord[];
  autoStands: AutoStand[];
  queueTokens: QueueToken[];
  lostFoundReports: LostFoundReport[];
  notifications: AppNotification[];
  auditLogs: AuditLog[];
  violations: Violation[];
  inspections: Inspection[];
  savedFareEstimates: FareEstimateResult[];
  liveTripStates: Record<string, LiveTripState>;
  tripMessages: TripMessage[];
  toasts: ToastMessage[];
  dismissToast: (id: string) => void;
  pushToast: (type: ToastMessage['type'], message: string) => void;
  // Actions
  saveFareEstimateOffline: (estimate: FareEstimateResult) => void;
  createTrip: (data: Omit<Trip, 'id' | 'referenceCode' | 'createdAt' | 'fareDiscrepancyFlagged'>) => Trip;
  updateTripStatus: (tripId: string, status: Trip['status'], patch?: Partial<Trip>) => void;
  createTripShare: (tripId: string, recipientName: string, recipientPhone: string, channel: TripShare['channel']) => TripShare;
  revokeTripShare: (shareId: string) => void;
  createBookingWithMatching: (params: {
    pickupName: string;
    pickupLandmark?: string;
    pickupLat: number;
    pickupLng: number;
    destinationName: string;
    destinationLat: number;
    destinationLng: number;
    distanceKm: number;
    estimatedFare: number;
    isNightTrip: boolean;
    waitingMinutes?: number;
    requireLiveGps?: boolean;
  }) => Trip;
  reassignNextDriver: (tripId: string, excludedDriverId: string, reason: string) => void;
  transitionBookingState: (tripId: string, toState: BookingState, note: string) => boolean;
  confirmDriverArrived: (tripId: string, driverPos: LatLngPoint, accuracyM: number) => { ok: boolean; message: string };
  confirmPickupVehicle: (tripId: string, enteredPlate: string) => { ok: boolean; message: string };
  cancelBooking: (tripId: string, byRole: 'passenger' | 'driver' | 'system' | 'admin', reason: string, targetState?: BookingState) => void;
  submitTripFeedback: (tripId: string, rating: number, feedback: string) => void;
  sendTripMessage: (tripId: string, body: string) => TripMessage | null;
  mergeRemoteTripMessage: (message: TripMessage) => void;
  mergeRemoteComplaint: (complaint: Complaint) => void;
  mergeRemoteComplaintStatus: (complaintId: string, status: ComplaintStatus) => void;
  submitComplaint: (data: {
    reporterRole: Complaint['reporterRole'];
    reporterName: string;
    reporterPhone?: string;
    tripId?: string;
    vehicleRegistration: string;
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
    locationSource?: Complaint['locationSource'];
    estimatedFare?: number;
    quotedFare?: number;
    finalFarePaid?: number;
    evidenceFileName?: string;
  }) => Promise<Complaint>;
  updateComplaintAdmin: (
    complaintId: string,
    patch: {
      status?: ComplaintStatus;
      priority?: PriorityLevel;
      category?: ComplaintCategory;
      assignedTo?: string;
      assignedDepartment?: string;
      humanOverrideNote?: string;
      resolutionNotes?: string;
      driverAppealStatus?: Complaint['driverAppealStatus'];
    }
  ) => void;
  submitDriverComplaintResponse: (complaintId: string, response: string, appeal: boolean) => void;
  submitFareMitraAssistance: (data: {
    locationId: string;
    passengerLabel: string;
    languageUsed: Language;
    pickupName: string;
    destinationName: string;
    distanceKm: number;
    estimatedFare: number;
    vehicleRegistration?: string;
    driverQuotedFare?: number;
    finalFarePaid?: number;
    incidentType: FareMitraAssistanceRecord['incidentType'];
    notes?: string;
    escalateToComplaint?: boolean;
  }) => Promise<FareMitraAssistanceRecord>;
  registerOrUpdateDriver: (data: {
    fullName: string;
    phone: string;
    licenseNumber: string;
    licenseExpiry: string;
    yearsExperience: number;
    languagesSpoken: string[];
    registrationNumber: string;
    makeModel: string;
    fuelType: Driver['vehicle']['fuelType'];
    manufactureYear: number;
    permitNumber: string;
    permitExpiry: string;
    insurancePolicyNumber: string;
    insuranceExpiry: string;
    fitnessExpiry: string;
    currentStandId?: string;
  }) => Driver;
  addDriverDocument: (driverId: string, doc: Omit<VehicleDocument, 'id' | 'createdAt' | 'driverId'>) => void;
  toggleDriverAvailability: (driverId: string, isAvailable: boolean) => void;
  updateDriverLiveLocation: (driverId: string, lat: number, lng: number, sharing: boolean) => void;
  acceptRideRequest: (tripId: string, driverId: string) => void;
  rejectRideRequest: (tripId: string) => void;
  startActiveTrip: (tripId: string, driverId: string) => Promise<void>;
  pushLiveDriverPoint: (
    tripId: string,
    point: LatLngPoint,
    accuracyM: number,
    source: 'live_gps' | 'demo_simulation',
    customPlannedRoute?: LatLngPoint[]
  ) => Promise<void>;
  completeActiveTrip: (tripId: string, finalFarePaid?: number) => void;
  mergeRemoteLiveTripState: (tripId: string, incoming: LiveTripState) => void;
  adminUpdateDriverStatus: (driverId: string, status: VerificationStatus, reason?: string) => void;
  adminReviewDocument: (driverId: string, docId: string, status: VehicleDocument['reviewStatus'], notes?: string) => void;
  saveTariff: (tariff: Omit<FareTariff, 'id' | 'createdAt'>, activateImmediately: boolean) => FareTariff;
  activateTariff: (tariffId: string) => void;
  addFareMitraLocation: (loc: Omit<FareMitraLocation, 'id'>) => FareMitraLocation;
  toggleFareMitraLocation: (id: string) => void;
  issueQueueToken: (data: {
    standId: string;
    queueType: QueueToken['queueType'];
    destinationName?: string;
    driverId?: string;
  }) => QueueToken;
  updateQueueTokenStatus: (tokenId: string, status: QueueToken['status']) => void;
  submitLostFound: (data: Omit<LostFoundReport, 'id' | 'referenceNumber' | 'createdAt' | 'status'>) => LostFoundReport;
  updateLostFoundStatus: (id: string, status: LostFoundReport['status']) => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  findVehicleByQrOrPlate: (query: string) => Driver | null;
  // PS 6 Modules: Prepaid Counter, QR Lifecycle, Violations & Inspections
  createPrepaidBooking: (params: {
    counterName: string;
    pickupName: string;
    pickupLat: number;
    pickupLng: number;
    destinationName: string;
    destinationLat: number;
    destinationLng: number;
    distanceKm: number;
    estimatedFare: number;
    isNightTrip: boolean;
  }) => Trip;
  verifyPrepaidPin: (tripId: string, enteredPin: string) => { ok: boolean; message: string };
  adminRevokeQr: (driverId: string, reason: string) => void;
  adminReissueQr: (driverId: string) => void;
  adminSetQrExpired: (driverId: string) => void;
  addViolation: (data: Omit<Violation, 'id' | 'referenceNumber' | 'createdAt' | 'updatedAt' | 'issuedAt' | 'issuedBy' | 'issuedByName'>) => Violation;
  updateViolationStatus: (id: string, status: ViolationStatus, resolutionNote?: string) => void;
  addInspection: (data: Omit<Inspection, 'id' | 'referenceNumber' | 'createdAt' | 'inspectorId' | 'inspectorName'>) => Inspection;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<PersistedState>(() => loadInitialState());
  const [currentUserId, setCurrentUserId] = useState<string | null>(() =>
    localStorage.getItem(SESSION_KEY)
  );
  const [authLoading, setAuthLoading] = useState(false);
  const [isOffline, setIsOffline] = useState(!navigator.onLine);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const pushToast = useCallback((type: ToastMessage['type'], message: string) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, type, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      localStorage.setItem('vs_offline_emergency_contacts', JSON.stringify(EMERGENCY_CONTACTS));
      localStorage.setItem('vs_offline_mitra_locations', JSON.stringify(state.fareMitraLocations));
    } catch {
      // ignore quota errors
    }
  }, [state]);

  useEffect(() => {
    const onOnline = () => {
      setIsOffline(false);
      pushToast('success', 'Connection restored.');
    };
    const onOffline = () => {
      setIsOffline(true);
      pushToast('warning', 'You are offline. Saved fare info & emergency contacts remain accessible.');
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [pushToast]);

  // Hydrate live PS 6 tables when Supabase credentials are configured
  useEffect(() => {
    if (!isSupabaseConfigured) return;
    hydratePs6Collections().then((snap) => {
      if (snap.error) {
        pushToast('warning', `Supabase sync warning: ${snap.error}`);
        return;
      }
      if (snap.violations || snap.inspections || snap.auditLogs) {
        setState((prev) => ({
          ...prev,
          violations: snap.violations || prev.violations,
          inspections: snap.inspections || prev.inspections,
          auditLogs: snap.auditLogs || prev.auditLogs,
        }));
      }
    });
  }, [pushToast]);

  // Restore real Supabase Auth JWT session across reloads (prevents silent logout on refresh)
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return;
    let mounted = true;
    const syncSessionUser = async (user: { id: string; email?: string; user_metadata?: Record<string, unknown> } | null) => {
      if (!mounted || !user) return;
      const ensured = await ensureProfileForAuthenticatedUser(user);
      if (!mounted || !ensured.ok || !ensured.profile) return;
      const p = ensured.profile;
      const role = p.role as UserRole;
      const mapped: DemoAccount = {
        id: String(p.id),
        email: String(p.email || user.email || ''),
        password: '',
        fullName: String(p.full_name || 'User'),
        phone: String(p.phone || ''),
        role,
        preferredLanguage: (p.preferred_language === 'kn' ? 'kn' : 'en') as Language,
        city: String(p.city || 'Shivamogga'),
        isActive: Boolean(p.is_active ?? true),
        createdAt: String(p.created_at || new Date().toISOString()),
        label: 'Supabase Authenticated',
      };
      setState((prev) => ({
        ...prev,
        accounts: [mapped, ...prev.accounts.filter((a) => a.id !== mapped.id)],
      }));
      setCurrentUserId(mapped.id);
    };

    supabase.auth.getSession().then(({ data }) => {
      if (data.session?.user) syncSessionUser(data.session.user);
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        syncSessionUser(session.user);
      }
    });

    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  const currentAccount = currentUserId
    ? state.accounts.find((a) => a.id === currentUserId) || null
    : null;

  const currentUser: Profile | null = currentAccount
    ? {
        id: currentAccount.id,
        email: currentAccount.email,
        fullName: currentAccount.fullName,
        phone: currentAccount.phone,
        role: currentAccount.role,
        preferredLanguage: currentAccount.preferredLanguage,
        city: currentAccount.city,
        emergencyContactName: currentAccount.emergencyContactName,
        emergencyContactPhone: currentAccount.emergencyContactPhone,
        isActive: currentAccount.isActive,
        createdAt: currentAccount.createdAt,
      }
    : null;

  const activeTariff =
    state.tariffs.find((t) => t.status === 'active') || state.tariffs[0] || SEED_TARIFFS[0];

  const addAuditLog = useCallback(
    (
      prev: PersistedState,
      action: string,
      entityType: string,
      entityId: string,
      details: string
    ): AuditLog[] => {
      const entry: AuditLog = {
        id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        actorId: currentUser?.id,
        actorName: currentUser?.fullName || 'System',
        actorRole: currentUser?.role || 'system',
        action,
        entityType,
        entityId,
        details,
        createdAt: new Date().toISOString(),
      };
      return [entry, ...prev.auditLogs];
    },
    [currentUser]
  );

  const pushNotificationForRole = (
    prev: PersistedState,
    role: UserRole,
    title: string,
    message: string,
    category: AppNotification['category'],
    linkPath?: string
  ): AppNotification[] => {
    const targets = prev.accounts.filter((a) => a.role === role);
    const created = targets.map((t) => ({
      id: `nt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      userId: t.id,
      title,
      message,
      category,
      linkPath,
      isRead: false,
      createdAt: new Date().toISOString(),
    }));
    return [...created, ...prev.notifications];
  };

  const login = async (identifier: string, password: string, expectedRole?: UserRole) => {
    setAuthLoading(true);
    try {
      const normalized = identifier.trim().toLowerCase();
      const digitsOnly = identifier.replace(/\D/g, '');

      // Live Supabase authentication (existing single auth system)
      if (isSupabaseConfigured && supabase && normalized.includes('@')) {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: normalized,
          password,
        });
        if (error) {
          if (/email not confirmed/i.test(error.message)) {
            return {
              ok: false,
              error: 'Please verify your email address using the confirmation link sent to your inbox before signing in.',
            };
          }
          // Fall through to demo accounts only if explicitly enabled and non-email match fails
          if (!state.accounts.some((a) => a.email.toLowerCase() === normalized)) {
            return { ok: false, error: error.message };
          }
        } else if (data.user) {
          const ensured = await ensureProfileForAuthenticatedUser(data.user);
          if (!ensured.ok || !ensured.profile) {
            return { ok: false, error: ensured.error || 'Could not load user profile.' };
          }
          const profile = ensured.profile;
          const actualRole = profile.role as UserRole;
          if (expectedRole && actualRole !== expectedRole) {
            await supabase.auth.signOut().catch(() => {});
            return {
              ok: false,
              error: `Unauthorized: this account is registered as "${actualRole.replace('_', ' ')}", not "${expectedRole.replace('_', ' ')}". Please use the matching portal login.`,
            };
          }
          const mappedProfile: DemoAccount = {
            id: String(profile.id),
            email: String(profile.email || normalized),
            password: '',
            fullName: String(profile.full_name || 'Passenger'),
            phone: String(profile.phone || ''),
            role: actualRole,
            preferredLanguage: (profile.preferred_language === 'kn' ? 'kn' : 'en') as Language,
            city: String(profile.city || 'Shivamogga'),
            isActive: Boolean(profile.is_active ?? true),
            createdAt: String(profile.created_at || new Date().toISOString()),
            label: 'Supabase Authenticated',
          };
          setState((prev) => ({
            ...prev,
            accounts: [
              mappedProfile,
              ...prev.accounts.filter((a) => a.id !== mappedProfile.id && a.email.toLowerCase() !== normalized),
            ],
          }));
          setCurrentUserId(mappedProfile.id);
          pushToast('success', `Welcome back, ${mappedProfile.fullName}`);
          return { ok: true, role: actualRole };
        }
      }

      // Demo Mode account match by email OR phone number
      const found = state.accounts.find((a) => {
        const emailMatch = a.email.toLowerCase() === normalized;
        const phoneMatch =
          digitsOnly.length >= 8 && a.phone.replace(/\D/g, '').endsWith(digitsOnly.slice(-10));
        return (emailMatch || phoneMatch) && a.password === password;
      });
      if (!found) {
        return {
          ok: false,
          error: 'Invalid credentials. Please check your email/phone and password.',
        };
      }
      if (expectedRole && found.role !== expectedRole) {
        return {
          ok: false,
          error: `Unauthorized: this account is not registered for the ${expectedRole.replace('_', ' ')} portal.`,
        };
      }
      setCurrentUserId(found.id);
      localStorage.setItem(SESSION_KEY, found.id);
      pushToast('success', `Welcome back, ${found.fullName}`);
      return { ok: true, role: found.role };
    } finally {
      setAuthLoading(false);
    }
  };

  const loginAsDemo = async (email: string) => {
    const found = state.accounts.find((a) => a.email.toLowerCase() === email.toLowerCase());
    if (!found) return { ok: false };
    setCurrentUserId(found.id);
    localStorage.setItem(SESSION_KEY, found.id);
    pushToast('info', `Signed in to demo account: ${found.fullName}`);
    return { ok: true, role: found.role };
  };

  const registerUser: AppContextValue['registerUser'] = async (data) => {
    setAuthLoading(true);
    try {
      const normalized = data.email.trim().toLowerCase();
      // Restrict self-registration to non-admin roles in public flow (admins provisioned securely)
      const assignedRole: UserRole = data.role === 'admin' ? 'passenger' : data.role;

      if (isSupabaseConfigured && supabase) {
        const remote = await signUpProfileInSupabase({
          email: normalized,
          password: data.password,
          fullName: data.fullName.trim(),
          phone: data.phone.trim(),
          role: assignedRole as Exclude<UserRole, 'admin'>,
          city: data.city.trim() || 'Shivamogga',
          preferredLanguage: data.preferredLanguage,
        });
        if (!remote.ok) {
          return { ok: false, error: remote.error || 'Supabase registration failed.' };
        }
        if (remote.emailConfirmationRequired) {
          pushToast('info', 'Confirmation email sent. Please verify your email before signing in.');
          return {
            ok: true,
            role: assignedRole,
            userId: remote.userId,
            emailConfirmationRequired: true,
          };
        }
        const liveProfile: DemoAccount = {
          id: remote.userId!,
          email: normalized,
          password: '',
          fullName: data.fullName.trim(),
          phone: data.phone.trim(),
          role: assignedRole,
          preferredLanguage: data.preferredLanguage,
          city: data.city.trim() || 'Shivamogga',
          isActive: true,
          createdAt: new Date().toISOString(),
          label: 'Supabase Authenticated',
        };
        setState((prev) => ({
          ...prev,
          accounts: [liveProfile, ...prev.accounts.filter((a) => a.id !== liveProfile.id)],
        }));
        setCurrentUserId(liveProfile.id);
        pushToast('success', 'Account created in Supabase Authentication.');
        return { ok: true, role: assignedRole, userId: remote.userId };
      }

      if (state.accounts.some((a) => a.email.toLowerCase() === normalized)) {
        return { ok: false, error: 'An account with this email already exists.' };
      }

      const newAcc: DemoAccount = {
        id: `usr-${Date.now()}`,
        email: normalized,
        password: data.password,
        fullName: data.fullName.trim(),
        phone: data.phone.trim(),
        role: assignedRole,
        preferredLanguage: data.preferredLanguage,
        city: data.city.trim() || 'Shivamogga',
        isActive: true,
        createdAt: new Date().toISOString(),
        label: assignedRole === 'driver' ? 'Registered Driver' : 'Registered User',
      };
      setState((prev) => ({
        ...prev,
        accounts: [...prev.accounts, newAcc],
        notifications: [
          {
            id: `nt-${Date.now()}`,
            userId: newAcc.id,
            title: 'Welcome to VahanaSetu',
            message:
              assignedRole === 'driver'
                ? 'Please complete your driver & vehicle registration and upload documents for verification.'
                : 'Your account is ready. Explore transparent fare estimates and safety tools.',
            category: 'success',
            linkPath: assignedRole === 'driver' ? '/driver/registration' : '/passenger/fare-estimator',
            isRead: false,
            createdAt: new Date().toISOString(),
          },
          ...prev.notifications,
        ],
      }));
      setCurrentUserId(newAcc.id);
      localStorage.setItem(SESSION_KEY, newAcc.id);
      pushToast('success', 'Account created successfully.');
      return { ok: true, role: assignedRole };
    } finally {
      setAuthLoading(false);
    }
  };

  const logout = async () => {
    if (isSupabaseConfigured && supabase) {
      await supabase.auth.signOut().catch(() => {});
    }
    setCurrentUserId(null);
    localStorage.removeItem(SESSION_KEY);
    pushToast('info', 'Signed out successfully.');
  };

  const updateProfile = (patch: Partial<Profile>) => {
    if (!currentUserId) return;
    setState((prev) => ({
      ...prev,
      accounts: prev.accounts.map((a) =>
        a.id === currentUserId ? { ...a, ...patch, role: a.role } : a
      ),
    }));
    pushToast('success', 'Profile updated.');
  };

  const resetDemoData = () => {
    localStorage.removeItem(STORAGE_KEY);
    setState({
      accounts: DEMO_ACCOUNTS,
      drivers: SEED_DRIVERS,
      tariffs: SEED_TARIFFS,
      trips: SEED_TRIPS,
      tripShares: SEED_TRIP_SHARES,
      complaints: SEED_COMPLAINTS,
      fareMitraLocations: SEED_FARE_MITRA_LOCATIONS,
      fareMitraRecords: SEED_FARE_MITRA_RECORDS,
      autoStands: SEED_AUTO_STANDS,
      queueTokens: SEED_QUEUE_TOKENS,
      lostFoundReports: SEED_LOST_FOUND,
      notifications: SEED_NOTIFICATIONS,
      auditLogs: SEED_AUDIT_LOGS,
      violations: SEED_VIOLATIONS,
      inspections: SEED_INSPECTIONS,
      savedFareEstimates: [],
    });
    pushToast('info', 'Demo workspace data reset to initial sample records.');
  };

  const saveFareEstimateOffline = (estimate: FareEstimateResult) => {
    setState((prev) => {
      const next = [estimate, ...prev.savedFareEstimates].slice(0, 15);
      localStorage.setItem('vs_offline_saved_fares', JSON.stringify(next));
      return { ...prev, savedFareEstimates: next };
    });
    pushToast('success', 'Fare estimate saved for offline viewing.');
  };

  const createTrip: AppContextValue['createTrip'] = (data) => {
    const check = compareFareDiscrepancy(data.estimatedFare, data.finalFarePaid ?? data.quotedFare);
    const newTrip: Trip = {
      ...data,
      id: `trip-${Date.now()}`,
      referenceCode: generateRefCode('TRP'),
      fareDiscrepancyFlagged: check.flagged,
      createdAt: new Date().toISOString(),
    };
    setState((prev) => ({ ...prev, trips: [newTrip, ...prev.trips] }));
    persistTripRow(newTrip).then((res) => {
      if (!res.ok) pushToast('warning', `DB sync failed: ${res.error}`);
    });
    pushToast('success', `Trip recorded (${newTrip.referenceCode}).`);
    return newTrip;
  };

  const updateTripStatus = (tripId: string, status: Trip['status'], patch?: Partial<Trip>) => {
    setState((prev) => ({
      ...prev,
      trips: prev.trips.map((tr) => {
        if (tr.id !== tripId) return tr;
        const merged = {
          ...tr,
          ...patch,
          status,
          completedAt: status === 'completed' ? new Date().toISOString() : tr.completedAt,
        };
        const check = compareFareDiscrepancy(
          merged.estimatedFare,
          merged.finalFarePaid ?? merged.quotedFare
        );
        return { ...merged, fareDiscrepancyFlagged: check.flagged };
      }),
    }));
    pushToast('success', `Trip updated to ${status.replace('_', ' ')}.`);
  };

  const createTripShare: AppContextValue['createTripShare'] = (
    tripId,
    recipientName,
    recipientPhone,
    channel
  ) => {
    const share: TripShare = {
      id: `share-${Date.now()}`,
      tripId,
      sharedBy: currentUser?.id || 'guest',
      shareToken: `VS-SHARE-${Math.floor(10000 + Math.random() * 90000)}`,
      recipientName,
      recipientPhone,
      channel,
      expiresAt: new Date(Date.now() + 4 * 3600000).toISOString(),
      isActive: true,
      createdAt: new Date().toISOString(),
    };
    setState((prev) => ({ ...prev, tripShares: [share, ...prev.tripShares] }));
    pushToast('success', `Trip share link created for ${recipientName}.`);
    return share;
  };

  const revokeTripShare = (shareId: string) => {
    setState((prev) => ({
      ...prev,
      tripShares: prev.tripShares.map((s) =>
        s.id === shareId
          ? { ...s, isActive: false, revokedAt: new Date().toISOString() }
          : s
      ),
    }));
    pushToast('info', 'Family Live Watch link revoked.');
  };

  const appendHistory = (
    existing: BookingHistoryEntry[] | undefined,
    fromState: BookingState | undefined,
    toState: BookingState,
    actorRole: UserRole | 'system',
    note: string
  ): BookingHistoryEntry[] => [
    {
      id: `bh-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      fromState,
      toState,
      actorRole,
      note,
      timestamp: new Date().toISOString(),
    },
    ...(existing || []),
  ];

  const createBookingWithMatching: AppContextValue['createBookingWithMatching'] = (params) => {
    const matches = findEligibleDrivers({
      drivers: state.drivers,
      pickup: { lat: params.pickupLat, lng: params.pickupLng },
      requireLiveGps: Boolean(params.requireLiveGps),
    });

    const chosen = matches[0];
    const nowIso = new Date().toISOString();
    const initialState: BookingState = chosen ? 'driver_assigned' : 'no_drivers_available';
    const refCode = generateRefCode('TRP');

    const newTrip: Trip = {
      id: `trip-${Date.now()}`,
      referenceCode: refCode,
      passengerId: currentUser?.id,
      passengerName: currentUser?.fullName || 'Passenger',
      driverId: chosen?.driver.id,
      driverName: chosen?.driver.fullName,
      vehicleRegistration: chosen?.driver.vehicle.registrationNumber,
      tariffVersionCode: activeTariff.versionCode,
      pickupName: params.pickupName,
      pickupLandmark: params.pickupLandmark,
      pickupLat: params.pickupLat,
      pickupLng: params.pickupLng,
      destinationName: params.destinationName,
      destinationLat: params.destinationLat,
      destinationLng: params.destinationLng,
      distanceKm: params.distanceKm,
      waitingMinutes: params.waitingMinutes ?? 0,
      isNightTrip: params.isNightTrip,
      estimatedFare: params.estimatedFare,
      fareDiscrepancyFlagged: false,
      status: chosen ? 'requested' : 'cancelled',
      bookingState: initialState,
      driverAssignedAt: chosen ? nowIso : undefined,
      rejectedDriverIds: [],
      vehicleConfirmedByPassenger: false,
      receiptNumber: `RCP-${refCode.replace(/^TRP-/, '')}`,
      createdAt: nowIso,
      bookingHistory: chosen
        ? [
            {
              id: `bh-a-${Date.now()}`,
              fromState: 'searching',
              toState: 'driver_assigned',
              actorRole: 'system',
              note: `Matched nearest verified auto ${chosen.driver.vehicle.registrationNumber} (${chosen.distanceToPickupKm} km away). Awaiting driver acceptance.`,
              timestamp: nowIso,
            },
            {
              id: `bh-s-${Date.now()}`,
              toState: 'searching',
              actorRole: currentUser?.role || 'passenger',
              note: `Booking requested from ${params.pickupName} to ${params.destinationName}.`,
              timestamp: nowIso,
            },
          ]
        : [
            {
              id: `bh-n-${Date.now()}`,
              fromState: 'searching',
              toState: 'no_drivers_available',
              actorRole: 'system',
              note: 'No verified participating autos are currently available nearby.',
              timestamp: nowIso,
            },
          ],
    };

    setState((prev) => ({
      ...prev,
      trips: [newTrip, ...prev.trips],
      notifications: chosen
        ? [
            {
              id: `nt-${Date.now()}`,
              userId: chosen.driver.profileId,
              title: `New Ride Request (${newTrip.referenceCode})`,
              message: `${params.pickupName} → ${params.destinationName} • Est. ₹${params.estimatedFare}`,
              category: 'alert',
              linkPath: '/driver',
              isRead: false,
              createdAt: nowIso,
            },
            ...prev.notifications,
          ]
        : prev.notifications,
    }));

    if (chosen) {
      pushToast('info', `Searching complete — request sent to ${chosen.driver.vehicle.registrationNumber}.`);
    } else {
      pushToast('warning', 'No verified participating autos are currently available nearby.');
    }
    return newTrip;
  };

  const reassignNextDriver = (tripId: string, excludedDriverId: string, reason: string) => {
    const trip = state.trips.find((t) => t.id === tripId);
    if (!trip) return;
    const excluded = [...(trip.rejectedDriverIds || []), excludedDriverId];
    const matches = findEligibleDrivers({
      drivers: state.drivers,
      pickup: { lat: trip.pickupLat, lng: trip.pickupLng },
      excludedDriverIds: excluded,
    });
    const next = matches[0];
    const nowIso = new Date().toISOString();

    setState((prev) => ({
      ...prev,
      trips: prev.trips.map((tr) => {
        if (tr.id !== tripId) return tr;
        if (next) {
          return {
            ...tr,
            driverId: next.driver.id,
            driverName: next.driver.fullName,
            vehicleRegistration: next.driver.vehicle.registrationNumber,
            bookingState: 'driver_assigned',
            status: 'requested',
            driverAssignedAt: nowIso,
            rejectedDriverIds: excluded,
            bookingHistory: appendHistory(
              tr.bookingHistory,
              mapTripStatusToBookingState(tr),
              'driver_assigned',
              'system',
              `Previous driver unavailable (${reason}). Re-matched ${next.driver.vehicle.registrationNumber}.`
            ),
          };
        }
        return {
          ...tr,
          driverId: undefined,
          driverName: undefined,
          vehicleRegistration: undefined,
          bookingState: 'no_drivers_available',
          status: 'cancelled',
          rejectedDriverIds: excluded,
          cancellationReason: reason,
          bookingHistory: appendHistory(
            tr.bookingHistory,
            mapTripStatusToBookingState(tr),
            'no_drivers_available',
            'system',
            `Previous driver unavailable (${reason}). No other verified autos nearby.`
          ),
        };
      }),
    }));
    pushToast(
      next ? 'info' : 'warning',
      next ? `Re-assigned request to ${next.driver.vehicle.registrationNumber}.` : 'No other verified autos available nearby.'
    );
  };

  const transitionBookingState = (tripId: string, toState: BookingState, note: string): boolean => {
    const trip = state.trips.find((t) => t.id === tripId);
    if (!trip) return false;
    const current = mapTripStatusToBookingState(trip);
    if (!canTransitionBooking(current, toState)) {
      pushToast('warning', `Cannot move booking from ${current.replace(/_/g, ' ')} to ${toState.replace(/_/g, ' ')}.`);
      return false;
    }
    const nowIso = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      trips: prev.trips.map((tr) =>
        tr.id === tripId
          ? {
              ...tr,
              bookingState: toState,
              status: mapBookingStateToLegacyStatus(toState),
              driverAcceptedAt: toState === 'driver_accepted' ? nowIso : tr.driverAcceptedAt,
              driverArrivedAt: toState === 'driver_arrived' ? nowIso : tr.driverArrivedAt,
              bookingHistory: appendHistory(
                tr.bookingHistory,
                current,
                toState,
                currentUser?.role || 'system',
                note
              ),
            }
          : tr
      ),
    }));
    return true;
  };

  const confirmDriverArrived = (
    tripId: string,
    driverPos: LatLngPoint,
    accuracyM: number
  ): { ok: boolean; message: string } => {
    const trip = state.trips.find((t) => t.id === tripId);
    if (!trip) return { ok: false, message: 'Trip not found.' };
    const check = checkPickupArrival({
      driverPos,
      pickupPos: { lat: trip.pickupLat, lng: trip.pickupLng },
      accuracyMeters: accuracyM,
    });
    if (!check.arrived) {
      pushToast('warning', check.message);
      return { ok: false, message: check.message };
    }
    transitionBookingState(tripId, 'driver_arrived', check.message);
    pushToast('success', 'Driver arrival confirmed at pickup geofence!');
    return { ok: true, message: check.message };
  };

  const confirmPickupVehicle = (
    tripId: string,
    enteredPlate: string
  ): { ok: boolean; message: string } => {
    const trip = state.trips.find((t) => t.id === tripId);
    if (!trip) return { ok: false, message: 'Trip not found.' };
    const matched = checkVehiclePlateMatch(trip.vehicleRegistration, enteredPlate);
    if (!matched) {
      const msg = `Plate mismatch warning! Booked auto is ${trip.vehicleRegistration}, but entered plate was ${enteredPlate.toUpperCase()}. Do NOT board if details do not match.`;
      pushToast('error', msg);
      return { ok: false, message: msg };
    }
    setState((prev) => ({
      ...prev,
      trips: prev.trips.map((tr) =>
        tr.id === tripId
          ? {
              ...tr,
              vehicleConfirmedByPassenger: true,
              bookingHistory: appendHistory(
                tr.bookingHistory,
                mapTripStatusToBookingState(tr),
                mapTripStatusToBookingState(tr),
                'passenger',
                `Passenger confirmed vehicle registration ${enteredPlate.toUpperCase()}.`
              ),
            }
          : tr
      ),
    }));
    pushToast('success', 'Vehicle identity confirmed!');
    return { ok: true, message: `Vehicle ${trip.vehicleRegistration} matches your booking.` };
  };

  const cancelBooking = (
    tripId: string,
    byRole: 'passenger' | 'driver' | 'system' | 'admin',
    reason: string,
    targetState?: BookingState
  ) => {
    const trip = state.trips.find((t) => t.id === tripId);
    if (!trip) return;
    const finalState: BookingState =
      targetState ||
      (byRole === 'driver' ? 'driver_cancelled' : byRole === 'system' ? 'timed_out' : 'passenger_cancelled');
    const nowIso = new Date().toISOString();

    setState((prev) => ({
      ...prev,
      drivers: prev.drivers.map((d) =>
        d.id === trip.driverId ? { ...d, vehicle: { ...d.vehicle, isLocationSharing: false } } : d
      ),
      trips: prev.trips.map((tr) =>
        tr.id === tripId
          ? {
              ...tr,
              status: 'cancelled',
              bookingState: finalState,
              cancelledBy: byRole,
              cancellationReason: reason,
              completedAt: nowIso,
              bookingHistory: appendHistory(
                tr.bookingHistory,
                mapTripStatusToBookingState(tr),
                finalState,
                byRole,
                reason
              ),
            }
          : tr
      ),
      liveTripStates: prev.liveTripStates?.[tripId]
        ? {
            ...prev.liveTripStates,
            [tripId]: { ...prev.liveTripStates[tripId], isSharingActive: false },
          }
        : prev.liveTripStates,
    }));
    broadcastTrackingEvent({ type: 'TRIP_COMPLETED', tripId, endedAt: nowIso });
    pushToast('info', `Booking updated: ${finalState.replace(/_/g, ' ')}. Live GPS sharing stopped.`);
  };

  const submitTripFeedback = (tripId: string, rating: number, feedback: string) => {
    setState((prev) => ({
      ...prev,
      trips: prev.trips.map((tr) =>
        tr.id === tripId ? { ...tr, passengerRating: rating, passengerFeedback: feedback.trim() } : tr
      ),
    }));
    pushToast('success', 'Thank you! Your trip feedback has been saved.');
  };

  const mergeRemoteTripMessage = useCallback((message: TripMessage) => {
    setState((prev) => {
      const existing = prev.tripMessages || [];
      if (existing.some((m) => m.id === message.id)) return prev;
      return {
        ...prev,
        tripMessages: [...existing, { ...message, deliveryStatus: 'delivered' }],
      };
    });
  }, []);

  const sendTripMessage = (tripId: string, body: string): TripMessage | null => {
    const trimmed = body.trim();
    if (!trimmed || !currentUser) return null;
    const trip = state.trips.find((t) => t.id === tripId);
    if (!trip) return null;

    // Enforce authorization: only assigned passenger or assigned driver may send messages
    const isPass = trip.passengerId === currentUser.id;
    const selfDrv = state.drivers.find((d) => d.profileId === currentUser.id);
    const isDrv = Boolean(selfDrv && trip.driverId === selfDrv.id);
    if (!isPass && !isDrv) {
      pushToast('error', 'Only the assigned passenger and driver can message on this booking.');
      return null;
    }

    const msg: TripMessage = {
      id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      tripId,
      senderId: currentUser.id,
      senderRole: isDrv ? 'driver' : 'passenger',
      senderName: currentUser.fullName,
      body: trimmed.slice(0, 500),
      deliveryStatus: 'sent',
      createdAt: new Date().toISOString(),
    };

    const recipientProfileId = isDrv
      ? trip.passengerId
      : state.drivers.find((d) => d.id === trip.driverId)?.profileId;

    setState((prev) => ({
      ...prev,
      tripMessages: [...(prev.tripMessages || []), msg],
      notifications: recipientProfileId
        ? [
            {
              id: `nt-${Date.now()}`,
              userId: recipientProfileId,
              title: `New Message from ${currentUser.fullName}`,
              message: trimmed.slice(0, 100),
              category: 'info',
              linkPath: isDrv ? `/passenger/tracking/${tripId}` : `/driver/active-trip/${tripId}`,
              isRead: false,
              createdAt: msg.createdAt,
            },
            ...prev.notifications,
          ]
        : prev.notifications,
    }));

    // Persist to Supabase trip_messages when live DB is configured
    if (isSupabaseConfigured && supabase) {
      supabase
        .from('trip_messages')
        .insert({
          trip_id: tripId,
          sender_id: currentUser.id,
          sender_role: msg.senderRole,
          sender_name: msg.senderName,
          body: msg.body,
          delivery_status: 'sent',
        })
        .then(() => {});
    }

    broadcastTrackingEvent({ type: 'CHAT_MESSAGE', tripId, message: msg });
    return msg;
  };

  const findVehicleByQrOrPlate = useCallback(
    (query: string): Driver | null => {
      const normalized = query.replace(/[^A-Z0-9]/gi, '').toUpperCase();
      if (!normalized) return null;
      return (
        state.drivers.find(
          (d) =>
            d.vehicle.registrationNumber.replace(/[^A-Z0-9]/gi, '').toUpperCase() === normalized ||
            d.vehicle.qrCodeToken.replace(/[^A-Z0-9]/gi, '').toUpperCase() === normalized
        ) || null
      );
    },
    [state.drivers]
  );

  const submitComplaint: AppContextValue['submitComplaint'] = async (data) => {
    const matchedDriver = findVehicleByQrOrPlate(data.vehicleRegistration);
    const fareDiffPct =
      data.estimatedFare && (data.quotedFare || data.finalFarePaid)
        ? (((data.finalFarePaid || data.quotedFare || 0) - data.estimatedFare) /
            data.estimatedFare) *
          100
        : undefined;

    const analysis = await analyzeComplaintWithAI({
      description: data.description,
      fareDiffPercent: fareDiffPct,
      explicitCategory: data.category,
    });

    const newComplaint: Complaint = {
      id: `cmp-${Date.now()}`,
      referenceNumber: generateRefCode('CMP'),
      reporterId: currentUser?.id,
      reporterRole: data.reporterRole,
      reporterName: data.reporterName,
      reporterPhone: data.reporterPhone,
      tripId: data.tripId,
      driverId: matchedDriver?.id,
      vehicleRegistration: data.vehicleRegistration.trim().toUpperCase(),
      isVehicleRegistered: Boolean(matchedDriver),
      category: data.category,
      description: data.description.trim(),
      pickupLocation: data.pickupLocation,
      destinationLocation: data.destinationLocation,
      incidentLat: data.latitude ?? data.incidentLat,
      incidentLng: data.longitude ?? data.incidentLng,
      latitude: data.latitude ?? data.incidentLat,
      longitude: data.longitude ?? data.incidentLng,
      address: data.address,
      landmark: data.landmark,
      ward: data.ward,
      locationAccuracy: data.locationAccuracy,
      locationSource: data.locationSource ?? (data.latitude !== undefined ? 'gps' : 'unavailable'),
      estimatedFare: data.estimatedFare,
      quotedFare: data.quotedFare,
      finalFarePaid: data.finalFarePaid,
      status: 'submitted',
      priority: analysis.aiSuggestedPriority,
      analysis,
      driverAppealStatus: 'none',
      evidenceFiles: data.evidenceFileName
        ? [
            {
              id: `ev-${Date.now()}`,
              fileName: data.evidenceFileName,
              storageMode: isSupabaseConfigured ? 'supabase_storage' : 'local_metadata',
              uploadedAt: new Date().toISOString(),
            },
          ]
        : [],
      incidentAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    setState((prev) => ({
      ...prev,
      complaints: [newComplaint, ...prev.complaints],
      notifications: pushNotificationForRole(
        prev,
        'admin',
        `New ${newComplaint.category.replace('_', ' ')} complaint (${newComplaint.referenceNumber})`,
        `Vehicle ${newComplaint.vehicleRegistration} — AI suggests ${analysis.aiSuggestedDepartment}. Human review required.`,
        analysis.aiSuggestedPriority === 'urgent' ? 'alert' : 'warning',
        '/admin/hotspots'
      ),
    }));
    persistComplaintRow(newComplaint).then((res) => {
      if (!res.ok) pushToast('warning', `Complaint DB sync warning: ${res.error}`);
    });
    broadcastTrackingEvent({ type: 'COMPLAINT_CREATED', complaint: newComplaint });
    pushToast('success', `Complaint registered: ${newComplaint.referenceNumber}`);
    return newComplaint;
  };

  const updateComplaintAdmin: AppContextValue['updateComplaintAdmin'] = (complaintId, patch) => {
    setState((prev) => {
      const target = prev.complaints.find((c) => c.id === complaintId);
      const updated = prev.complaints.map((c) => {
        if (c.id !== complaintId) return c;
        return {
          ...c,
          ...patch,
          humanReviewedBy: currentUser?.fullName || 'Admin',
          humanReviewedAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
      });
      return {
        ...prev,
        complaints: updated,
        auditLogs: addAuditLog(
          prev,
          'COMPLAINT_UPDATED',
          'complaint',
          target?.referenceNumber || complaintId,
          `Status: ${patch.status ?? target?.status}; Dept: ${patch.assignedDepartment ?? target?.assignedDepartment ?? 'Unassigned'}; Note: ${patch.humanOverrideNote || patch.resolutionNotes || '—'}`
        ),
      };
    });
    if (patch.status) {
      broadcastTrackingEvent({ type: 'COMPLAINT_UPDATED', complaintId, status: patch.status });
    }
    updateComplaintStatusRow(complaintId, {
      status: patch.status,
      assigned_department: patch.assignedDepartment,
      resolution_notes: patch.resolutionNotes,
      priority: patch.priority,
    }).then((res) => {
      if (!res.ok) pushToast('warning', `Complaint update DB warning: ${res.error}`);
    });
    pushToast('success', 'Complaint record updated & logged.');
  };

  const mergeRemoteComplaint = useCallback((complaint: Complaint) => {
    setState((prev) => {
      if (prev.complaints.some((c) => c.id === complaint.id)) return prev;
      return {
        ...prev,
        complaints: [complaint, ...prev.complaints],
      };
    });
  }, []);

  const mergeRemoteComplaintStatus = useCallback((complaintId: string, status: ComplaintStatus) => {
    setState((prev) => ({
      ...prev,
      complaints: prev.complaints.map((c) =>
        c.id === complaintId ? { ...c, status, updatedAt: new Date().toISOString() } : c
      ),
    }));
  }, []);

  const submitDriverComplaintResponse = (complaintId: string, response: string, appeal: boolean) => {
    setState((prev) => ({
      ...prev,
      complaints: prev.complaints.map((c) =>
        c.id === complaintId
          ? {
              ...c,
              driverResponse: response.trim(),
              driverAppealStatus: appeal ? 'appealed' : 'accepted',
              status: 'driver_responded',
              updatedAt: new Date().toISOString(),
            }
          : c
      ),
      notifications: pushNotificationForRole(
        prev,
        'admin',
        `Driver responded to complaint`,
        `Driver submitted ${appeal ? 'an appeal' : 'a response'} for review.`,
        'info',
        '/admin/complaints'
      ),
    }));
    pushToast('success', appeal ? 'Appeal submitted for authority review.' : 'Response submitted.');
  };

  const submitFareMitraAssistance: AppContextValue['submitFareMitraAssistance'] = async (data) => {
    const loc = state.fareMitraLocations.find((l) => l.id === data.locationId);
    const check = compareFareDiscrepancy(data.estimatedFare, data.driverQuotedFare ?? data.finalFarePaid);
    const isIncident =
      data.incidentType === 'overcharge_dispute' || data.incidentType === 'service_refusal';

    let escalatedComplaintId: string | undefined;
    if (data.escalateToComplaint && isIncident && data.vehicleRegistration) {
      const cmp = await submitComplaint({
        reporterRole: 'fare_mitra',
        reporterName: `${currentUser?.fullName || 'Fare Mitra Helper'} (${loc?.nameEn || 'Helpdesk'})`,
        reporterPhone: currentUser?.phone,
        vehicleRegistration: data.vehicleRegistration,
        category: data.incidentType === 'service_refusal' ? 'refusal_of_service' : 'overcharging',
        description:
          data.notes?.trim() ||
          `Assisted passenger (${data.passengerLabel}) reported ${data.incidentType.replace('_', ' ')} for ${data.pickupName} to ${data.destinationName}. Estimated fare ₹${data.estimatedFare}${data.driverQuotedFare ? `, driver quoted ₹${data.driverQuotedFare}` : ''}.`,
        pickupLocation: data.pickupName,
        destinationLocation: data.destinationName,
        incidentLat: loc?.lat ?? 13.9299,
        incidentLng: loc?.lng ?? 75.5681,
        estimatedFare: data.estimatedFare,
        quotedFare: data.driverQuotedFare,
        finalFarePaid: data.finalFarePaid,
      });
      escalatedComplaintId = cmp.id;
    }

    const record: FareMitraAssistanceRecord = {
      id: `fma-${Date.now()}`,
      referenceNumber: generateRefCode('FM'),
      helperId: currentUser?.id || 'walk-in-helper',
      helperName: currentUser?.fullName || 'Fare Mitra Desk',
      locationId: data.locationId,
      locationName: loc?.nameEn || 'Community Fare Mitra Desk',
      passengerLabel: data.passengerLabel.trim() || 'Walk-in Passenger',
      languageUsed: data.languageUsed,
      pickupName: data.pickupName,
      destinationName: data.destinationName,
      distanceKm: data.distanceKm,
      estimatedFare: data.estimatedFare,
      vehicleRegistration: data.vehicleRegistration?.trim().toUpperCase(),
      driverQuotedFare: data.driverQuotedFare,
      finalFarePaid: data.finalFarePaid,
      incidentType: data.incidentType,
      discrepancyFlagged: check.flagged,
      escalatedComplaintId,
      notes: data.notes,
      status: escalatedComplaintId
        ? 'escalated_to_authority'
        : check.flagged || isIncident
          ? 'flagged_for_review'
          : 'assisted',
      createdAt: new Date().toISOString(),
    };

    setState((prev) => ({
      ...prev,
      fareMitraRecords: [record, ...prev.fareMitraRecords],
    }));
    pushToast('success', `Assistance slip created: ${record.referenceNumber}`);
    return record;
  };

  const registerOrUpdateDriver: AppContextValue['registerOrUpdateDriver'] = (data) => {
    const existing = state.drivers.find((d) => d.profileId === currentUser?.id);
    if (existing) {
      const updatedDriver: Driver = {
        ...existing,
        fullName: data.fullName,
        phone: data.phone,
        licenseNumber: data.licenseNumber.toUpperCase(),
        licenseExpiry: data.licenseExpiry,
        yearsExperience: data.yearsExperience,
        languagesSpoken: data.languagesSpoken,
        currentStandId: data.currentStandId,
        vehicle: {
          ...existing.vehicle,
          registrationNumber: data.registrationNumber.toUpperCase(),
          makeModel: data.makeModel,
          fuelType: data.fuelType,
          manufactureYear: data.manufactureYear,
          permitNumber: data.permitNumber,
          permitExpiry: data.permitExpiry,
          insurancePolicyNumber: data.insurancePolicyNumber,
          insuranceExpiry: data.insuranceExpiry,
          fitnessExpiry: data.fitnessExpiry,
        },
      };
      setState((prev) => ({
        ...prev,
        drivers: prev.drivers.map((d) => (d.id === existing.id ? updatedDriver : d)),
      }));
      pushToast('success', 'Driver and vehicle details updated.');
      return updatedDriver;
    }

    const newDriverId = `drv-${Date.now()}`;
    const newVehId = `veh-${Date.now()}`;
    const plateShort = data.registrationNumber.replace(/[^A-Z0-9]/gi, '').slice(-4) || '0000';
    const newDriver: Driver = {
      id: newDriverId,
      profileId: currentUser?.id || `usr-${Date.now()}`,
      fullName: data.fullName,
      phone: data.phone,
      licenseNumber: data.licenseNumber.toUpperCase(),
      licenseExpiry: data.licenseExpiry,
      verificationStatus: 'pending',
      isAvailable: false,
      currentStandId: data.currentStandId || 'stand-1',
      yearsExperience: data.yearsExperience,
      languagesSpoken: data.languagesSpoken,
      ratingSummary: { avg: 0, count: 0 },
      vehicle: {
        id: newVehId,
        driverId: newDriverId,
        registrationNumber: data.registrationNumber.toUpperCase(),
        makeModel: data.makeModel,
        fuelType: data.fuelType,
        manufactureYear: data.manufactureYear,
        permitNumber: data.permitNumber,
        permitExpiry: data.permitExpiry,
        insurancePolicyNumber: data.insurancePolicyNumber,
        insuranceExpiry: data.insuranceExpiry,
        fitnessExpiry: data.fitnessExpiry,
        qrCodeToken: `VS-QR-SMG-${plateShort}-${Date.now().toString().slice(-3)}`,
        verificationStatus: 'pending',
        lastLat: 13.9299 + (Math.random() - 0.5) * 0.015,
        lastLng: 75.5681 + (Math.random() - 0.5) * 0.015,
      },
      documents: [],
    };
    setState((prev) => ({
      ...prev,
      drivers: [newDriver, ...prev.drivers],
      notifications: pushNotificationForRole(
        prev,
        'admin',
        `New Driver Application: ${newDriver.fullName}`,
        `Vehicle ${newDriver.vehicle.registrationNumber} awaiting manual verification.`,
        'info',
        '/admin/drivers'
      ),
    }));
    pushToast('success', 'Driver application submitted (Status: Pending Verification).');
    return newDriver;
  };

  const addDriverDocument: AppContextValue['addDriverDocument'] = (driverId, doc) => {
    const newDoc: VehicleDocument = {
      ...doc,
      id: `doc-${Date.now()}`,
      driverId,
      createdAt: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      drivers: prev.drivers.map((d) =>
        d.id === driverId ? { ...d, documents: [newDoc, ...d.documents] } : d
      ),
    }));
    pushToast(
      doc.ocrMismatchFlags.length > 0 ? 'warning' : 'success',
      doc.ocrMismatchFlags.length > 0
        ? 'Document uploaded with OCR mismatch warning for admin review.'
        : 'Document uploaded for authority review.'
    );
  };

  const toggleDriverAvailability = (driverId: string, isAvailable: boolean) => {
    setState((prev) => ({
      ...prev,
      drivers: prev.drivers.map((d) => (d.id === driverId ? { ...d, isAvailable } : d)),
    }));
    pushToast('info', isAvailable ? 'Status set to Available.' : 'Status set to Off Duty.');
  };

  const updateDriverLiveLocation = (driverId: string, lat: number, lng: number, sharing: boolean) => {
    setState((prev) => ({
      ...prev,
      drivers: prev.drivers.map((d) =>
        d.id === driverId
          ? {
              ...d,
              vehicle: {
                ...d.vehicle,
                lastLat: lat,
                lastLng: lng,
                isLocationSharing: sharing,
                lastLocationUpdatedAt: new Date().toISOString(),
                locationSource: sharing ? 'live_gps' : d.vehicle.locationSource || 'demo_seed',
              },
            }
          : d
      ),
    }));
  };

  const acceptRideRequest = (tripId: string, driverId: string) => {
    const driver = state.drivers.find((d) => d.id === driverId);
    if (!driver) return;
    const nowIso = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      trips: prev.trips.map((tr) =>
        tr.id === tripId
          ? {
              ...tr,
              driverId: driver.id,
              driverName: driver.fullName,
              vehicleRegistration: driver.vehicle.registrationNumber,
              status: 'accepted',
              bookingState: 'driver_accepted',
              driverAcceptedAt: nowIso,
              bookingHistory: appendHistory(
                tr.bookingHistory,
                mapTripStatusToBookingState(tr),
                'driver_accepted',
                'driver',
                `Driver ${driver.fullName} (${driver.vehicle.registrationNumber}) accepted the booking.`
              ),
            }
          : tr
      ),
    }));
    pushToast(
      'success',
      `Booking accepted (${driver.vehicle.registrationNumber}). Tap "Start Approaching" when heading to pickup.`
    );
  };

  const rejectRideRequest = (tripId: string) => {
    setState((prev) => ({
      ...prev,
      trips: prev.trips.map((tr) => (tr.id === tripId ? { ...tr, status: 'cancelled' } : tr)),
    }));
    pushToast('info', 'Ride request declined.');
  };

  const mergeRemoteLiveTripState = useCallback((tripId: string, incoming: LiveTripState) => {
    setState((prev) => ({
      ...prev,
      liveTripStates: {
        ...(prev.liveTripStates || {}),
        [tripId]: incoming,
      },
    }));
  }, []);

  const startActiveTrip = async (tripId: string, driverId: string) => {
    const trip = state.trips.find((t) => t.id === tripId);
    if (!trip) return;
    const pickupPt: LatLngPoint = { lat: trip.pickupLat, lng: trip.pickupLng };
    const destPt: LatLngPoint = { lat: trip.destinationLat, lng: trip.destinationLng };

    // Build planned route via Google Directions API when key is configured, else interpolated corridor
    let plannedRoute = buildInterpolatedRoute(pickupPt, destPt, 12);
    let totalKm = Math.max(trip.distanceKm, polylineLengthKm(plannedRoute));
    let etaMins = estimateEtaMinutes(totalKm);
    try {
      const { metrics } = await calculateGoogleRoute(pickupPt, destPt);
      totalKm = metrics.distanceKm;
      etaMins = metrics.durationMinutes;
    } catch {
      // keep fallback
    }

    const startedAt = new Date().toISOString();
    const initialLive: LiveTripState = {
      tripId,
      plannedRoute,
      activeRoute: plannedRoute,
      totalPlannedKm: Number(totalKm.toFixed(2)),
      distanceTravelledKm: 0,
      remainingKm: Number(totalKm.toFixed(2)),
      etaMinutes: etaMins,
      distanceOffRouteM: 0,
      consecutiveOffRouteCount: 0,
      deviationStatus: 'on_route',
      rerouteCount: 0,
      isSharingActive: true,
      events: [
        {
          id: `ev-${Date.now()}`,
          type: 'trip_started',
          message: 'Trip started. Driver live GPS sharing enabled.',
          timestamp: startedAt,
        },
      ],
    };

    setState((prev) => ({
      ...prev,
      trips: prev.trips.map((tr) =>
        tr.id === tripId
          ? {
              ...tr,
              driverId,
              status: 'in_progress',
              startedAt,
            }
          : tr
      ),
      liveTripStates: {
        ...(prev.liveTripStates || {}),
        [tripId]: initialLive,
      },
    }));

    broadcastTrackingEvent({ type: 'TRIP_STARTED', tripId, startedAt });
    broadcastTrackingEvent({ type: 'STATE_UPDATE', tripId, state: initialLive });
    pushToast('success', 'Trip started! Live GPS sharing is now active.');
  };

  const pushLiveDriverPoint = async (
    tripId: string,
    point: LatLngPoint,
    accuracyM: number,
    source: 'live_gps' | 'demo_simulation',
    customPlannedRoute?: LatLngPoint[]
  ) => {
    const trip = state.trips.find((t) => t.id === tripId);
    if (!trip) return;

    const prevLive = state.liveTripStates?.[tripId];
    const pickupPt: LatLngPoint = { lat: trip.pickupLat, lng: trip.pickupLng };
    const destPt: LatLngPoint = { lat: trip.destinationLat, lng: trip.destinationLng };
    const plannedRoute =
      customPlannedRoute ||
      prevLive?.plannedRoute ||
      buildInterpolatedRoute(pickupPt, destPt, 12);

    const check = evaluateDeviation({
      driverPos: point,
      accuracyMeters: accuracyM,
      plannedRoute,
      previousOffRouteCount: prevLive?.consecutiveOffRouteCount ?? 0,
      toleranceMeters: 120,
      severeMeters: 200,
    });

    const stepKm = prevLive?.driverLocation
      ? calcDistanceKm(prevLive.driverLocation, point)
      : 0;
    const distanceTravelledKm = Number(
      ((prevLive?.distanceTravelledKm ?? 0) + (stepKm > 0.01 && stepKm < 5 ? stepKm : 0)).toFixed(2)
    );

    let activeRoute = prevLive?.activeRoute || plannedRoute;
    let remainingKm = calcDistanceKm(point, destPt);
    let etaMinutes = estimateEtaMinutes(remainingKm);
    let rerouteCount = prevLive?.rerouteCount ?? 0;
    const nextEvents: RouteEvent[] = [...(prevLive?.events || [])];

    const nowIso = new Date().toISOString();

    if (check.shouldReroute) {
      rerouteCount += 1;
      activeRoute = buildInterpolatedRoute(point, destPt, 10);
      try {
        const { metrics } = await calculateGoogleRoute(point, destPt);
        remainingKm = metrics.distanceKm;
        etaMinutes = metrics.durationMinutes;
      } catch {
        remainingKm = polylineLengthKm(activeRoute);
        etaMinutes = estimateEtaMinutes(remainingKm);
      }
      nextEvents.unshift({
        id: `ev-rr-${Date.now()}`,
        type: 'rerouted',
        message: `Route recalculated from current location. Updated ETA: ${etaMinutes} min (${remainingKm} km remaining).`,
        distanceOffRouteM: check.distanceOffRouteM,
        timestamp: nowIso,
      });
    }

    const prevStatus = prevLive?.deviationStatus ?? 'on_route';
    if (check.status !== prevStatus && !check.skippedDueToWeakGps) {
      if (check.status === 'checking') {
        nextEvents.unshift({
          id: `ev-chk-${Date.now()}`,
          type: 'checking_route',
          message: `Driver moved ${check.distanceOffRouteM} m from planned route. Verifying next GPS updates.`,
          distanceOffRouteM: check.distanceOffRouteM,
          timestamp: nowIso,
        });
      } else if (check.status === 'deviated') {
        nextEvents.unshift({
          id: `ev-dev-${Date.now()}`,
          type: 'deviation_detected',
          message: `Route deviation detected (${check.distanceOffRouteM} m off planned corridor). Alternative route shown.`,
          distanceOffRouteM: check.distanceOffRouteM,
          timestamp: nowIso,
        });
        pushToast('warning', 'Route deviation detected. Alternative route calculated.');
      } else if (check.status === 'on_route') {
        nextEvents.unshift({
          id: `ev-ok-${Date.now()}`,
          type: 'back_on_route',
          message: 'Driver is back on the planned route.',
          distanceOffRouteM: check.distanceOffRouteM,
          timestamp: nowIso,
        });
      }
    }

    const updatedLive: LiveTripState = {
      tripId,
      driverLocation: point,
      driverAccuracyM: Math.round(accuracyM),
      lastDriverUpdateAt: nowIso,
      locationSource: source,
      passengerLocation: prevLive?.passengerLocation,
      plannedRoute,
      activeRoute,
      totalPlannedKm: prevLive?.totalPlannedKm ?? Math.max(trip.distanceKm, polylineLengthKm(plannedRoute)),
      distanceTravelledKm,
      remainingKm: Number(remainingKm.toFixed(2)),
      etaMinutes,
      distanceOffRouteM: check.distanceOffRouteM,
      consecutiveOffRouteCount: check.consecutiveOffRouteCount,
      deviationStatus: check.status,
      rerouteCount,
      isSharingActive: true,
      events: nextEvents.slice(0, 20),
    };

    setState((prev) => ({
      ...prev,
      drivers: prev.drivers.map((d) =>
        d.id === trip.driverId
          ? {
              ...d,
              vehicle: {
                ...d.vehicle,
                lastLat: point.lat,
                lastLng: point.lng,
                isLocationSharing: source === 'live_gps',
                lastLocationUpdatedAt: nowIso,
                locationSource: source === 'live_gps' ? 'live_gps' : 'demo_seed',
              },
            }
          : d
      ),
      liveTripStates: {
        ...(prev.liveTripStates || {}),
        [tripId]: updatedLive,
      },
    }));

    broadcastTrackingEvent({ type: 'STATE_UPDATE', tripId, state: updatedLive });
  };

  const completeActiveTrip = (tripId: string, finalFarePaid?: number) => {
    const endedAt = new Date().toISOString();
    const prevLive = state.liveTripStates?.[tripId];
    const trip = state.trips.find((t) => t.id === tripId);

    setState((prev) => {
      const nextLive = prevLive
        ? {
            ...prevLive,
            isSharingActive: false,
            remainingKm: 0,
            etaMinutes: 0,
            events: [
              {
                id: `ev-end-${Date.now()}`,
                type: 'trip_completed' as const,
                message: 'Trip completed. Live GPS sharing stopped.',
                timestamp: endedAt,
              },
              ...prevLive.events,
            ],
          }
        : undefined;

      return {
        ...prev,
        drivers: prev.drivers.map((d) =>
          d.id === trip?.driverId
            ? {
                ...d,
                vehicle: {
                  ...d.vehicle,
                  isLocationSharing: false,
                },
              }
            : d
        ),
        trips: prev.trips.map((tr) =>
          tr.id === tripId
            ? {
                ...tr,
                status: 'completed',
                completedAt: endedAt,
                finalFarePaid: finalFarePaid ?? tr.estimatedFare,
                endLat: prevLive?.driverLocation?.lat ?? tr.destinationLat,
                endLng: prevLive?.driverLocation?.lng ?? tr.destinationLng,
                distanceTravelledKm: prevLive?.distanceTravelledKm ?? tr.distanceKm,
                routeDeviationDetected:
                  Boolean(prevLive && (prevLive.rerouteCount > 0 || prevLive.deviationStatus === 'deviated')),
                rerouteCount: prevLive?.rerouteCount ?? 0,
              }
            : tr
        ),
        liveTripStates: nextLive
          ? { ...(prev.liveTripStates || {}), [tripId]: nextLive }
          : prev.liveTripStates,
      };
    });

    broadcastTrackingEvent({ type: 'TRIP_COMPLETED', tripId, endedAt });
    pushToast('success', 'Trip completed and live GPS sharing stopped.');
  };

  const adminUpdateDriverStatus = (driverId: string, status: VerificationStatus, reason?: string) => {
    if (currentUser?.role !== 'admin') {
      pushToast('error', 'Only authorized administrators can change verification status.');
      return;
    }
    setState((prev) => {
      const target = prev.drivers.find((d) => d.id === driverId);
      const nextDrivers = prev.drivers.map((d) => {
        if (d.id !== driverId) return d;
        return {
          ...d,
          verificationStatus: status,
          rejectionReason: status === 'rejected' || status === 'suspended' ? reason : undefined,
          verifiedAt: status === 'verified' ? new Date().toISOString() : d.verifiedAt,
          verifiedBy: status === 'verified' ? currentUser.fullName : d.verifiedBy,
          badgeNumber:
            status === 'verified' && !d.badgeNumber
              ? `SMG-BDG-${Math.floor(1300 + Math.random() * 8000)}`
              : d.badgeNumber,
          isAvailable: status === 'verified' ? d.isAvailable : false,
          vehicle: {
            ...d.vehicle,
            verificationStatus: status,
          },
        };
      });
      const driverNotifs: AppNotification[] = target
        ? [
            {
              id: `nt-${Date.now()}`,
              userId: target.profileId,
              title: `Verification Status: ${status.toUpperCase()}`,
              message:
                reason ||
                (status === 'verified'
                  ? 'Your auto-rickshaw identity and QR card are now approved.'
                  : 'Please review the authority remarks in your registration page.'),
              category: status === 'verified' ? 'success' : 'alert',
              linkPath: status === 'verified' ? '/driver/qr-card' : '/driver/registration',
              isRead: false,
              createdAt: new Date().toISOString(),
            },
            ...prev.notifications,
          ]
        : prev.notifications;

      return {
        ...prev,
        drivers: nextDrivers,
        notifications: driverNotifs,
        auditLogs: addAuditLog(
          prev,
          `DRIVER_STATUS_${status.toUpperCase()}`,
          'driver',
          target?.vehicle.registrationNumber || driverId,
          `Changed status for ${target?.fullName || driverId} to ${status}. ${reason ? `Reason: ${reason}` : ''}`
        ),
      };
    });
    pushToast('success', `Driver status updated to ${status.toUpperCase()}.`);
  };

  const adminReviewDocument = (
    driverId: string,
    docId: string,
    status: VehicleDocument['reviewStatus'],
    notes?: string
  ) => {
    if (currentUser?.role !== 'admin') return;
    setState((prev) => ({
      ...prev,
      drivers: prev.drivers.map((d) =>
        d.id !== driverId
          ? d
          : {
              ...d,
              documents: d.documents.map((doc) =>
                doc.id === docId ? { ...doc, reviewStatus: status, reviewNotes: notes } : doc
              ),
            }
      ),
      auditLogs: addAuditLog(
        prev,
        'DOCUMENT_REVIEWED',
        'vehicle_document',
        docId,
        `Document marked ${status}. ${notes || ''}`
      ),
    }));
    pushToast('success', `Document marked ${status}.`);
  };

  const saveTariff: AppContextValue['saveTariff'] = (tariff, activateImmediately) => {
    const newTariff: FareTariff = {
      ...tariff,
      id: `tariff-${Date.now()}`,
      status: activateImmediately ? 'active' : tariff.status,
      createdAt: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      tariffs: [
        newTariff,
        ...prev.tariffs.map((t) =>
          activateImmediately && t.status === 'active' ? { ...t, status: 'archived' as const } : t
        ),
      ],
      auditLogs: addAuditLog(
        prev,
        activateImmediately ? 'TARIFF_CREATED_AND_ACTIVATED' : 'TARIFF_CREATED',
        'fare_tariff',
        newTariff.versionCode,
        `Min ₹${newTariff.minimumFare} for ${newTariff.includedDistanceKm}km, ₹${newTariff.perKmRate}/km (Sample=${newTariff.isSampleDemo})`
      ),
    }));
    persistTariffRow(newTariff).catch(() => {});
    pushToast('success', `Tariff ${newTariff.versionCode} saved.`);
    return newTariff;
  };

  const activateTariff = (tariffId: string) => {
    setState((prev) => {
      const target = prev.tariffs.find((t) => t.id === tariffId);
      return {
        ...prev,
        tariffs: prev.tariffs.map((t) => ({
          ...t,
          status: t.id === tariffId ? 'active' : t.status === 'active' ? 'archived' : t.status,
        })),
        auditLogs: addAuditLog(
          prev,
          'TARIFF_ACTIVATED',
          'fare_tariff',
          target?.versionCode || tariffId,
          'Switched active tariff version.'
        ),
      };
    });
    pushToast('success', 'Active tariff updated.');
  };

  const addFareMitraLocation: AppContextValue['addFareMitraLocation'] = (loc) => {
    const newLoc: FareMitraLocation = { ...loc, id: `fm-loc-${Date.now()}` };
    setState((prev) => ({
      ...prev,
      fareMitraLocations: [newLoc, ...prev.fareMitraLocations],
      auditLogs: addAuditLog(
        prev,
        'FARE_MITRA_LOCATION_ADDED',
        'fare_mitra_location',
        newLoc.code,
        `Added ${newLoc.nameEn} (${newLoc.locationType})`
      ),
    }));
    pushToast('success', `Added Fare Mitra centre: ${newLoc.nameEn}`);
    return newLoc;
  };

  const toggleFareMitraLocation = (id: string) => {
    setState((prev) => ({
      ...prev,
      fareMitraLocations: prev.fareMitraLocations.map((l) =>
        l.id === id ? { ...l, isActive: !l.isActive } : l
      ),
    }));
  };

  const issueQueueToken: AppContextValue['issueQueueToken'] = (data) => {
    const stand = state.autoStands.find((s) => s.id === data.standId);
    const driver = data.driverId
      ? state.drivers.find((d) => d.id === data.driverId)
      : state.drivers.find((d) => d.profileId === currentUser?.id);
    const prefix = data.queueType === 'driver_stand' ? `AS${(stand?.code || '1').slice(-1)}` : `PX${(stand?.code || '1').slice(-1)}`;
    const count = state.queueTokens.filter((t) => t.standId === data.standId && t.queueType === data.queueType).length + 1;
    const token: QueueToken = {
      id: `qt-${Date.now()}`,
      tokenNumber: `${prefix}-${String(count + 14).padStart(3, '0')}`,
      standId: data.standId,
      standName: stand?.nameEn || 'Auto Stand',
      driverId: data.queueType === 'driver_stand' ? driver?.id : undefined,
      driverName: data.queueType === 'driver_stand' ? driver?.fullName : undefined,
      vehicleRegistration: data.queueType === 'driver_stand' ? driver?.vehicle.registrationNumber : undefined,
      passengerId: data.queueType === 'passenger_wait' ? currentUser?.id : undefined,
      passengerName: data.queueType === 'passenger_wait' ? currentUser?.fullName : undefined,
      destinationName: data.destinationName,
      queueType: data.queueType,
      status: 'waiting',
      issuedAt: new Date().toISOString(),
    };
    setState((prev) => ({ ...prev, queueTokens: [token, ...prev.queueTokens] }));
    persistQueueTokenRow(token).catch(() => {});
    pushToast('success', `Queue token issued: ${token.tokenNumber}`);
    return token;
  };

  const updateQueueTokenStatus = (tokenId: string, status: QueueToken['status']) => {
    setState((prev) => ({
      ...prev,
      queueTokens: prev.queueTokens.map((t) =>
        t.id === tokenId
          ? { ...t, status, completedAt: status === 'completed' ? new Date().toISOString() : t.completedAt }
          : t
      ),
    }));
  };

  const submitLostFound: AppContextValue['submitLostFound'] = (data) => {
    const rep: LostFoundReport = {
      ...data,
      id: `lf-${Date.now()}`,
      referenceNumber: generateRefCode('LNF'),
      status: 'open',
      createdAt: new Date().toISOString(),
    };
    setState((prev) => ({ ...prev, lostFoundReports: [rep, ...prev.lostFoundReports] }));
    persistLostFoundRow(rep).catch(() => {});
    pushToast('success', `Report submitted: ${rep.referenceNumber}`);
    return rep;
  };

  const updateLostFoundStatus = (id: string, status: LostFoundReport['status']) => {
    setState((prev) => ({
      ...prev,
      lostFoundReports: prev.lostFoundReports.map((r) => (r.id === id ? { ...r, status } : r)),
    }));
    pushToast('success', `Lost & Found status updated to ${status}.`);
  };

  const markNotificationRead = (id: string) => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => (n.id === id ? { ...n, isRead: true } : n)),
    }));
  };

  const markAllNotificationsRead = () => {
    if (!currentUser) return;
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) =>
        n.userId === currentUser.id ? { ...n, isRead: true } : n
      ),
    }));
  };

  // --- PS 6 Module 2: Prepaid Auto Counter & Digital PIN Slip ---
  const createPrepaidBooking: AppContextValue['createPrepaidBooking'] = (params) => {
    const matches = findEligibleDrivers({
      drivers: state.drivers,
      pickup: { lat: params.pickupLat, lng: params.pickupLng },
    });
    const chosen = matches[0];
    const nowIso = new Date().toISOString();
    const refCode = generateRefCode('PRP');
    const pin = generatePrepaidPin();
    const newTrip: Trip = {
      id: `trip-prp-${Date.now()}`,
      referenceCode: refCode,
      passengerId: currentUser?.id,
      passengerName: currentUser?.fullName || 'Passenger',
      driverId: chosen?.driver.id,
      driverName: chosen?.driver.fullName,
      vehicleRegistration: chosen?.driver.vehicle.registrationNumber,
      tariffVersionCode: activeTariff.versionCode,
      pickupName: params.pickupName,
      pickupLandmark: `Prepaid Counter: ${params.counterName}`,
      pickupLat: params.pickupLat,
      pickupLng: params.pickupLng,
      destinationName: params.destinationName,
      destinationLat: params.destinationLat,
      destinationLng: params.destinationLng,
      distanceKm: params.distanceKm,
      waitingMinutes: 0,
      isNightTrip: params.isNightTrip,
      estimatedFare: params.estimatedFare,
      quotedFare: params.estimatedFare,
      finalFarePaid: params.estimatedFare,
      fareDiscrepancyFlagged: false,
      status: chosen ? 'requested' : 'cancelled',
      bookingState: chosen ? 'driver_assigned' : 'no_drivers_available',
      isPrepaid: true,
      prepaidPin: pin,
      prepaidPinVerified: false,
      prepaidCounterName: params.counterName,
      prepaidPaidAt: nowIso,
      receiptNumber: `RCP-${refCode}`,
      driverAssignedAt: chosen ? nowIso : undefined,
      rejectedDriverIds: [],
      createdAt: nowIso,
      bookingHistory: [
        {
          id: `bh-prp-${Date.now()}`,
          toState: chosen ? 'driver_assigned' : 'no_drivers_available',
          actorRole: currentUser?.role || 'passenger',
          note: `Prepaid slip issued at ${params.counterName}. Fare ₹${params.estimatedFare} (PIN protected).`,
          timestamp: nowIso,
        },
      ],
    };

    setState((prev) => ({
      ...prev,
      trips: [newTrip, ...prev.trips],
      notifications: chosen
        ? [
            {
              id: `nt-prp-${Date.now()}`,
              userId: chosen.driver.profileId,
              title: `Prepaid Counter Booking (${refCode})`,
              message: `${params.counterName} → ${params.destinationName} • ₹${params.estimatedFare} (Verify passenger PIN to start)`,
              category: 'alert',
              linkPath: `/driver/active-trip/${newTrip.id}`,
              isRead: false,
              createdAt: nowIso,
            },
            ...prev.notifications,
          ]
        : prev.notifications,
    }));
    persistTripRow(newTrip).catch(() => {});
    pushToast('success', `Prepaid slip ${refCode} issued with 4-digit ride-start PIN.`);
    return newTrip;
  };

  const verifyPrepaidPin = (tripId: string, enteredPin: string): { ok: boolean; message: string } => {
    const trip = state.trips.find((t) => t.id === tripId);
    if (!trip) return { ok: false, message: 'Trip not found.' };
    if (!trip.isPrepaid) return { ok: true, message: 'Not a prepaid trip.' };
    const matched = validatePrepaidPin(trip.prepaidPin, enteredPin);
    if (!matched) {
      const msg = 'Invalid 4-digit Prepaid PIN. Ask the passenger to check their slip.';
      pushToast('error', msg);
      return { ok: false, message: msg };
    }
    setState((prev) => ({
      ...prev,
      trips: prev.trips.map((tr) =>
        tr.id === tripId ? { ...tr, prepaidPinVerified: true } : tr
      ),
    }));
    pushToast('success', 'Prepaid PIN verified! You may now start the trip.');
    return { ok: true, message: 'Prepaid PIN verified successfully.' };
  };

  // --- PS 6 Module 4: Admin QR Revocation & Reissue ---
  const adminRevokeQr = (driverId: string, reason: string) => {
    if (currentUser?.role !== 'admin') return;
    const nowIso = new Date().toISOString();
    const target = state.drivers.find((d) => d.id === driverId);
    if (!target) return;

    setState((prev) => {
      const nextLogs = addAuditLog(
        prev,
        'QR_REVOKED',
        'vehicle',
        target.vehicle.registrationNumber,
        `Revoked QR ${target.vehicle.qrCodeToken}. Reason: ${reason}`
      );
      persistAuditLogRow(nextLogs[0]).catch(() => {});
      return {
        ...prev,
        drivers: prev.drivers.map((d) =>
          d.id === driverId
            ? {
                ...d,
                vehicle: {
                  ...d.vehicle,
                  qrStatus: 'revoked',
                  qrRevokedAt: nowIso,
                  qrRevokedReason: reason,
                },
              }
            : d
        ),
        notifications: [
          {
            id: `nt-qr-rev-${Date.now()}`,
            userId: target.profileId,
            title: 'Auto QR Card Revoked',
            message: `QR card for ${target.vehicle.registrationNumber} was revoked: ${reason}`,
            category: 'alert',
            linkPath: '/driver/qr-card',
            isRead: false,
            createdAt: nowIso,
          },
          ...prev.notifications,
        ],
        auditLogs: nextLogs,
      };
    });

    updateVehicleQrRow({
      vehicleId: target.vehicle.id,
      qrCodeToken: target.vehicle.qrCodeToken,
      qrStatus: 'revoked',
      qrRevokedAt: nowIso,
      qrRevokedReason: reason,
      qrReissuedCount: target.vehicle.qrReissuedCount ?? 0,
    }).catch(() => {});
    pushToast('warning', `QR revoked for ${target.vehicle.registrationNumber}.`);
  };

  const adminReissueQr = (driverId: string) => {
    if (currentUser?.role !== 'admin') return;
    const nowIso = new Date().toISOString();
    const target = state.drivers.find((d) => d.id === driverId);
    if (!target) return;
    const nextCount = (target.vehicle.qrReissuedCount ?? 0) + 1;
    const nextToken = generateQrToken(target.vehicle.registrationNumber, nextCount);

    setState((prev) => {
      const nextLogs = addAuditLog(
        prev,
        'QR_REISSUED',
        'vehicle',
        target.vehicle.registrationNumber,
        `Reissued QR token ${nextToken} (replacing ${target.vehicle.qrCodeToken}).`
      );
      persistAuditLogRow(nextLogs[0]).catch(() => {});
      return {
        ...prev,
        drivers: prev.drivers.map((d) =>
          d.id === driverId
            ? {
                ...d,
                vehicle: {
                  ...d.vehicle,
                  qrCodeToken: nextToken,
                  qrStatus: 'active',
                  qrRevokedAt: undefined,
                  qrRevokedReason: undefined,
                  qrReissuedCount: nextCount,
                },
              }
            : d
        ),
        notifications: [
          {
            id: `nt-qr-new-${Date.now()}`,
            userId: target.profileId,
            title: 'New Auto QR Card Issued',
            message: `Your replacement QR token for ${target.vehicle.registrationNumber} is now active.`,
            category: 'success',
            linkPath: '/driver/qr-card',
            isRead: false,
            createdAt: nowIso,
          },
          ...prev.notifications,
        ],
        auditLogs: nextLogs,
      };
    });

    updateVehicleQrRow({
      vehicleId: target.vehicle.id,
      qrCodeToken: nextToken,
      qrStatus: 'active',
      qrRevokedAt: null,
      qrRevokedReason: null,
      qrReissuedCount: nextCount,
    }).catch(() => {});
    pushToast('success', `Reissued QR token: ${nextToken}`);
  };

  const adminSetQrExpired = (driverId: string) => {
    if (currentUser?.role !== 'admin') return;
    const target = state.drivers.find((d) => d.id === driverId);
    if (!target) return;
    setState((prev) => ({
      ...prev,
      drivers: prev.drivers.map((d) =>
        d.id === driverId ? { ...d, vehicle: { ...d.vehicle, qrStatus: 'expired' } } : d
      ),
      auditLogs: addAuditLog(
        prev,
        'QR_MARKED_EXPIRED',
        'vehicle',
        target.vehicle.registrationNumber,
        `Marked QR ${target.vehicle.qrCodeToken} expired pending permit/renewal verification.`
      ),
    }));
    updateVehicleQrRow({
      vehicleId: target.vehicle.id,
      qrCodeToken: target.vehicle.qrCodeToken,
      qrStatus: 'expired',
      qrRevokedAt: null,
      qrRevokedReason: 'Permit/QR expired',
      qrReissuedCount: target.vehicle.qrReissuedCount ?? 0,
    }).catch(() => {});
    pushToast('info', `Marked QR expired for ${target.vehicle.registrationNumber}.`);
  };

  // --- PS 6 Module 6: Violations, Warnings & Inspections ---
  const addViolation: AppContextValue['addViolation'] = (data) => {
    const nowIso = new Date().toISOString();
    const record: Violation = {
      ...data,
      id: `vio-${Date.now()}`,
      referenceNumber: generateRefCode('VIO'),
      issuedBy: currentUser?.id,
      issuedByName: currentUser?.fullName || 'Traffic Police Officer',
      issuedAt: nowIso,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    const matchedDriver = state.drivers.find((d) => d.id === data.driverId);

    setState((prev) => {
      const nextLogs = addAuditLog(
        prev,
        'VIOLATION_RECORDED',
        'violation',
        record.referenceNumber,
        `${record.violationType} (${record.actionTaken}) on ${record.vehicleRegistration} — Fine ₹${record.fineAmount}`
      );
      persistAuditLogRow(nextLogs[0]).catch(() => {});
      return {
        ...prev,
        violations: [record, ...(prev.violations || [])],
        notifications: matchedDriver
          ? [
              {
                id: `nt-vio-${Date.now()}`,
                userId: matchedDriver.profileId,
                title: `Notice / Warning (${record.referenceNumber})`,
                message: `${record.violationType.replace(/_/g, ' ')} — Action: ${record.actionTaken.replace(/_/g, ' ')}`,
                category: 'alert',
                linkPath: '/driver/complaints',
                isRead: false,
                createdAt: nowIso,
              },
              ...prev.notifications,
            ]
          : prev.notifications,
        auditLogs: nextLogs,
      };
    });
    persistViolationRow(record).catch(() => {});
    pushToast('success', `Violation recorded: ${record.referenceNumber}`);
    return record;
  };

  const updateViolationStatus = (id: string, status: ViolationStatus, resolutionNote?: string) => {
    setState((prev) => ({
      ...prev,
      violations: (prev.violations || []).map((v) =>
        v.id === id
          ? { ...v, status, resolutionNote: resolutionNote ?? v.resolutionNote, updatedAt: new Date().toISOString() }
          : v
      ),
      auditLogs: addAuditLog(
        prev,
        'VIOLATION_STATUS_UPDATED',
        'violation',
        id,
        `Status updated to ${status}. ${resolutionNote || ''}`
      ),
    }));
    updateViolationStatusRow(id, status, resolutionNote).catch(() => {});
    pushToast('success', `Violation marked ${status.replace('_', ' ')}.`);
  };

  const addInspection: AppContextValue['addInspection'] = (data) => {
    const nowIso = new Date().toISOString();
    const record: Inspection = {
      ...data,
      id: `ins-${Date.now()}`,
      referenceNumber: generateRefCode('INS'),
      inspectorId: currentUser?.id,
      inspectorName: currentUser?.fullName || 'Traffic Inspector',
      createdAt: nowIso,
    };

    setState((prev) => {
      const nextLogs = addAuditLog(
        prev,
        'INSPECTION_RECORDED',
        'inspection',
        record.referenceNumber,
        `${record.vehicleRegistration} inspected — Result: ${record.result.toUpperCase()} (Meter: ${record.meterStatus})`
      );
      persistAuditLogRow(nextLogs[0]).catch(() => {});
      return {
        ...prev,
        inspections: [record, ...(prev.inspections || [])],
        drivers: prev.drivers.map((d) =>
          d.id === data.driverId && data.meterStatus === 'ok'
            ? { ...d, vehicle: { ...d.vehicle, meterCalibratedAt: data.inspectionDate } }
            : d
        ),
        auditLogs: nextLogs,
      };
    });
    persistInspectionRow(record).catch(() => {});
    pushToast('success', `Inspection logged: ${record.referenceNumber} (${record.result.toUpperCase()})`);
    return record;
  };

  return (
    <AppContext.Provider
      value={{
        isLiveSupabase: isSupabaseConfigured,
        isOffline,
        currentUser,
        authLoading,
        login,
        loginAsDemo,
        registerUser,
        logout,
        updateProfile,
        resetDemoData,
        drivers: state.drivers,
        tariffs: state.tariffs,
        activeTariff,
        trips: state.trips,
        tripShares: state.tripShares,
        complaints: state.complaints,
        fareMitraLocations: state.fareMitraLocations,
        fareMitraRecords: state.fareMitraRecords,
        autoStands: state.autoStands,
        queueTokens: state.queueTokens,
        lostFoundReports: state.lostFoundReports,
        notifications: state.notifications,
        auditLogs: state.auditLogs,
        violations: state.violations || [],
        inspections: state.inspections || [],
        savedFareEstimates: state.savedFareEstimates,
        liveTripStates: state.liveTripStates || {},
        tripMessages: state.tripMessages || [],
        toasts,
        dismissToast,
        pushToast,
        saveFareEstimateOffline,
        createTrip,
        updateTripStatus,
        createTripShare,
        revokeTripShare,
        createBookingWithMatching,
        reassignNextDriver,
        transitionBookingState,
        confirmDriverArrived,
        confirmPickupVehicle,
        cancelBooking,
        submitTripFeedback,
        sendTripMessage,
        mergeRemoteTripMessage,
        mergeRemoteComplaint,
        mergeRemoteComplaintStatus,
        submitComplaint,
        updateComplaintAdmin,
        submitDriverComplaintResponse,
        submitFareMitraAssistance,
        registerOrUpdateDriver,
        addDriverDocument,
        toggleDriverAvailability,
        updateDriverLiveLocation,
        acceptRideRequest,
        rejectRideRequest,
        startActiveTrip,
        pushLiveDriverPoint,
        completeActiveTrip,
        mergeRemoteLiveTripState,
        adminUpdateDriverStatus,
        adminReviewDocument,
        saveTariff,
        activateTariff,
        addFareMitraLocation,
        toggleFareMitraLocation,
        issueQueueToken,
        updateQueueTokenStatus,
        submitLostFound,
        updateLostFoundStatus,
        markNotificationRead,
        markAllNotificationsRead,
        findVehicleByQrOrPlate,
        createPrepaidBooking,
        verifyPrepaidPin,
        adminRevokeQr,
        adminReissueQr,
        adminSetQrExpired,
        addViolation,
        updateViolationStatus,
        addInspection,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
