import React from 'react';
import { Navigate, useLocation, Link } from 'react-router-dom';
import { ShieldAlert, ArrowLeft } from 'lucide-react';
import type { UserRole } from '../../types';
import { useApp } from '../../store/AppContext';

const HOME_BY_ROLE: Record<UserRole, string> = {
  passenger: '/passenger',
  fare_mitra: '/passenger/fare-mitra',
  driver: '/driver',
  admin: '/admin',
};

const LOGIN_BY_ROLE: Record<UserRole, string> = {
  passenger: '/login/passenger',
  fare_mitra: '/login/passenger',
  driver: '/login/driver',
  admin: '/login/admin',
};

export const ProtectedRoute: React.FC<{
  allowedRoles: UserRole[];
  children: React.ReactNode;
}> = ({ allowedRoles, children }) => {
  const { currentUser } = useApp();
  const location = useLocation();

  if (!currentUser) {
    const primaryRole = allowedRoles[0] || 'passenger';
    return (
      <Navigate
        to={LOGIN_BY_ROLE[primaryRole]}
        state={{ from: location.pathname }}
        replace
      />
    );
  }

  if (!allowedRoles.includes(currentUser.role)) {
    return (
      <div className="min-h-screen bg-portalBg flex items-center justify-center p-4">
        <div className="vs-card max-w-md w-full p-7 text-center border-t-4 border-t-red-600 space-y-4">
          <div className="mx-auto h-12 w-12 rounded-full bg-red-50 text-red-700 flex items-center justify-center">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <h1 className="text-xl font-extrabold text-navy">Unauthorized Access</h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            Your signed-in account role (
            <strong className="uppercase text-navy">{currentUser.role.replace('_', ' ')}</strong>) is
            not authorized to access <code className="bg-slate-100 px-1 rounded">{location.pathname}</code>.
          </p>
          <div className="flex flex-col gap-2 pt-2">
            <Link to={HOME_BY_ROLE[currentUser.role]} className="vs-btn-primary text-sm">
              <ArrowLeft className="h-4 w-4" /> Return to My Dashboard
            </Link>
            <Link to="/" className="vs-btn-outline text-xs">
              Go to Public Home
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
};
