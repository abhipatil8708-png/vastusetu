import { isSupabaseConfigured, supabase } from './supabase';
import type { Complaint, LiveTripState, TripMessage } from '../types';

export type TrackingEventPayload =
  | { type: 'STATE_UPDATE'; tripId: string; state: LiveTripState }
  | { type: 'TRIP_STARTED'; tripId: string; startedAt: string }
  | { type: 'TRIP_COMPLETED'; tripId: string; endedAt: string }
  | { type: 'CHAT_MESSAGE'; tripId: string; message: TripMessage }
  | { type: 'COMPLAINT_CREATED'; complaint: Complaint }
  | { type: 'COMPLAINT_UPDATED'; complaintId: string; status: Complaint['status'] };

const CHANNEL_NAME = 'vahanasetu_live_tracking_v1';

/**
 * Dual-transport realtime sync:
 * 1) Live Supabase Realtime broadcast channel when Supabase credentials are configured.
 * 2) Browser BroadcastChannel so Passenger & Driver open in separate tabs sync instantaneously in Demo Mode.
 */
export function broadcastTrackingEvent(event: TrackingEventPayload): void {
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      const bc = new BroadcastChannel(CHANNEL_NAME);
      bc.postMessage(event);
      bc.close();
    }
  } catch {
    // ignore BroadcastChannel restrictions
  }

  if (isSupabaseConfigured && supabase && 'tripId' in event && event.tripId) {
    try {
      const ch = supabase.channel(`trip-tracking:${event.tripId}`);
      ch.subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          ch.send({
            type: 'broadcast',
            event: 'tracking_update',
            payload: event,
          });
        }
      });
    } catch {
      // fail silently and keep local sync working
    }
  }
}

export function subscribeTrackingEvents(
  tripId: string,
  onEvent: (event: TrackingEventPayload) => void
): () => void {
  let bc: BroadcastChannel | null = null;
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      bc = new BroadcastChannel(CHANNEL_NAME);
      bc.onmessage = (msg) => {
        const data = msg.data as TrackingEventPayload | undefined;
        if (data && 'tripId' in data && data.tripId === tripId) {
          onEvent(data);
        }
      };
    }
  } catch {
    // ignore
  }

  let sbChannel: ReturnType<NonNullable<typeof supabase>['channel']> | null = null;
  if (isSupabaseConfigured && supabase) {
    sbChannel = supabase
      .channel(`trip-tracking:${tripId}`)
      .on('broadcast', { event: 'tracking_update' }, (msg) => {
        const data = msg.payload as TrackingEventPayload | undefined;
        if (data && 'tripId' in data && data.tripId === tripId) {
          onEvent(data);
        }
      })
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'trip_messages', filter: `trip_id=eq.${tripId}` },
        (payload) => {
          const row = payload.new as Record<string, unknown>;
          if (row?.id && row?.body) {
            onEvent({
              type: 'CHAT_MESSAGE',
              tripId,
              message: {
                id: String(row.id),
                tripId,
                senderId: String(row.sender_id || ''),
                senderRole: (row.sender_role || 'passenger') as TripMessage['senderRole'],
                senderName: String(row.sender_name || 'User'),
                body: String(row.body),
                deliveryStatus: (row.delivery_status || 'delivered') as TripMessage['deliveryStatus'],
                createdAt: String(row.created_at || new Date().toISOString()),
              },
            });
          }
        }
      )
      .subscribe();
  }

  return () => {
    bc?.close();
    if (sbChannel && supabase) {
      supabase.removeChannel(sbChannel).catch(() => {});
    }
  };
}

/**
 * Real-time subscription for Traffic Police / Admin Complaint Hotspot Map.
 * Listens for BOTH INSERT and UPDATE postgres_changes when Supabase is configured,
 * plus cross-tab BroadcastChannel for Demo Mode.
 */
export function subscribeComplaintUpdates(
  onEvent: (
    event:
      | { type: 'COMPLAINT_CREATED'; complaint: Complaint }
      | { type: 'COMPLAINT_UPDATED'; complaintId: string; status: Complaint['status'] }
  ) => void
): () => void {
  let bc: BroadcastChannel | null = null;
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      bc = new BroadcastChannel(CHANNEL_NAME);
      bc.onmessage = (msg) => {
        const data = msg.data as TrackingEventPayload | undefined;
        if (data?.type === 'COMPLAINT_CREATED' || data?.type === 'COMPLAINT_UPDATED') {
          onEvent(data);
        }
      };
    }
  } catch {
    // ignore
  }

  let sbChannel: ReturnType<NonNullable<typeof supabase>['channel']> | null = null;
  if (isSupabaseConfigured && supabase) {
    sbChannel = supabase
      .channel('admin-complaints-realtime')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'complaints' },
        (payload) => {
          const row = payload.new as Record<string, unknown>;
          if (!row?.id || !row?.reference_number) return;
          const mapped: Complaint = {
            id: String(row.id),
            referenceNumber: String(row.reference_number),
            reporterId: row.reporter_id ? String(row.reporter_id) : undefined,
            reporterRole: (row.reporter_role || 'passenger') as Complaint['reporterRole'],
            reporterName: String(row.reporter_name || 'Passenger'),
            reporterPhone: row.reporter_phone ? String(row.reporter_phone) : undefined,
            tripId: row.trip_id ? String(row.trip_id) : undefined,
            driverId: row.driver_id ? String(row.driver_id) : undefined,
            vehicleRegistration: String(row.vehicle_registration || ''),
            isVehicleRegistered: Boolean(row.is_vehicle_registered),
            category: (row.category || 'other') as Complaint['category'],
            description: String(row.description || ''),
            pickupLocation: row.pickup_location ? String(row.pickup_location) : undefined,
            destinationLocation: row.destination_location ? String(row.destination_location) : undefined,
            latitude: typeof row.latitude === 'number' ? row.latitude : undefined,
            longitude: typeof row.longitude === 'number' ? row.longitude : undefined,
            incidentLat: typeof row.latitude === 'number' ? row.latitude : undefined,
            incidentLng: typeof row.longitude === 'number' ? row.longitude : undefined,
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
              aiCategory: (row.category || 'other') as Complaint['category'],
              aiSummary: String(row.description || '').slice(0, 120),
              aiUrgencyIndicators: ['Live database record'],
              aiSuggestedDepartment: String(row.assigned_department || 'Traffic Enforcement Unit'),
              aiConfidence: 0.7,
              aiSuggestedPriority: (row.priority || 'medium') as Complaint['priority'],
              aiMode: 'demo',
            },
            assignedDepartment: row.assigned_department ? String(row.assigned_department) : undefined,
            driverAppealStatus: (row.driver_appeal_status || 'none') as Complaint['driverAppealStatus'],
            resolutionNotes: row.resolution_notes ? String(row.resolution_notes) : undefined,
            evidenceFiles: [],
            incidentAt: String(row.created_at || new Date().toISOString()),
            createdAt: String(row.created_at || new Date().toISOString()),
            updatedAt: String(row.updated_at || new Date().toISOString()),
          };
          onEvent({ type: 'COMPLAINT_CREATED', complaint: mapped });
        }
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'complaints' },
        (payload) => {
          const row = payload.new as { id?: string; status?: Complaint['status'] };
          if (row?.id && row?.status) {
            onEvent({ type: 'COMPLAINT_UPDATED', complaintId: row.id, status: row.status });
          }
        }
      )
      .subscribe();
  }

  return () => {
    bc?.close();
    if (sbChannel && supabase) {
      supabase.removeChannel(sbChannel).catch(() => {});
    }
  };
}
