import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { LanguageProvider } from './i18n/LanguageContext';
import { AppProvider } from './store/AppContext';
import { ProtectedRoute } from './components/common/ProtectedRoute';
import { AppShell } from './components/layout/AppShell';
import { ToastContainer } from './components/common/ToastContainer';

// Public Pages
import { LandingPage } from './pages/public/LandingPage';
import { RoleLoginPage } from './pages/public/RoleLoginPage';
import { RegisterPage } from './pages/public/RegisterPage';
import { FareHubPage } from './pages/public/FareHubPage';
import { HelpContactsPage } from './pages/public/HelpContactsPage';
import { VerifyVehiclePage } from './pages/public/VerifyVehiclePage';
import { FamilyWatchPage } from './pages/public/FamilyWatchPage';

// Fare Mitra
import { ElderlyAssistPage } from './pages/faremitra/ElderlyAssistPage';
import { FareMitraDashboard } from './pages/faremitra/FareMitraDashboard';
import { FareMitraReportsPage } from './pages/faremitra/FareMitraReportsPage';
import { FareMitraLocationsPage } from './pages/faremitra/FareMitraLocationsPage';

// Passenger
import { PassengerDashboard } from './pages/passenger/PassengerDashboard';
import { FareEstimatorPage } from './pages/passenger/FareEstimatorPage';
import { NearbyAutosPage } from './pages/passenger/NearbyAutosPage';
import { TripsPage } from './pages/passenger/TripsPage';
import { ComplaintsPage } from './pages/passenger/ComplaintsPage';
import { LostFoundPage } from './pages/passenger/LostFoundPage';
import { SmartQueuePage } from './pages/passenger/SmartQueuePage';
import { VerifyScanPage } from './pages/passenger/VerifyScanPage';
import { SafetyContactsPage } from './pages/passenger/SafetyContactsPage';
import { VoiceSaathiPage } from './pages/passenger/VoiceSaathiPage';
import { FamilySharingPage } from './pages/passenger/FamilySharingPage';
import { SavedPlacesPage } from './pages/passenger/SavedPlacesPage';
import { BookAutoPage } from './pages/passenger/BookAutoPage';
import { PrepaidBookingPage } from './pages/passenger/PrepaidBookingPage';

// Driver
import { DriverDashboard } from './pages/driver/DriverDashboard';
import { DriverRegistrationPage } from './pages/driver/DriverRegistrationPage';
import { DriverTripsPage } from './pages/driver/DriverTripsPage';
import { DriverEarningsPage } from './pages/driver/DriverEarningsPage';
import { DriverComplaintsPage } from './pages/driver/DriverComplaintsPage';
import { DriverQrCardPage } from './pages/driver/DriverQrCardPage';
import { DriverVerificationPage } from './pages/driver/DriverVerificationPage';
import { DriverAvailabilityPage } from './pages/driver/DriverAvailabilityPage';
import { DriverFareInfoPage } from './pages/driver/DriverFareInfoPage';

// Admin / Traffic Police
import { AdminDashboard } from './pages/admin/AdminDashboard';
import { AdminDriversPage } from './pages/admin/AdminDriversPage';
import { AdminVehiclesPage } from './pages/admin/AdminVehiclesPage';
import { AdminVerificationRequestsPage } from './pages/admin/AdminVerificationRequestsPage';
import { AdminComplaintsPage } from './pages/admin/AdminComplaintsPage';
import { AdminFilteredComplaintsPage } from './pages/admin/AdminFilteredComplaintsPage';
import { AdminHotspotMapPage } from './pages/admin/AdminHotspotMapPage';
import { AdminAiIntelligencePage } from './pages/admin/AdminAiIntelligencePage';
import { AdminTariffsPage } from './pages/admin/AdminTariffsPage';
import { AdminFareMitraPage } from './pages/admin/AdminFareMitraPage';
import { AdminReportsPage } from './pages/admin/AdminReportsPage';
import { AdminAuditLogsPage } from './pages/admin/AdminAuditLogsPage';
import { AdminSettingsPage } from './pages/admin/AdminSettingsPage';
import { AdminActiveBookingsPage } from './pages/admin/AdminActiveBookingsPage';
import { AdminQrManagementPage } from './pages/admin/AdminQrManagementPage';
import { AdminViolationsPage } from './pages/admin/AdminViolationsPage';

