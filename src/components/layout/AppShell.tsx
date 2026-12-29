import React, { useState } from 'react';
import { NavLink, Link, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Calculator,
  MapPin,
  Navigation,
  MessageSquareWarning,
  PackageSearch,
  ShieldCheck,
  QrCode,
  HandHelping,
  FileText,
  Building2,
  UserCheck,
  IndianRupee,
  Map as MapIcon,
  ClipboardList,
  Download,
  Bell,
  UserCog,
  LogOut,
  Menu,
  X,
  Globe,
  Home,
  CarFront,
  Wallet,
  Mic,
  Share2,
  Bookmark,
  FileCheck2,
  ToggleRight,
  AlertOctagon,
  Ban,
  Sparkles,
  Settings,
  Clock,
  Ticket,
  ShieldAlert,
} from 'lucide-react';
import { useApp } from '../../store/AppContext';
import { useLanguage } from '../../i18n/LanguageContext';
import { BrandEmblem } from '../common/BrandEmblem';
import { OfficialGovtLogo } from '../common/OfficialGovtLogo';
import { DemoBanner } from '../common/DemoBanner';
import type { UserRole } from '../../types';

interface NavItem {
  to: string;
  label: string;
  icon: React.FC<{ className?: string }>;
  end?: boolean;
  badge?: number;
}

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { currentUser, logout, notifications, drivers, complaints } = useApp();
  const { lang, toggleLang, t } = useLanguage();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  if (!currentUser) return <>{children}</>;

  const unreadCount = notifications.filter(
    (n) => n.userId === currentUser.id && !n.isRead
  ).length;
  const pendingVerifications = drivers.filter((d) => d.verificationStatus === 'pending').length;
  const openDisputes = complaints.filter(
    (c) => c.category === 'overcharging' && c.status !== 'resolved' && c.status !== 'dismissed'
  ).length;
  const openRefusals = complaints.filter(
    (c) => c.category === 'refusal_of_service' && c.status !== 'resolved' && c.status !== 'dismissed'
  ).length;

  const navByRole: Record<UserRole, NavItem[]> = {
    passenger: [
      { to: '/passenger', label: 'Overview', icon: LayoutDashboard, end: true },
      { to: '/passenger/book-auto', label: 'Book Auto', icon: CarFront },
      { to: '/passenger/prepaid', label: 'Prepaid Counter', icon: Ticket },
      { to: '/passenger/nearby-autos', label: 'Find Auto', icon: MapPin },
      { to: '/passenger/fare-estimator', label: 'Fare Calculator', icon: Calculator },
      { to: '/passenger/fare-mitra', label: 'Fare Mitra', icon: HandHelping },
      { to: '/passenger/voice-saathi', label: 'Voice Saathi', icon: Mic },
      { to: '/passenger/verify-scan', label: 'Verify Vehicle', icon: QrCode },
      { to: '/passenger/trips', label: 'My Trips', icon: Navigation },
      { to: '/passenger/family-sharing', label: 'Family Trip Sharing', icon: Share2 },
      { to: '/passenger/complaints', label: 'Complaints', icon: MessageSquareWarning },
      { to: '/passenger/lost-found', label: 'Lost and Found', icon: PackageSearch },
      { to: '/passenger/saved-places', label: 'Saved Places', icon: Bookmark },
      { to: '/profile', label: 'Profile', icon: UserCog },
    ],
    fare_mitra: [
      { to: '/fare-mitra', label: 'Overview', icon: LayoutDashboard, end: true },
      { to: '/fare-mitra/assist', label: 'Elderly Assistance Screen', icon: HandHelping },
      { to: '/fare-mitra/reports', label: 'Submitted Reports', icon: FileText },
      { to: '/fare-mitra/locations', label: 'Fare Mitra Network', icon: Building2 },
      { to: '/profile', label: 'Profile', icon: UserCog },
    ],
    driver: [
      { to: '/driver', label: 'Overview', icon: LayoutDashboard, end: true },
      { to: '/driver/vehicle', label: 'My Vehicle', icon: CarFront },
      { to: '/driver/documents', label: 'Documents', icon: FileCheck2 },
      { to: '/driver/verification', label: 'Verification Status', icon: ShieldCheck },
      { to: '/driver/availability', label: 'Availability', icon: ToggleRight },
      { to: '/driver/trips', label: 'Trips', icon: Navigation },
      { to: '/driver/fare-info', label: 'Fare Information', icon: IndianRupee },
      { to: '/driver/qr-card', label: 'QR Identity', icon: QrCode },
      { to: '/driver/earnings', label: 'Earnings', icon: Wallet },
      { to: '/driver/complaints', label: 'Complaints', icon: MessageSquareWarning },
      { to: '/notifications', label: 'Notifications', icon: Bell, badge: unreadCount },
      { to: '/profile', label: 'Profile', icon: UserCog },
    ],
    admin: [
      { to: '/admin', label: 'Overview', icon: LayoutDashboard, end: true },
      { to: '/admin/active-bookings', label: 'Active Bookings', icon: Navigation },
      { to: '/admin/drivers', label: 'Driver Management', icon: UserCheck },
      { to: '/admin/vehicles', label: 'Vehicle Management', icon: CarFront },
      {
        to: '/admin/verification-requests',
        label: 'Verification Requests',
        icon: Clock,
        badge: pendingVerifications,
      },
      { to: '/admin/complaints', label: 'Complaints', icon: MessageSquareWarning },
      { to: '/admin/fare-disputes', label: 'Fare Disputes', icon: AlertOctagon, badge: openDisputes },
      { to: '/admin/refusal-reports', label: 'Refusal Reports', icon: Ban, badge: openRefusals },
      { to: '/admin/qr-management', label: 'QR Management', icon: QrCode },
      { to: '/admin/violations', label: 'Violations & Inspections', icon: ShieldAlert },
      { to: '/admin/fare-mitra', label: 'Fare Mitra Network', icon: Building2 },
      { to: '/admin/hotspots', label: 'Complaint Hotspots', icon: MapIcon },
      { to: '/admin/ai-intelligence', label: 'AI Intelligence', icon: Sparkles },
      { to: '/admin/tariffs', label: 'Fare Tariff Management', icon: IndianRupee },
      { to: '/admin/reports', label: 'Reports and Analytics', icon: Download },
      { to: '/admin/audit-logs', label: 'Audit Logs', icon: ClipboardList },
      { to: '/admin/settings', label: 'Settings', icon: Settings },
    ],
  };

  const roleItems = navByRole[currentUser.role];

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  const sidebarContent = (
    <div className="flex h-full flex-col bg-navy text-slate-100">
      <div className="px-4 py-4 border-b border-navy-600 flex items-center justify-between gap-2">
        <Link to="/" className="flex items-center gap-2.5 min-w-0">
          {currentUser.role === 'admin' ? (
            <div className="flex items-center gap-2 shrink-0">
              <OfficialGovtLogo size={36} className="rounded-full bg-white p-0.5" />
              <BrandEmblem size={34} />
            </div>
          ) : (
            <BrandEmblem size={38} />
          )}
          <div className="min-w-0">
            <p className="font-bold text-base text-white leading-tight truncate">{t.brandName}</p>
            <p className="text-[11px] font-medium text-saffron-200 truncate">
              {t.roles[currentUser.role]}
            </p>
          </div>
        </Link>
        <button
          type="button"
          className="lg:hidden text-slate-300 hover:text-white"
          onClick={() => setSidebarOpen(false)}
          aria-label="Close sidebar"
        >
          <X className="h-5 w-5" />
        </button>
      </div>
      <div className="tricolor-bar" />

      <nav className="flex-1 overflow-y-auto px-2.5 py-3.5 space-y-0.5" aria-label="Role sidebar navigation">
        {roleItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                `flex items-center justify-between gap-2 rounded-md px-3 py-2 text-[13px] font-medium transition-colors ${
                  isActive
                    ? 'bg-saffron text-white font-semibold shadow-sm'
                    : 'text-slate-200 hover:bg-navy-700 hover:text-white'
                }`
              }
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </span>
              {item.badge !== undefined && item.badge > 0 && (
                <span className="rounded-full bg-white/20 px-1.5 py-0.5 text-[10px] font-bold text-white tabular-nums">
                  {item.badge}
                </span>
              )}
            </NavLink>
          );
        })}

        <div className="pt-3 mt-3 border-t border-navy-600/80 space-y-0.5">
          {currentUser.role !== 'driver' && (
            <NavLink
              to="/notifications"
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                `flex items-center justify-between gap-2 rounded-md px-3 py-2 text-[13px] font-medium transition-colors ${
                  isActive ? 'bg-saffron text-white' : 'text-slate-200 hover:bg-navy-700'
                }`
              }
            >
              <span className="flex items-center gap-2.5">
                <Bell className="h-4 w-4 shrink-0" />
                <span>Notifications</span>
              </span>
              {unreadCount > 0 && (
                <span className="rounded-full bg-saffron px-1.5 py-0.5 text-[10px] font-bold text-white">
                  {unreadCount}
                </span>
              )}
            </NavLink>
          )}
          <Link
            to="/"
            className="flex items-center gap-2.5 rounded-md px-3 py-2 text-[13px] font-medium text-slate-300 hover:bg-navy-700 hover:text-white"
          >
            <Home className="h-4 w-4 shrink-0" />
            <span>Public Portal Home</span>
          </Link>
        </div>
      </nav>

      <div className="p-3 border-t border-navy-600 bg-navy-900/40">
        <div className="mb-2.5 px-1.5">
          <p className="text-sm font-semibold text-white truncate">{currentUser.fullName}</p>
          <p className="text-[11px] text-slate-300 truncate">{currentUser.email}</p>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center justify-center gap-2 rounded-md border border-slate-500/80 py-2 text-xs font-semibold text-white hover:bg-navy-700 transition"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span>{t.logout}</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-portalBg text-portalText">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block lg:w-64 lg:shrink-0 sticky top-0 h-screen no-print shadow-md">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div className="w-64 h-full shadow-2xl">{sidebarContent}</div>
          <div className="flex-1 bg-black/50" onClick={() => setSidebarOpen(false)} />
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <DemoBanner />
        <header className="sticky top-0 z-30 bg-white border-b border-slate-200 px-4 sm:px-6 py-3 flex items-center justify-between gap-3 shadow-sm no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden rounded-md border border-slate-300 p-1.5 text-navy hover:bg-slate-50"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0 flex items-center gap-2.5">
              <span className="inline-flex items-center rounded bg-navy-50 border border-navy/15 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-navy shrink-0">
                {t.roles[currentUser.role]}
              </span>
              <span className="hidden sm:inline text-xs font-medium text-slate-500 truncate">
                VahanaSetu &bull; {currentUser.city} Portal
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleLang}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-navy hover:bg-navy-50 transition"
            >
              <Globe className="h-3.5 w-3.5 text-saffron-600" />
              <span>{lang === 'en' ? 'ಕನ್ನಡ' : 'English'}</span>
            </button>

            <Link
              to="/notifications"
              className="relative rounded-md border border-slate-300 bg-white p-1.5 text-navy hover:bg-navy-50 transition"
              aria-label="Notifications"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-saffron text-[10px] font-bold text-white">
                  {unreadCount}
                </span>
              )}
            </Link>

            <button
              type="button"
              onClick={handleLogout}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-navy hover:bg-red-50 hover:text-red-700 hover:border-red-200 transition"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>{t.logout}</span>
            </button>
          </div>
        </header>

        <div className="relative flex-1 flex flex-col">
          {/* Subtle full-screen architectural Vidhana Soudha backdrop ONLY on Admin / Traffic Police dashboard */}
          {currentUser.role === 'admin' && (
            <div
              aria-hidden="true"
              className="pointer-events-none fixed inset-0 lg:left-64 z-0 overflow-hidden select-none no-print"
            >
              <img
                src={(import.meta.env.VITE_ADMIN_WATERMARK_URL as string) || '/assets/vidhana-soudha.jpg'}
                alt=""
                className="w-full h-full object-cover object-top scale-105 opacity-[0.18]"
              />
            </div>
          )}

          <main id="main-content" className="relative z-10 flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto">
            {children}
          </main>
        </div>
      </div>
    </div>
  );
};
