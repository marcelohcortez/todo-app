interface KeepTrackLogoProps {
  size?: number;
  className?: string;
}

// The KeepTrack mark. Same artwork as public/logo.svg and public/favicon.svg.
export function KeepTrackLogo({ size = 28, className = "" }: KeepTrackLogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 500 500"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <radialGradient id="kt_light_glow" cx="0.22" cy="0.18" r="0.85">
          <stop offset="0%" stopColor="#8B74FF" stopOpacity="0.14" />
          <stop offset="70%" stopColor="#F6F7FB" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="kt_light_bg" x1="30" y1="20" x2="470" y2="480" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#ECEEF6" />
        </linearGradient>
        <linearGradient id="kt_light_accent" x1="115" y1="145" x2="225" y2="225" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#7B61FF" />
          <stop offset="100%" stopColor="#5E43EB" />
        </linearGradient>
      </defs>
      <rect x="20" y="20" width="460" height="460" rx="108" fill="url(#kt_light_bg)" />
      <rect x="20" y="20" width="460" height="460" rx="108" fill="url(#kt_light_glow)" />
      <rect x="24" y="24" width="452" height="452" rx="104" stroke="#D7DBE8" strokeWidth="8" />
      <path
        d="M122 184 L156 218 L218 148"
        stroke="url(#kt_light_accent)"
        strokeWidth="34"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M262 184 H378" stroke="#141724" strokeWidth="32" strokeLinecap="round" />
      <path d="M122 278 H378" stroke="#363D54" strokeWidth="32" strokeLinecap="round" />
      <path d="M122 356 H292" stroke="#858DA4" strokeWidth="32" strokeLinecap="round" />
      <circle cx="360" cy="356" r="18" fill="#6E54F7" />
    </svg>
  );
}
