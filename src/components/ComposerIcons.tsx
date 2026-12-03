import React from 'react';

interface IconProps {
  className?: string;
}

/**
 * Custom duotone-accented Community Poll icon:
 * Horizontal ballot choice rows with vote progress bars.
 */
export const CommunityPollIcon: React.FC<IconProps> = ({ className = 'w-[18px] h-[18px]' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.75"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    {/* Top leading option */}
    <circle cx="5.25" cy="6.25" r="1.75" fill="currentColor" />
    <rect
      x="9.5"
      y="4.25"
      width="11"
      height="4"
      rx="2"
      fill="currentColor"
      fillOpacity="0.18"
    />

    {/* Second option */}
    <circle cx="5.25" cy="12" r="1.75" />
    <rect x="9.5" y="10" width="7.25" height="4" rx="2" />

    {/* Third option */}
    <circle cx="5.25" cy="17.75" r="1.75" />
    <rect x="9.5" y="15.75" width="9.25" height="4" rx="2" />
  </svg>
);

/**
 * Custom duotone-accented Hashtags icon:
 * Topic speech badge enclosing a sharp geometric hash mark.
 */
export const HashtagsIcon: React.FC<IconProps> = ({ className = 'w-[18px] h-[18px]' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.75"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <path
      d="M4.5 6.5C4.5 4.84 5.84 3.5 7.5 3.5H16.5C18.16 3.5 19.5 4.84 19.5 6.5V13.5C19.5 15.16 18.16 16.5 16.5 16.5H11.6L7.5 20V16.5C5.84 16.5 4.5 15.16 4.5 13.5V6.5Z"
      fill="currentColor"
      fillOpacity="0.13"
    />
    <path d="M10.8 6.8L9.6 13.2" />
    <path d="M14.4 6.8L13.2 13.2" />
    <path d="M8.3 8.9H15.9" />
    <path d="M7.9 11.3H15.5" />
  </svg>
);

/**
 * Custom duotone-accented Schedule Post icon:
 * Clean calendar sheet with top header band and centered clock dial.
 */
export const SchedulePostIcon: React.FC<IconProps> = ({ className = 'w-[18px] h-[18px]' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.75"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <path
      d="M3.5 8.2C3.5 6.43 4.93 5 6.7 5H17.3C19.07 5 20.5 6.43 20.5 8.2V9.5H3.5V8.2Z"
      fill="currentColor"
      fillOpacity="0.18"
      stroke="none"
    />
    <rect x="3.5" y="5" width="17" height="15.5" rx="3.2" />
    <path d="M3.5 9.5H20.5" />
    <path d="M8 3.2V6.2" />
    <path d="M16 3.2V6.2" />
    <circle cx="12" cy="14.9" r="3.4" fill="currentColor" fillOpacity="0.1" />
    <path d="M12 13.2V15L13.3 15.9" />
  </svg>
);
