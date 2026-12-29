import React from 'react';

/**
 * Displays the user-supplied official Karnataka Government logo unmodified,
 * preserving original proportions, clarity, and resolution (object-contain).
 * Kept strictly separate from the VahanaSetu BrandEmblem.
 */
export const OfficialGovtLogo: React.FC<{ size?: number; className?: string }> = ({
  size = 46,
  className = '',
}) => (
  <img
    src="/assets/karnataka-govt-emblem.jpg"
    alt="Official Government of Karnataka Logo (user-supplied authorized asset)"
    style={{ height: size, width: 'auto' }}
    className={`object-contain shrink-0 select-none ${className}`}
  />
);
