import { isSupabaseConfigured, supabase } from './supabase';
import type {
  AuditLog,
  Complaint,
  ComplaintStatus,
  Driver,
  FareTariff,
  Inspection,
  Language,
  LostFoundReport,
  QrStatus,
  QueueToken,
  Trip,
  TripMessage,
  UserRole,
  Violation,
  ViolationStatus,
} from '../types';

export interface StorageUploadResult {
  ok: boolean;
  storageMode: 'supabase_storage' | 'local_metadata';
  storagePath?: string;
  signedUrl?: string;
  error?: string;
}

/**
 * Upload a driver document or complaint evidence file to private Supabase Storage
 * and return a short-lived signed URL. When Supabase is not configured, clearly
 * falls back to metadata-only mode without pretending a file was stored remotely.
 */
export async function uploadPrivateFile(params: {
  bucket: 'driver-documents' | 'complaint-evidence';
  folder: string;
  file: File;
}): Promise<StorageUploadResult> {
  if (!isSupabaseConfigured || !supabase) {
    return {
      ok: true,
      storageMode: 'local_metadata',
    };
  }

  const safeName = params.file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const storagePath = `${params.folder}/${Date.now()}-${safeName}`;

  const { error: uploadErr } = await supabase.storage
    .from(params.bucket)
    .upload(storagePath, params.file, {
      contentType: params.file.type || 'application/octet-stream',
      upsert: false,
    });

  if (uploadErr) {
    return {
      ok: false,
      storageMode: 'local_metadata',
      error: uploadErr.message,
    };
  }

  const { data: signed } = await supabase.storage
    .from(params.bucket)
    .createSignedUrl(storagePath, 3600);

  return {
    ok: true,
    storageMode: 'supabase_storage',
    storagePath,
    signedUrl: signed?.signedUrl,
  };
}

export interface SignUpResult {
  ok: boolean;
  userId?: string;
  emailConfirmationRequired?: boolean;
  profileInserted?: boolean;
  profileError?: string;
  alreadyExists?: boolean;
  error?: string;
}

export async function signUpProfileInSupabase(params: {
  email: string;
  password: string;
  fullName: string;
  phone: string;
  role: Exclude<UserRole, 'admin'>;
  city: string;
  preferredLanguage: Language;
}): Promise<SignUpResult> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, error: 'Supabase not configured' };
  }

  const normalizedEmail = params.email.trim().toLowerCase();
  const { data, error } = await supabase.auth.signUp({
    email: normalizedEmail,
    password: params.password,
    options: {
      data: {
        full_name: params.fullName,
        phone: params.phone,
        role: params.role,
        city: params.city,
        preferred_language: params.preferredLanguage,
      },
    },
  });

  if (error) {
    const alreadyExists = /already registered|already exists/i.test(error.message);
    return {
      ok: false,
      alreadyExists,
      error: error.message,
    };
  }

  if (!data.user) {
    return { ok: false, error: 'Sign-up did not return a user record.' };
  }

  // Supabase returns empty identities array when email already exists and confirmation is ON
  if (Array.isArray(data.user.identities) && data.user.identities.length === 0) {
    return {
      ok: false,
      alreadyExists: true,
      userId: data.user.id,
      error: 'An account with this email already exists in Supabase Authentication.',
    };
  }

  const emailConfirmationRequired = !data.session || !data.user.email_confirmed_at;

  // Attempt profile insertion only when a live session exists (otherwise RLS blocks auth.uid() = null)
  let profileInserted = false;
  let profileError: string | undefined;

  if (data.session) {
    const { error: profErr } = await supabase.from('profiles').upsert({
      id: data.user.id,
      email: normalizedEmail,
      full_name: params.fullName,
      phone: params.phone,
      role: params.role,
      city: params.city,
      preferred_language: params.preferredLanguage,
      is_active: true,
    });
    if (profErr) {
      profileError = `[${profErr.code || 'ERR'}] ${profErr.message}`;
    } else {
      profileInserted = true;
    }
  } else {
    profileError =
      'Deferred until email confirmation: RLS requires an authenticated session (auth.uid() = id) or an auth.users trigger to insert into public.profiles.';
  }

  return {
    ok: true,
    userId: data.user.id,
    emailConfirmationRequired,
    profileInserted,
    profileError,
  };
}

