import React from 'react';

/**
 * Original VahanaSetu auto-rickshaw logo (saffron, green, navy on white).
 * Preserves aspect ratio cleanly across navbar, sidebar, login page, and footer.
 * Strictly NOT an official government emblem or seal.
 */
export const BrandEmblem: React.FC<{ size?: number; className?: string }> = ({
  size = 46,
  className = '',
}) => (
  <div
    style={{ width: size, height: size }}
    className={`rounded-lg bg-white border border-slate-200/80 p-0.5 flex items-center justify-center overflow-hidden shadow-sm shrink-0 ${className}`}
  >
    <img
      src="/assets/vahanasetu-logo.jpg"
      alt="VahanaSetu Auto-Rickshaw Logo"
      className="w-full h-full object-contain"
    />
  </div>
);
