import React from 'react';
import { CvLanguageCode } from '@cv-cms/shared';

interface LanguageFlagIconProps {
  code: CvLanguageCode;
  size?: number;
  className?: string;
}

/**
 * Crisp inline SVG country flags so icons render accurately on Windows Chrome/Edge
 * (where Unicode flag emojis degrade into plain "VN"/"US" letters).
 */
export const LanguageFlagIcon: React.FC<LanguageFlagIconProps> = ({
  code,
  size = 16,
  className = '',
}) => {
  const height = Math.round((size * 3) / 4);

  if (code === 'vi') {
    return (
      <svg
        width={size}
        height={height}
        viewBox="0 0 24 18"
        fill="none"
        aria-hidden="true"
        className={`shrink-0 rounded-[2px] shadow-[0_0_0_0.5px_rgba(0,0,0,0.18)] ${className}`}
      >
        <rect width="24" height="18" fill="#DA251D" />
        <polygon
          points="12,3.4 13.35,7.55 17.7,7.55 14.18,10.12 15.52,14.28 12,11.72 8.48,14.28 9.82,10.12 6.3,7.55 10.65,7.55"
          fill="#FFFF00"
        />
      </svg>
    );
  }

  if (code === 'en') {
    // Crisp Union Jack (UK/English international standard flag)
    return (
      <svg
        width={size}
        height={height}
        viewBox="0 0 24 18"
        fill="none"
        aria-hidden="true"
        className={`shrink-0 rounded-[2px] shadow-[0_0_0_0.5px_rgba(0,0,0,0.18)] ${className}`}
      >
        <clipPath id="uk-flag-clip">
          <rect width="24" height="18" />
        </clipPath>
        <g clipPath="url(#uk-flag-clip)">
          <rect width="24" height="18" fill="#012169" />
          <path d="M0 0L24 18M24 0L0 18" stroke="#FFFFFF" strokeWidth="3.2" />
          <path d="M0 0L24 18M24 0L0 18" stroke="#C8102E" strokeWidth="1.5" />
          <path d="M12 0V18M0 9H24" stroke="#FFFFFF" strokeWidth="5.2" />
          <path d="M12 0V18M0 9H24" stroke="#C8102E" strokeWidth="3" />
        </g>
      </svg>
    );
  }

  if (code === 'ja') {
    return (
      <svg
        width={size}
        height={height}
        viewBox="0 0 24 18"
        fill="none"
        aria-hidden="true"
        className={`shrink-0 rounded-[2px] shadow-[0_0_0_0.5px_rgba(0,0,0,0.18)] ${className}`}
      >
        <rect width="24" height="18" fill="#FFFFFF" />
        <circle cx="12" cy="9" r="5" fill="#BC002D" />
      </svg>
    );
  }

  // Korean flag (ko)
  return (
    <svg
      width={size}
      height={height}
      viewBox="0 0 24 18"
      fill="none"
      aria-hidden="true"
      className={`shrink-0 rounded-[2px] shadow-[0_0_0_0.5px_rgba(0,0,0,0.18)] ${className}`}
    >
      <rect width="24" height="18" fill="#FFFFFF" />
      <circle cx="12" cy="9" r="4.4" fill="#CD2E3A" />
      <path d="M7.6 9A4.4 4.4 0 0 0 16.4 9A2.2 2.2 0 0 1 12 9A2.2 2.2 0 0 0 7.6 9Z" fill="#0047A0" />
      <path d="M4 4.5L6.5 2.6M4.8 5.5L7.3 3.6M17.5 2.6L20 4.5M16.7 3.6L19.2 5.5M4 13.5L6.5 15.4M4.8 12.5L7.3 14.4M17.5 15.4L20 13.5M16.7 14.4L19.2 12.5" stroke="#111827" strokeWidth="0.9" />
    </svg>
  );
};