export async function ensureProfileForAuthenticatedUser(user: {
  id: string;
  email?: string;
  user_metadata?: Record<string, unknown>;
}): Promise<{ ok: boolean; profile?: Record<string, unknown>; error?: string }> {
  if (!isSupabaseConfigured || !supabase) return { ok: false, error: 'Supabase not configured' };

  const { data: existing, error: selErr } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .maybeSingle();

  if (existing) return { ok: true, profile: existing };
  if (selErr && selErr.code !== 'PGRST116') {
    return { ok: false, error: `[${selErr.code || 'ERR'}] ${selErr.message}` };
  }

  const meta = user.user_metadata || {};
  const metaRole = String(meta.role || 'passenger');
  const safeRole = metaRole === 'driver' || metaRole === 'fare_mitra' ? metaRole : 'passenger';

  const { data: inserted, error: insErr } = await supabase
    .from('profiles')
    .upsert({
      id: user.id,
      email: String(user.email || '').toLowerCase(),
      full_name: String(meta.full_name || user.email?.split('@')[0] || 'Passenger'),
      phone: meta.phone ? String(meta.phone) : null,
      role: safeRole,
      city: String(meta.city || 'Shivamogga'),
      preferred_language: meta.preferred_language === 'kn' ? 'kn' : 'en',
      is_active: true,
    })
    .select('*')
    .single();

  if (insErr) return { ok: false, error: `[${insErr.code || 'ERR'}] ${insErr.message}` };
  return { ok: true, profile: inserted };
}

export async function fetchTripMessagesFromSupabase(tripId: string): Promise<TripMessage[]> {
  if (!isSupabaseConfigured || !supabase) return [];
  const { data, error } = await supabase
    .from('trip_messages')
    .select('*')
    .eq('trip_id', tripId)
    .order('created_at', { ascending: true });

  if (error || !data) return [];
  return data.map((row) => ({
    id: String(row.id),
    tripId: String(row.trip_id),
    senderId: String(row.sender_id),
    senderRole: (row.sender_role || 'passenger') as TripMessage['senderRole'],
    senderName: String(row.sender_name || 'User'),
    body: String(row.body || ''),
    deliveryStatus: (row.delivery_status || 'delivered') as TripMessage['deliveryStatus'],
    createdAt: String(row.created_at),
  }));
}

export async function fetchComplaintsFromSupabase(): Promise<{
  ok: boolean;
  complaints: Complaint[];
  error?: string;
}> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, complaints: [], error: 'Supabase not configured' };
  }
  const { data, error } = await supabase
    .from('complaints')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(500);

  if (error) {
    return { ok: false, complaints: [], error: `[${error.code || 'ERR'}] ${error.message}` };
  }

  const mapped: Complaint[] = (data || []).map((row) => ({
    id: String(row.id),
    referenceNumber: String(row.reference_number),
    reporterId: row.reporter_id ? String(row.reporter_id) : undefined,
    reporterRole: (row.reporter_role || 'passenger') as Complaint['reporterRole'],
    reporterName: String(row.reporter_name || 'Citizen'),
    reporterPhone: row.reporter_phone ? String(row.reporter_phone) : undefined,
    tripId: row.trip_id ? String(row.trip_id) : undefined,
    driverId: row.driver_id ? String(row.driver_id) : undefined,
    vehicleRegistration: String(row.vehicle_registration || ''),
    isVehicleRegistered: Boolean(row.is_vehicle_registered),
    category: (row.category || 'other') as Complaint['category'],
    description: String(row.description || ''),
    pickupLocation: row.pickup_location ? String(row.pickup_location) : undefined,
    destinationLocation: row.destination_location ? String(row.destination_location) : undefined,
    latitude: typeof row.latitude === 'number' ? row.latitude : typeof row.incident_lat === 'number' ? row.incident_lat : undefined,
    longitude: typeof row.longitude === 'number' ? row.longitude : typeof row.incident_lng === 'number' ? row.incident_lng : undefined,
    incidentLat: typeof row.incident_lat === 'number' ? row.incident_lat : typeof row.latitude === 'number' ? row.latitude : undefined,
    incidentLng: typeof row.incident_lng === 'number' ? row.incident_lng : typeof row.longitude === 'number' ? row.longitude : undefined,
    address: row.address ? String(row.address) : undefined,
    landmark: row.landmark ? String(row.landmark) : undefined,
    ward: row.ward ? String(row.ward) : undefined,
    locationAccuracy: typeof row.location_accuracy === 'number' ? row.location_accuracy : undefined,
    locationSource: (row.location_source || 'unavailable') as Complaint['locationSource'],
    estimatedFare: typeof row.estimated_fare === 'number' ? row.estimated_fare : undefined,
    quotedFare: typeof row.quoted_fare === 'number' ? row.quoted_fare : undefined,
    finalFarePaid: typeof row.final_fare_paid === 'number' ? row.final_fare_paid : undefined,
    status: (row.status || 'submitted') as Complaint['status'],
    priority: (row.priority || 'medium') as Complaint['priority'],
    analysis: {
      aiCategory: (row.ai_category || row.category || 'other') as Complaint['category'],
      aiSummary: String(row.ai_summary || row.description || '').slice(0, 140),
      aiUrgencyIndicators: Array.isArray(row.ai_urgency_indicators) ? row.ai_urgency_indicators.map(String) : [],
      aiSuggestedDepartment: String(row.ai_suggested_department || 'Traffic Enforcement Unit'),
      aiConfidence: typeof row.ai_confidence === 'number' ? row.ai_confidence : 0.7,
      aiSuggestedPriority: (row.priority || 'medium') as Complaint['priority'],
      aiMode: row.ai_mode === 'live' ? 'live' : 'demo',
    },
    assignedDepartment: row.ai_suggested_department ? String(row.ai_suggested_department) : undefined,
    driverResponse: row.driver_response ? String(row.driver_response) : undefined,
    driverAppealStatus: (row.driver_appeal_status || 'none') as Complaint['driverAppealStatus'],
    resolutionNotes: row.resolution_notes ? String(row.resolution_notes) : undefined,
    evidenceFiles: [],
    incidentAt: String(row.incident_at || row.created_at),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at || row.created_at),
  }));

  return { ok: true, complaints: mapped };
}

