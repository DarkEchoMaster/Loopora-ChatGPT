import React, { useId } from 'react';

interface LooporaLogoProps {
  size?: 'sm' | 'md';
  showWordmark?: boolean;
}

export const LooporaLogo: React.FC<LooporaLogoProps> = ({
  size = 'md',
  showWordmark = true,
}) => {
  const uid = useId().replace(/:/g, '');
  const maskId = `loopora-planet-mask-${uid}`;
  const backClipId = `loopora-ring-back-${uid}`;
  const frontClipId = `loopora-ring-front-${uid}`;
  const ringGradId = `loopora-ring-grad-${uid}`;

  const planetSize = size === 'sm' ? 'w-9 h-7 sm:w-10 sm:h-8' : 'w-12 h-10';
  const wordmarkSize = size === 'sm' ? 'h-[22px] sm:h-[26px] w-auto' : 'h-8 w-auto';

  // Tapered tilted Saturn-style ring band (outer ellipse minus offset inner ellipse)
  const ringPath =
    'M 2.5 25.8 A 27.5 7.4 0 1 0 57.5 25.8 A 27.5 7.4 0 1 0 2.5 25.8 Z ' +
    'M 7.2 24.4 A 22.8 4.6 0 1 1 52.8 24.4 A 22.8 4.6 0 1 1 7.2 24.4 Z';

  return (
    <span className="inline-flex items-center gap-2 sm:gap-2.5 whitespace-nowrap shrink-0 select-none text-slate-900 dark:text-white">
      {/* Ringed Planet Emblem */}
      <svg
        viewBox="0 0 60 48"
        fill="none"
        className={`${planetSize} shrink-0`}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={ringGradId} x1="4" y1="36" x2="56" y2="12" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#46c98e" />
            <stop offset="55%" stopColor="#3ec186" />
            <stop offset="100%" stopColor="#34b37a" />
          </linearGradient>

          <clipPath id={backClipId}>
            <rect x="0" y="0" width="60" height="24.4" />
          </clipPath>

          <clipPath id={frontClipId}>
            <rect x="0" y="24.0" width="60" height="24" />
          </clipPath>

          <mask id={maskId}>
            <rect x="0" y="0" width="60" height="48" fill="white" />
            {/* Craters punched cleanly through the planet dome */}
            <circle cx="23.6" cy="16.6" r="3.5" fill="black" />
            <circle cx="20.6" cy="22.4" r="1.75" fill="black" />
            {/* Clean separation gap where the front ring sweeps over the planet */}
            <g transform="rotate(-26 30 24)">
              <g clipPath={`url(#${frontClipId})`}>
                <path
                  d={ringPath}
                  fill="black"
                  fillRule="evenodd"
                  stroke="black"
                  strokeWidth="4.4"
                  strokeLinejoin="round"
                />
              </g>
            </g>
          </mask>
        </defs>

        {/* Back arc of the emerald ring (behind the planet) */}
        <g transform="rotate(-26 30 24)">
          <g clipPath={`url(#${backClipId})`}>
            <path d={ringPath} fill={`url(#${ringGradId})`} fillRule="evenodd" />
          </g>
        </g>

        {/* Planet body (adapts to light/dark theme via currentColor) */}
        <circle
          cx="30"
          cy="24"
          r="16.2"
          fill="currentColor"
          mask={`url(#${maskId})`}
        />

        {/* Front arc of the emerald ring (sweeping across the planet) */}
        <g transform="rotate(-26 30 24)">
          <g clipPath={`url(#${frontClipId})`}>
            <path d={ringPath} fill={`url(#${ringGradId})`} fillRule="evenodd" />
          </g>
        </g>
      </svg>

      {/* Custom Geometric Loopora Wordmark */}
      {showWordmark && (
        <svg
          viewBox="0 0 158 44"
          fill="none"
          className={`${wordmarkSize} shrink-0`}
          role="img"
          aria-label="Loopora"
        >
          {/* L */}
          <path
            fill="currentColor"
            d="M 2 6 L 7.4 6 L 7.4 25.4 Q 7.4 27.6 9.6 27.6 L 21 27.6 L 21 33 L 8.8 33 Q 2 33 2 26.2 Z"
          />
          {/* o */}
          <path
            fill="currentColor"
            fillRule="evenodd"
            d="M 34.5 12.8 A 10.2 10.2 0 1 0 34.5 33.2 A 10.2 10.2 0 1 0 34.5 12.8 Z M 34.5 18.2 A 4.8 4.8 0 1 1 34.5 27.8 A 4.8 4.8 0 1 1 34.5 18.2 Z"
          />
          {/* o */}
          <path
            fill="currentColor"
            fillRule="evenodd"
            d="M 58.2 12.8 A 10.2 10.2 0 1 0 58.2 33.2 A 10.2 10.2 0 1 0 58.2 12.8 Z M 58.2 18.2 A 4.8 4.8 0 1 1 58.2 27.8 A 4.8 4.8 0 1 1 58.2 18.2 Z"
          />
          {/* p */}
          <path
            fill="currentColor"
            fillRule="evenodd"
            d="M 71.8 12.8 L 82 12.8 A 10.2 10.2 0 1 1 77.2 32 L 77.2 40.5 L 71.8 40.5 Z M 82 18.2 A 4.8 4.8 0 1 0 82 27.8 A 4.8 4.8 0 1 0 82 18.2 Z"
          />
          {/* o */}
          <path
            fill="currentColor"
            fillRule="evenodd"
            d="M 105.7 12.8 A 10.2 10.2 0 1 0 105.7 33.2 A 10.2 10.2 0 1 0 105.7 12.8 Z M 105.7 18.2 A 4.8 4.8 0 1 1 105.7 27.8 A 4.8 4.8 0 1 1 105.7 18.2 Z"
          />
          {/* r */}
          <path
            fill="currentColor"
            d="M 119.3 12.8 L 132.4 12.8 L 132.4 18.2 L 127.6 18.2 Q 124.7 18.2 124.7 21.6 L 124.7 33 L 119.3 33 Z"
          />
          {/* a */}
          <path
            fill="currentColor"
            fillRule="evenodd"
            d="M 155 12.8 L 155 33.2 L 144.8 33.2 A 10.2 10.2 0 1 1 149.6 14 L 149.6 12.8 Z M 144.8 18.2 A 4.8 4.8 0 1 0 144.8 27.8 A 4.8 4.8 0 1 0 144.8 18.2 Z"
          />
        </svg>
      )}
    </span>
  );
};