// Shared
import { ProfilePage } from './pages/shared/ProfilePage';
import { NotificationsPage } from './pages/shared/NotificationsPage';
import { LiveTripTrackingPage } from './pages/shared/LiveTripTrackingPage';

export default function App() {
  return (
    <LanguageProvider>
      <AppProvider>
        <BrowserRouter>
          <Routes>
            {/* Public routes */}
            <Route path="/" element={<LandingPage />} />
            <Route path="/login" element={<Navigate to="/login/passenger" replace />} />
            <Route path="/login/passenger" element={<RoleLoginPage role="passenger" />} />
            <Route path="/login/driver" element={<RoleLoginPage role="driver" />} />
            <Route path="/login/admin" element={<RoleLoginPage role="admin" />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/fare-hub" element={<FareHubPage />} />
            <Route path="/verify" element={<VerifyVehiclePage />} />
            <Route path="/help" element={<HelpContactsPage />} />
            <Route path="/elderly-assist" element={<ElderlyAssistPage />} />
            <Route path="/watch/:token" element={<FamilyWatchPage />} />

            {/* Passenger routes */}
            <Route path="/passenger" element={<ProtectedRoute allowedRoles={['passenger']}><AppShell><PassengerDashboard /></AppShell></ProtectedRoute>} />
            <Route path="/passenger/nearby-autos" element={<ProtectedRoute allowedRoles={['passenger']}><AppShell><NearbyAutosPage /></AppShell></ProtectedRoute>} />
            <Route path="/passenger/book-auto" element={<ProtectedRoute allowedRoles={['passenger']}><AppShell><BookAutoPage /></AppShell></ProtectedRoute>} />
            <Route path="/passenger/prepaid" element={<ProtectedRoute allowedRoles={['passenger']}><AppShell><PrepaidBookingPage /></AppShell></ProtectedRoute>} />
            <Route path="/passenger/fare-estimator" element={<ProtectedRoute allowedRoles={['passenger']}><AppShell><FareEstimatorPage /></AppShell></ProtectedRoute>} />
            <Route path="/passenger/fare-mitra" element={<ProtectedRoute allowedRoles={['passenger']}><AppShell><ElderlyAssistPage embedded /></AppShell></ProtectedRoute>} />
            <Route path="/passenger/voice-saathi" element={<ProtectedRoute allowedRoles={['passenger']}><AppShell><VoiceSaathiPage /></AppShell></ProtectedRoute>} />
            <Route path="/passenger/verify-scan" element={<ProtectedRoute allowedRoles={['passenger']}><AppShell><VerifyScanPage /></AppShell></ProtectedRoute>} />
            <Route path="/passenger/trips" element={<ProtectedRoute allowedRoles={['passenger']}><AppShell><TripsPage /></AppShell></ProtectedRoute>} />
            <Route path="/passenger/tracking/:tripId" element={<ProtectedRoute allowedRoles={['passenger']}><AppShell><LiveTripTrackingPage /></AppShell></ProtectedRoute>} />
            <Route path="/passenger/family-sharing" element={<ProtectedRoute allowedRoles={['passenger']}><AppShell><FamilySharingPage /></AppShell></ProtectedRoute>} />
            <Route path="/passenger/complaints" element={<ProtectedRoute allowedRoles={['passenger']}><AppShell><ComplaintsPage /></AppShell></ProtectedRoute>} />
            <Route path="/passenger/lost-found" element={<ProtectedRoute allowedRoles={['passenger']}><AppShell><LostFoundPage /></AppShell></ProtectedRoute>} />
            <Route path="/passenger/saved-places" element={<ProtectedRoute allowedRoles={['passenger']}><AppShell><SavedPlacesPage /></AppShell></ProtectedRoute>} />
            <Route path="/passenger/smart-queue" element={<ProtectedRoute allowedRoles={['passenger']}><AppShell><SmartQueuePage /></AppShell></ProtectedRoute>} />
            <Route path="/passenger/safety" element={<ProtectedRoute allowedRoles={['passenger']}><AppShell><SafetyContactsPage /></AppShell></ProtectedRoute>} />

            {/* Fare Mitra Helper routes (preserved) */}
            <Route path="/fare-mitra" element={<ProtectedRoute allowedRoles={['fare_mitra']}><AppShell><FareMitraDashboard /></AppShell></ProtectedRoute>} />
            <Route path="/fare-mitra/assist" element={<ProtectedRoute allowedRoles={['fare_mitra']}><AppShell><ElderlyAssistPage embedded /></AppShell></ProtectedRoute>} />
            <Route path="/fare-mitra/reports" element={<ProtectedRoute allowedRoles={['fare_mitra']}><AppShell><FareMitraReportsPage /></AppShell></ProtectedRoute>} />
            <Route path="/fare-mitra/locations" element={<ProtectedRoute allowedRoles={['fare_mitra']}><AppShell><FareMitraLocationsPage /></AppShell></ProtectedRoute>} />

            {/* Driver routes */}
            <Route path="/driver" element={<ProtectedRoute allowedRoles={['driver']}><AppShell><DriverDashboard /></AppShell></ProtectedRoute>} />
            <Route path="/driver/vehicle" element={<ProtectedRoute allowedRoles={['driver']}><AppShell><DriverRegistrationPage /></AppShell></ProtectedRoute>} />
            <Route path="/driver/documents" element={<ProtectedRoute allowedRoles={['driver']}><AppShell><DriverRegistrationPage /></AppShell></ProtectedRoute>} />
            <Route path="/driver/registration" element={<ProtectedRoute allowedRoles={['driver']}><AppShell><DriverRegistrationPage /></AppShell></ProtectedRoute>} />
            <Route path="/driver/verification" element={<ProtectedRoute allowedRoles={['driver']}><AppShell><DriverVerificationPage /></AppShell></ProtectedRoute>} />
            <Route path="/driver/availability" element={<ProtectedRoute allowedRoles={['driver']}><AppShell><DriverAvailabilityPage /></AppShell></ProtectedRoute>} />
            <Route path="/driver/trips" element={<ProtectedRoute allowedRoles={['driver']}><AppShell><DriverTripsPage /></AppShell></ProtectedRoute>} />
            <Route path="/driver/active-trip/:tripId" element={<ProtectedRoute allowedRoles={['driver']}><AppShell><LiveTripTrackingPage /></AppShell></ProtectedRoute>} />
            <Route path="/driver/fare-info" element={<ProtectedRoute allowedRoles={['driver']}><AppShell><DriverFareInfoPage /></AppShell></ProtectedRoute>} />
            <Route path="/driver/qr-card" element={<ProtectedRoute allowedRoles={['driver']}><AppShell><DriverQrCardPage /></AppShell></ProtectedRoute>} />
            <Route path="/driver/earnings" element={<ProtectedRoute allowedRoles={['driver']}><AppShell><DriverEarningsPage /></AppShell></ProtectedRoute>} />
            <Route path="/driver/complaints" element={<ProtectedRoute allowedRoles={['driver']}><AppShell><DriverComplaintsPage /></AppShell></ProtectedRoute>} />

            {/* Traffic Police / Admin Command Centre routes */}
            <Route path="/admin" element={<ProtectedRoute allowedRoles={['admin']}><AppShell><AdminDashboard /></AppShell></ProtectedRoute>} />
            <Route path="/admin/drivers" element={<ProtectedRoute allowedRoles={['admin']}><AppShell><AdminDriversPage /></AppShell></ProtectedRoute>} />
            <Route path="/admin/vehicles" element={<ProtectedRoute allowedRoles={['admin']}><AppShell><AdminVehiclesPage /></AppShell></ProtectedRoute>} />
            <Route path="/admin/verification-requests" element={<ProtectedRoute allowedRoles={['admin']}><AppShell><AdminVerificationRequestsPage /></AppShell></ProtectedRoute>} />
            <Route path="/admin/complaints" element={<ProtectedRoute allowedRoles={['admin']}><AppShell><AdminComplaintsPage /></AppShell></ProtectedRoute>} />
            <Route path="/admin/fare-disputes" element={<ProtectedRoute allowedRoles={['admin']}><AppShell><AdminFilteredComplaintsPage mode="disputes" /></AppShell></ProtectedRoute>} />
            <Route path="/admin/refusal-reports" element={<ProtectedRoute allowedRoles={['admin']}><AppShell><AdminFilteredComplaintsPage mode="refusals" /></AppShell></ProtectedRoute>} />
            <Route path="/admin/fare-mitra" element={<ProtectedRoute allowedRoles={['admin']}><AppShell><AdminFareMitraPage /></AppShell></ProtectedRoute>} />
            <Route path="/admin/hotspots" element={<ProtectedRoute allowedRoles={['admin']}><AppShell><AdminHotspotMapPage /></AppShell></ProtectedRoute>} />
            <Route path="/admin/ai-intelligence" element={<ProtectedRoute allowedRoles={['admin']}><AppShell><AdminAiIntelligencePage /></AppShell></ProtectedRoute>} />
            <Route path="/admin/tariffs" element={<ProtectedRoute allowedRoles={['admin']}><AppShell><AdminTariffsPage /></AppShell></ProtectedRoute>} />
            <Route path="/admin/reports" element={<ProtectedRoute allowedRoles={['admin']}><AppShell><AdminReportsPage /></AppShell></ProtectedRoute>} />
            <Route path="/admin/audit-logs" element={<ProtectedRoute allowedRoles={['admin']}><AppShell><AdminAuditLogsPage /></AppShell></ProtectedRoute>} />
            <Route path="/admin/settings" element={<ProtectedRoute allowedRoles={['admin']}><AppShell><AdminSettingsPage /></AppShell></ProtectedRoute>} />
            <Route path="/admin/active-bookings" element={<ProtectedRoute allowedRoles={['admin']}><AppShell><AdminActiveBookingsPage /></AppShell></ProtectedRoute>} />
            <Route path="/admin/qr-management" element={<ProtectedRoute allowedRoles={['admin']}><AppShell><AdminQrManagementPage /></AppShell></ProtectedRoute>} />
            <Route path="/admin/violations" element={<ProtectedRoute allowedRoles={['admin']}><AppShell><AdminViolationsPage /></AppShell></ProtectedRoute>} />
            <Route path="/admin/tracking/:tripId" element={<ProtectedRoute allowedRoles={['admin']}><AppShell><LiveTripTrackingPage /></AppShell></ProtectedRoute>} />

            {/* Shared authenticated routes */}
            <Route path="/profile" element={<ProtectedRoute allowedRoles={['passenger', 'fare_mitra', 'driver', 'admin']}><AppShell><ProfilePage /></AppShell></ProtectedRoute>} />
            <Route path="/notifications" element={<ProtectedRoute allowedRoles={['passenger', 'fare_mitra', 'driver', 'admin']}><AppShell><NotificationsPage /></AppShell></ProtectedRoute>} />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          <ToastContainer />
        </BrowserRouter>
      </AppProvider>
    </LanguageProvider>
  );
}