export async function persistTripRow(trip: Trip): Promise<{ ok: boolean; error?: string }> {
  if (!isSupabaseConfigured || !supabase) return { ok: true };
  const { error } = await supabase.from('trips').upsert({
    id: trip.id,
    reference_code: trip.referenceCode,
    passenger_id: trip.passengerId || null,
    driver_id: trip.driverId || null,
    pickup_name: trip.pickupName,
    pickup_landmark: trip.pickupLandmark || null,
    pickup_lat: trip.pickupLat,
    pickup_lng: trip.pickupLng,
    destination_name: trip.destinationName,
    destination_lat: trip.destinationLat,
    destination_lng: trip.destinationLng,
    distance_km: trip.distanceKm,
    waiting_minutes: trip.waitingMinutes,
    is_night_trip: trip.isNightTrip,
    estimated_fare: trip.estimatedFare,
    quoted_fare: trip.quotedFare ?? null,
    final_fare_paid: trip.finalFarePaid ?? null,
    fare_discrepancy_flagged: trip.fareDiscrepancyFlagged,
    status: trip.status,
    booking_state: trip.bookingState || 'searching',
    is_prepaid: Boolean(trip.isPrepaid),
    prepaid_pin: trip.prepaidPin || null,
    prepaid_pin_verified: Boolean(trip.prepaidPinVerified),
    prepaid_counter_name: trip.prepaidCounterName || null,
    prepaid_paid_at: trip.prepaidPaidAt || null,
    receipt_number: trip.receiptNumber || null,
    receipt_issued_at: trip.receiptIssuedAt || null,
  });
  return error ? { ok: false, error: error.message } : { ok: true };
}

