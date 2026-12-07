import React from 'react';

/**
 * Subtle atmospheric background layer inspired by the sunset-to-indigo cover palette.
 * Designed strictly as a low-contrast, non-intrusive backdrop rather than a foreground photo box.
 */
export const HorizonIllustration: React.FC<{ className?: string }> = ({ className = '' }) => {
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none select-none overflow-hidden ${className}`}
    >
      {/* Soft twilight-to-indigo ambient gradient wash */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'linear-gradient(155deg, rgba(158,79,126,0.10) 0%, rgba(223,163,181,0.14) 38%, rgba(252,233,220,0.20) 58%, rgba(85,98,200,0.12) 100%)',
        }}
      />

      {/* Ultra-subtle geometric horizon & crystalline facets in the background */}
      <svg
        viewBox="0 0 960 320"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="absolute inset-0 w-full h-full opacity-35"
        preserveAspectRatio="xMaxYMid slice"
      >
        <line x1="0" y1="168" x2="960" y2="168" stroke="#5562C8" strokeOpacity="0.18" strokeWidth="1" />
        <polygon points="620,168 890,168 830,275 748,318 670,268" fill="#8C99EA" fillOpacity="0.18" />
        <polygon points="620,168 748,168 748,318 670,268" fill="#C7D0FA" fillOpacity="0.24" />
        <polygon points="748,168 890,168 830,275 748,318" fill="#5562C8" fillOpacity="0.12" />
        <g stroke="#9E4F7E" strokeOpacity="0.14" strokeWidth="1">
          <line x1="650" y1="128" x2="860" y2="128" />
          <line x1="650" y1="138" x2="860" y2="138" />
          <line x1="650" y1="148" x2="860" y2="148" />
        </g>
      </svg>
    </div>
  );
};