export async function persistComplaintRow(c: Complaint): Promise<{ ok: boolean; error?: string }> {
  if (!isSupabaseConfigured || !supabase) return { ok: true };
  const { error } = await supabase.from('complaints').upsert({
    id: c.id,
    reference_number: c.referenceNumber,
    reporter_id: c.reporterId || null,
    reporter_role: c.reporterRole,
    reporter_name: c.reporterName,
    reporter_phone: c.reporterPhone || null,
    trip_id: c.tripId || null,
    driver_id: c.driverId || null,
    vehicle_registration: c.vehicleRegistration,
    is_vehicle_registered: c.isVehicleRegistered,
    category: c.category,
    description: c.description,
    pickup_location: c.pickupLocation || null,
    destination_location: c.destinationLocation || null,
    incident_lat: c.latitude ?? c.incidentLat ?? null,
    incident_lng: c.longitude ?? c.incidentLng ?? null,
    latitude: c.latitude ?? c.incidentLat ?? null,
    longitude: c.longitude ?? c.incidentLng ?? null,
    address: c.address || null,
    landmark: c.landmark || null,
    ward: c.ward || null,
    location_accuracy: c.locationAccuracy ?? null,
    location_source: c.locationSource || 'unavailable',
    estimated_fare: c.estimatedFare ?? null,
    quoted_fare: c.quotedFare ?? null,
    final_fare_paid: c.finalFarePaid ?? null,
    status: c.status,
    priority: c.priority,
    ai_category: c.analysis.aiCategory,
    ai_summary: c.analysis.aiSummary,
    ai_urgency_indicators: c.analysis.aiUrgencyIndicators,
    ai_suggested_department: c.assignedDepartment || c.analysis.aiSuggestedDepartment,
    ai_confidence: c.analysis.aiConfidence,
    ai_mode: c.analysis.aiMode,
    resolution_notes: c.resolutionNotes || null,
    driver_response: c.driverResponse || null,
    driver_appeal_status: c.driverAppealStatus,
  });
  return error ? { ok: false, error: error.message } : { ok: true };
}

export async function updateComplaintStatusRow(
  complaintId: string,
  patch: Partial<{ status: ComplaintStatus; assigned_department: string; resolution_notes: string; priority: string }>
): Promise<{ ok: boolean; error?: string }> {
  if (!isSupabaseConfigured || !supabase) return { ok: true };
  const payload: Record<string, unknown> = {};
  if (patch.status !== undefined) payload.status = patch.status;
  if (patch.assigned_department !== undefined) payload.ai_suggested_department = patch.assigned_department;
  if (patch.resolution_notes !== undefined) payload.resolution_notes = patch.resolution_notes;
  if (patch.priority !== undefined) payload.priority = patch.priority;
  const { error } = await supabase.from('complaints').update(payload).eq('id', complaintId);
  return error ? { ok: false, error: error.message } : { ok: true };
}

export async function persistViolationRow(v: Violation): Promise<{ ok: boolean; error?: string }> {
  if (!isSupabaseConfigured || !supabase) return { ok: true };
  const { error } = await supabase.from('violations').upsert({
    id: v.id,
    reference_number: v.referenceNumber,
    driver_id: v.driverId || null,
    vehicle_id: v.vehicleId || null,
    vehicle_registration: v.vehicleRegistration,
    complaint_id: v.complaintId || null,
    violation_type: v.violationType,
    severity: v.severity,
    action_taken: v.actionTaken,
    description: v.description,
    fine_amount: v.fineAmount,
    status: v.status,
    issued_by: v.issuedBy || null,
    issued_by_name: v.issuedByName || null,
    issued_at: v.issuedAt,
    resolution_note: v.resolutionNote || null,
  });
  return error ? { ok: false, error: error.message } : { ok: true };
}

export async function updateViolationStatusRow(
  id: string,
  status: ViolationStatus,
  resolutionNote?: string
): Promise<{ ok: boolean; error?: string }> {
  if (!isSupabaseConfigured || !supabase) return { ok: true };
  const { error } = await supabase
    .from('violations')
    .update({ status, resolution_note: resolutionNote || null })
    .eq('id', id);
  return error ? { ok: false, error: error.message } : { ok: true };
}

export async function persistInspectionRow(i: Inspection): Promise<{ ok: boolean; error?: string }> {
  if (!isSupabaseConfigured || !supabase) return { ok: true };
  const { error } = await supabase.from('inspections').upsert({
    id: i.id,
    reference_number: i.referenceNumber,
    driver_id: i.driverId || null,
    vehicle_id: i.vehicleId || null,
    vehicle_registration: i.vehicleRegistration,
    inspector_id: i.inspectorId || null,
    inspector_name: i.inspectorName || null,
    inspection_date: i.inspectionDate,
    meter_status: i.meterStatus,
    permit_status: i.permitStatus,
    insurance_status: i.insuranceStatus,
    fitness_status: i.fitnessStatus,
    safety_items_ok: i.safetyItemsOk,
    result: i.result,
    notes: i.notes || null,
    next_due_date: i.nextDueDate || null,
  });
  return error ? { ok: false, error: error.message } : { ok: true };
}

export async function updateVehicleQrRow(params: {
  vehicleId: string;
  qrCodeToken: string;
  qrStatus: QrStatus;
  qrRevokedAt?: string | null;
  qrRevokedReason?: string | null;
  qrReissuedCount: number;
}): Promise<{ ok: boolean; error?: string }> {
  if (!isSupabaseConfigured || !supabase) return { ok: true };
  const { error } = await supabase
    .from('vehicles')
    .update({
      qr_code_token: params.qrCodeToken,
      qr_status: params.qrStatus,
      qr_revoked_at: params.qrRevokedAt ?? null,
      qr_revoked_reason: params.qrRevokedReason ?? null,
      qr_reissued_count: params.qrReissuedCount,
    })
    .eq('id', params.vehicleId);
  return error ? { ok: false, error: error.message } : { ok: true };
}

export async function persistAuditLogRow(entry: AuditLog): Promise<{ ok: boolean; error?: string }> {
  if (!isSupabaseConfigured || !supabase) return { ok: true };
  const { error } = await supabase.from('admin_audit_logs').insert({
    actor_id: entry.actorId || null,
    actor_name: entry.actorName,
    actor_role: entry.actorRole,
    action: entry.action,
    entity_type: entry.entityType,
    entity_id: entry.entityId,
    details: { message: entry.details },
  });
  return error ? { ok: false, error: error.message } : { ok: true };
}

export async function persistTariffRow(t: FareTariff): Promise<{ ok: boolean; error?: string }> {
  if (!isSupabaseConfigured || !supabase) return { ok: true };
  const { error } = await supabase.from('fare_tariffs').upsert({
    id: t.id,
    version_code: t.versionCode,
    city: t.city,
    title: t.title,
    is_sample_demo: t.isSampleDemo,
    minimum_fare: t.minimumFare,
    included_distance_km: t.includedDistanceKm,
    per_km_rate: t.perKmRate,
    waiting_charge_per_15min: t.waitingChargePer15Min,
    night_surcharge_percent: t.nightSurchargePercent,
    night_start_hour: t.nightStartHour,
    night_end_hour: t.nightEndHour,
    luggage_charge: t.luggageCharge,
    applicable_conditions_en: t.applicableConditionsEn,
    applicable_conditions_kn: t.applicableConditionsKn,
    effective_from: t.effectiveFrom,
    status: t.status,
  });
  return error ? { ok: false, error: error.message } : { ok: true };
}

export async function persistQueueTokenRow(q: QueueToken): Promise<{ ok: boolean; error?: string }> {
  if (!isSupabaseConfigured || !supabase) return { ok: true };
  const { error } = await supabase.from('queue_tokens').upsert({
    id: q.id,
    token_number: q.tokenNumber,
    stand_id: q.standId,
    driver_id: q.driverId || null,
    passenger_id: q.passengerId || null,
    destination_name: q.destinationName || null,
    queue_type: q.queueType,
    status: q.status,
  });
  return error ? { ok: false, error: error.message } : { ok: true };
}

export async function persistLostFoundRow(r: LostFoundReport): Promise<{ ok: boolean; error?: string }> {
  if (!isSupabaseConfigured || !supabase) return { ok: true };
  const { error } = await supabase.from('lost_found_reports').upsert({
    id: r.id,
    reference_number: r.referenceNumber,
    reporter_id: r.reporterId || null,
    trip_id: r.tripId || null,
    vehicle_registration: r.vehicleRegistration || null,
    report_type: r.reportType,
    item_category: r.itemCategory,
    item_description: r.itemDescription,
    route_details: r.routeDetails || null,
    contact_phone: r.contactPhone,
    status: r.status,
  });
  return error ? { ok: false, error: error.message } : { ok: true };
}

export interface HydratedSnapshot {
  tariffs?: FareTariff[];
  violations?: Violation[];
  inspections?: Inspection[];
  auditLogs?: AuditLog[];
  error?: string;
}

/**
 * Loads live supplemental PS 6 collections from Supabase on app mount.
 * Returns only collections that succeeded without error so partial configs stay resilient.
 */
export async function hydratePs6Collections(): Promise<HydratedSnapshot> {
  if (!isSupabaseConfigured || !supabase) return {};
  try {
    const [vioRes, insRes, audRes] = await Promise.all([
      supabase.from('violations').select('*').order('created_at', { ascending: false }).limit(200),
      supabase.from('inspections').select('*').order('created_at', { ascending: false }).limit(200),
      supabase.from('admin_audit_logs').select('*').order('created_at', { ascending: false }).limit(200),
    ]);

    const snapshot: HydratedSnapshot = {};

    if (!vioRes.error && vioRes.data && vioRes.data.length > 0) {
      snapshot.violations = vioRes.data.map((r) => ({
        id: String(r.id),
        referenceNumber: String(r.reference_number),
        driverId: r.driver_id ? String(r.driver_id) : undefined,
        vehicleId: r.vehicle_id ? String(r.vehicle_id) : undefined,
        vehicleRegistration: String(r.vehicle_registration),
        complaintId: r.complaint_id ? String(r.complaint_id) : undefined,
        violationType: r.violation_type as Violation['violationType'],
        severity: r.severity as Violation['severity'],
        actionTaken: r.action_taken as Violation['actionTaken'],
        description: String(r.description),
        fineAmount: Number(r.fine_amount || 0),
        status: r.status as Violation['status'],
        issuedBy: r.issued_by ? String(r.issued_by) : undefined,
        issuedByName: r.issued_by_name ? String(r.issued_by_name) : undefined,
        issuedAt: String(r.issued_at || r.created_at),
        resolutionNote: r.resolution_note ? String(r.resolution_note) : undefined,
        createdAt: String(r.created_at),
        updatedAt: String(r.updated_at || r.created_at),
      }));
    }

    if (!insRes.error && insRes.data && insRes.data.length > 0) {
      snapshot.inspections = insRes.data.map((r) => ({
        id: String(r.id),
        referenceNumber: String(r.reference_number),
        driverId: r.driver_id ? String(r.driver_id) : undefined,
        vehicleId: r.vehicle_id ? String(r.vehicle_id) : undefined,
        vehicleRegistration: String(r.vehicle_registration),
        inspectorId: r.inspector_id ? String(r.inspector_id) : undefined,
        inspectorName: r.inspector_name ? String(r.inspector_name) : undefined,
        inspectionDate: String(r.inspection_date),
        meterStatus: r.meter_status as Inspection['meterStatus'],
        permitStatus: r.permit_status as Inspection['permitStatus'],
        insuranceStatus: r.insurance_status as Inspection['insuranceStatus'],
        fitnessStatus: r.fitness_status as Inspection['fitnessStatus'],
        safetyItemsOk: Boolean(r.safety_items_ok),
        result: r.result as Inspection['result'],
        notes: r.notes ? String(r.notes) : undefined,
        nextDueDate: r.next_due_date ? String(r.next_due_date) : undefined,
        createdAt: String(r.created_at),
      }));
    }

    if (!audRes.error && audRes.data && audRes.data.length > 0) {
      snapshot.auditLogs = audRes.data.map((r) => ({
        id: String(r.id),
        actorId: r.actor_id ? String(r.actor_id) : undefined,
        actorName: String(r.actor_name || 'Officer'),
        actorRole: String(r.actor_role || 'admin'),
        action: String(r.action),
        entityType: String(r.entity_type),
        entityId: String(r.entity_id),
        details: String(r.details || ''),
        createdAt: String(r.created_at),
      }));
    }

    return snapshot;
  } catch (err) {
    return { error: err instanceof Error ? err.message : 'Failed to hydrate from Supabase' };
  }
}

/**
 * Helper to fetch live driver count and validate connection health.
 */
export async function checkSupabaseHealth(): Promise<{ ok: boolean; driverCount?: number; error?: string }> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, error: 'Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY' };
  }
  const { count, error } = await supabase.from('drivers').select('id', { count: 'exact', head: true });
  if (error) return { ok: false, error: error.message };
  return { ok: true, driverCount: count ?? 0 };
}

export interface TableDiagnosticRow {
  table: string;
  status: 'ok' | 'rls_blocked' | 'missing' | 'error';
  rowCount?: number | null;
  code?: string;
  message?: string;
}

export interface SupabaseDiagnosticsReport {
  checkedAt: string;
  connectionOk: boolean;
  connectionMessage: string;
  authOk: boolean;
  authMessage: string;
  sessionEmail?: string;
  tablesChecked: number;
  tablesFound: number;
  tablesMissing: string[];
  rlsErrors: { table: string; code?: string; message: string }[];
  tableResults: TableDiagnosticRow[];
}

export const EXPECTED_PS6_TABLES = [
  'profiles',
  'auto_stands',
  'fare_mitra_locations',
  'drivers',
  'vehicles',
  'vehicle_documents',
  'fare_tariffs',
  'trips',
  'trip_shares',
  'complaints',
  'complaint_evidence',
  'complaint_assignments',
  'fare_mitra_assistance',
  'queue_tokens',
  'lost_found_reports',
  'notifications',
  'admin_audit_logs',
  'driver_live_locations',
  'trip_route_events',
  'booking_status_history',
  'trip_messages',
  'violations',
  'inspections',
] as const;

function classifyPostgrestError(err: { code?: string; message: string }): TableDiagnosticRow['status'] {
  const code = (err.code || '').toUpperCase();
  const msg = err.message.toLowerCase();
  if (code === '42P01' || code === 'PGRST205' || msg.includes('does not exist') || msg.includes('could not find the table')) {
    return 'missing';
  }
  if (code === '42501' || code === 'PGRST301' || msg.includes('row-level security') || msg.includes('permission denied') || msg.includes('jwt')) {
    return 'rls_blocked';
  }
  return 'error';
}

/**
 * Full 4-part live Supabase diagnostic:
 * 1) Connection status, 2) Tables found across migrations 001–006,
 * 3) Auth endpoint/session status, 4) Explicit RLS & missing-table errors.
 */
export async function runSupabaseDiagnostics(): Promise<SupabaseDiagnosticsReport> {
  const checkedAt = new Date().toISOString();
  if (!isSupabaseConfigured || !supabase) {
    return {
      checkedAt,
      connectionOk: false,
      connectionMessage: 'Not connected: VITE_SUPABASE_URL and/or VITE_SUPABASE_ANON_KEY are missing in .env.',
      authOk: false,
      authMessage: 'Skipped (Supabase client not configured).',
      tablesChecked: EXPECTED_PS6_TABLES.length,
      tablesFound: 0,
      tablesMissing: [],
      rlsErrors: [],
      tableResults: [],
    };
  }

  // 1) Auth check
  let authOk = false;
  let authMessage = '';
  let sessionEmail: string | undefined;
  try {
    const { data, error } = await supabase.auth.getSession();
    if (error) {
      authOk = false;
      authMessage = `Auth error (${error.status ?? 'unknown'}): ${error.message}`;
    } else {
      authOk = true;
      sessionEmail = data.session?.user?.email;
      authMessage = sessionEmail
        ? `Auth working — active live session for ${sessionEmail}.`
        : 'Auth endpoint reachable — no live Supabase session signed in right now.';
    }
  } catch (err) {
    authOk = false;
    authMessage = `Auth request failed: ${err instanceof Error ? err.message : 'Network error'}`;
  }

  // 2) Probe all expected tables & collect RLS / missing errors
  const tableResults: TableDiagnosticRow[] = [];
  const tablesMissing: string[] = [];
  const rlsErrors: { table: string; code?: string; message: string }[] = [];

  for (const table of EXPECTED_PS6_TABLES) {
    try {
      const { count, error } = await supabase.from(table).select('*', { count: 'exact' }).limit(0);
      if (!error) {
        tableResults.push({ table, status: 'ok', rowCount: count ?? 0 });
      } else {
        const status = classifyPostgrestError(error);
        tableResults.push({ table, status, code: error.code, message: error.message });
        if (status === 'missing') tablesMissing.push(table);
        if (status === 'rls_blocked') {
          rlsErrors.push({ table, code: error.code, message: error.message });
        }
      }
    } catch (err) {
      tableResults.push({
        table,
        status: 'error',
        message: err instanceof Error ? err.message : 'Network error',
      });
    }
  }

  const reachableCount = tableResults.filter((r) => r.status === 'ok' || r.status === 'rls_blocked').length;
  const networkFailed = tableResults.every((r) => r.status === 'error');
  const connectionOk = authOk || !networkFailed;

  const connectionMessage = connectionOk
    ? `Connected to Supabase (${reachableCount}/${EXPECTED_PS6_TABLES.length} tables exist; ${tablesMissing.length} missing; ${rlsErrors.length} RLS-restricted).`
    : 'Connection FAILED: could not reach Supabase REST or Auth endpoints. Check VITE_SUPABASE_URL and network access.';

  return {
    checkedAt,
    connectionOk,
    connectionMessage,
    authOk,
    authMessage,
    sessionEmail,
    tablesChecked: EXPECTED_PS6_TABLES.length,
    tablesFound: reachableCount,
    tablesMissing,
    rlsErrors,
    tableResults,
  };
}

export type DriverSyncPlaceholder = Driver;
