import React from 'react';
import type { IconConfig } from '../types/eyedecide';
import { ACCENT_HEX } from '../utils/icoBuilder';

interface GoatEyeMarkProps {
  className?: string;
  accent?: 'coral' | 'emerald' | 'white';
  opacity?: number;
}

/**
 * Eye Decide brand mark: semi-opaque, simple layered geometric goat's eye
 * featuring translucent almond lids, concentric dual-layer iris, and iconic
 * horizontal rectangular goat pupil.
 */
export const GoatEyeMark: React.FC<GoatEyeMarkProps> = ({
  className = 'h-8 w-8',
  accent = 'coral',
  opacity = 0.5,
}) => {
  const c = ACCENT_HEX[accent];
  const innerRingColor = accent === 'emerald' ? '#FF7864' : '#34D399';

  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Layer 1: Subtle translucent outer ambient halo */}
      <circle
        cx="32"
        cy="32"
        r="28"
        fill={c.primary}
        fillOpacity={Math.max(0.06, opacity * 0.16)}
        stroke={c.primary}
        strokeOpacity={Math.min(0.7, opacity + 0.15)}
        strokeWidth="1.25"
      />

      {/* Layer 2: Semi-opaque almond sclera veil */}
      <path
        d="M8 32C14.5 20.5 22.8 15 32 15C41.2 15 49.5 20.5 56 32C49.5 43.5 41.2 49 32 49C22.8 49 14.5 43.5 8 32Z"
        fill={c.primary}
        fillOpacity={Math.max(0.14, opacity * 0.38)}
        stroke={c.stroke}
        strokeOpacity={Math.min(0.92, opacity + 0.35)}
        strokeWidth="1.75"
        strokeLinejoin="round"
      />

      {/* Layer 3: Semi-opaque layered iris disc + crisp inner ring */}
      <circle
        cx="32"
        cy="32"
        r="12.5"
        fill={c.soft}
        fillOpacity={Math.max(0.24, opacity * 0.62)}
        stroke={c.stroke}
        strokeOpacity="0.82"
        strokeWidth="1.4"
      />
      <circle
        cx="32"
        cy="32"
        r="9.2"
        stroke={innerRingColor}
        strokeOpacity="0.65"
        strokeWidth="1.1"
      />

      {/* Layer 4: Signature horizontal rectangular goat pupil */}
      <rect
        x="23.2"
        y="28.4"
        width="17.6"
        height="7.2"
        rx="2.3"
        fill="#050506"
        stroke={c.stroke}
        strokeOpacity="0.48"
        strokeWidth="0.9"
      />

      {/* Minimal specular glint */}
      <circle cx="27.4" cy="30.8" r="1.15" fill="#FFFFFF" fillOpacity="0.72" />
    </svg>
  );
};

interface FolderIconPreviewProps {
  config: IconConfig;
  size?: number;
  className?: string;
}

/**
 * Live crisp SVG preview matching the Canvas .ico binary output 1:1.
 */
export const FolderIconPreview: React.FC<FolderIconPreviewProps> = ({
  config,
  size = 36,
  className = '',
}) => {
  const colors = ACCENT_HEX[config.accent];
  const innerRingColor = config.accent === 'emerald' ? '#FF7864' : '#34D399';
  const strokeW = config.ringStyle === 'thin' ? 1.5 : 2.1;

  const renderGoatEyeInner = (cx: number, cy: number, s: number) => (
    <g transform={`translate(${cx}, ${cy}) scale(${s})`}>
      <path
        d="M-24 0 C-17.5 -11.5 -9.2 -17 0 -17 C9.2 -17 17.5 -11.5 24 0 C17.5 11.5 9.2 17 0 17 C-9.2 17 -17.5 11.5 -24 0 Z"
        fill={colors.primary}
        fillOpacity={Math.max(0.14, config.opacity * 0.42)}
        stroke={colors.stroke}
        strokeOpacity={Math.min(0.95, config.opacity + 0.35)}
        strokeWidth="1.9"
      />
      <circle
        cx="0"
        cy="0"
        r="11.2"
        fill={colors.soft}
        fillOpacity={Math.max(0.22, config.opacity * 0.65)}
        stroke={colors.stroke}
        strokeOpacity="0.8"
        strokeWidth="1.3"
      />
      {config.ringStyle !== 'thin' && (
        <circle
          cx="0"
          cy="0"
          r="8.2"
          fill="none"
          stroke={innerRingColor}
          strokeOpacity="0.58"
          strokeWidth="1"
        />
      )}
      <rect
        x="-7.8"
        y="-3.2"
        width="15.6"
        height="6.4"
        rx="2"
        fill="#050506"
        stroke={colors.stroke}
        strokeOpacity="0.48"
        strokeWidth="0.85"
      />
      <circle cx="-3.6" cy="-1" r="0.95" fill="#FFFFFF" fillOpacity="0.7" />
    </g>
  );

  const renderMotif = (cx: number, cy: number) => {
    if (config.motif === 'none') return null;
    if (config.motif === 'goat-eye') return renderGoatEyeInner(cx, cy, 0.72);

    const fill = colors.primary;
    const fillOp = Math.min(0.82, config.opacity + 0.18);
    const stroke = colors.stroke;

    return (
      <g
        transform={`translate(${cx}, ${cy})`}
        stroke={stroke}
        strokeOpacity="0.92"
        fill={fill}
        fillOpacity={fillOp}
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {config.motif === 'spark' && (
          <path d="M0 -11 Q1.5 -2 11 0 Q1.5 2 0 11 Q-1.5 2 -11 0 Q-1.5 -2 0 -11 Z" />
        )}
        {config.motif === 'film' && (
          <>
            <rect x="-11" y="-8" width="22" height="16" rx="3" />
            <polygon points="-2.5,-4 5.5,0 -2.5,4" fill="#09090b" fillOpacity="1" stroke="none" />
          </>
        )}
        {config.motif === 'gamepad' && (
          <>
            <rect x="-12" y="-7" width="24" height="14" rx="5" />
            <path d="M-6 -2.5 V2.5 M-8.5 0 H-3.5" stroke="#09090b" strokeWidth="1.6" />
            <circle cx="5" cy="-1.5" r="1.3" fill="#09090b" fillOpacity="1" stroke="none" />
            <circle cx="8" cy="1.8" r="1.3" fill="#09090b" fillOpacity="1" stroke="none" />
          </>
        )}
        {config.motif === 'vault' && (
          <>
            <rect x="-8.5" y="-1.5" width="17" height="11.5" rx="2.5" />
            <path d="M-5 -1.5 V-5 A5 5 0 0 1 5 -5 V-1.5" fill="none" />
          </>
        )}
        {config.motif === 'archive' && (
          <>
            <rect x="-10.5" y="-8.5" width="21" height="5" rx="1.5" />
            <rect x="-9" y="-3.5" width="18" height="12" rx="2" />
            <line x1="-3.5" y1="1.5" x2="3.5" y2="1.5" stroke="#09090b" />
          </>
        )}
        {config.motif === 'music' && (
          <>
            <path d="M-3.5 6 V-7.5 L7.5 -9.5 V4" fill="none" />
            <circle cx="-6" cy="6" r="2.8" />
            <circle cx="5" cy="4" r="2.8" />
          </>
        )}
        {config.motif === 'bolt' && (
          <polygon points="2,-11.5 -7.5,1.5 0,1.5 -2.5,11.5 7.5,-1.5 0,-1.5" />
        )}
        {config.motif === 'star' && (
          <polygon points="0,-11 3,-3.5 11,-3 4.8,2 6.8,10 0,5.5 -6.8,10 -4.8,2 -11,-3 -3,-3.5" />
        )}
        {config.motif === 'inbox' && (
          <>
            <rect x="-10.5" y="-7.5" width="21" height="15" rx="2.5" />
            <path d="M-10.5 1 H-4 L-2 4.5 H2 L4 1 H10.5" fill="none" />
          </>
        )}
        {config.motif === 'code' && (
          <path d="M-4 -6 L-10 0 L-4 6 M4 -6 L10 0 L4 6 M1.8 -7.5 L-1.8 7.5" fill="none" />
        )}
      </g>
    );
  };

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 80 80"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {config.shape === 'goat-emblem' ? (
        <>
          <circle
            cx="40"
            cy="40"
            r="34"
            fill="#0A0A0C"
            fillOpacity="0.88"
            stroke={colors.primary}
            strokeOpacity={Math.min(0.95, config.opacity + 0.25)}
            strokeWidth={strokeW}
          />
          {config.ringStyle !== 'thin' && (
            <circle
              cx="40"
              cy="40"
              r="29.5"
              stroke={colors.stroke}
              strokeOpacity="0.32"
              strokeWidth="1"
            />
          )}
          {renderGoatEyeInner(40, 40, 1.12)}
        </>
      ) : (
        <>
          {/* Back Folder Tab */}
          <path
            d="M8 19 Q8 14 13 14 H30 L36 21 H67 Q72 21 72 26 V63 Q72 68 67 68 H13 Q8 68 8 63 Z"
            fill={colors.soft}
            fillOpacity={Math.max(0.16, config.opacity * 0.5)}
            stroke={colors.primary}
            strokeOpacity={Math.min(0.88, config.opacity + 0.22)}
            strokeWidth="1.6"
          />
          {/* Front Semi-Opaque Glass Sheet */}
          <rect
            x="7"
            y={config.shape === 'minimal-tab' ? 24 : 27}
            width="66"
            height={config.shape === 'minimal-tab' ? 44 : 41}
            rx={config.shape === 'rounded-folder' ? 8 : 5}
            fill="#0A0A0C"
            fillOpacity="0.86"
            stroke={colors.primary}
            strokeOpacity={Math.min(0.95, config.opacity + 0.3)}
            strokeWidth={strokeW}
          />
          {config.ringStyle !== 'thin' && (
            <rect
              x="10.5"
              y={config.shape === 'minimal-tab' ? 27.5 : 30.5}
              width="59"
              height={config.shape === 'minimal-tab' ? 37 : 34}
              rx={config.shape === 'rounded-folder' ? 5.5 : 3}
              fill={colors.primary}
              fillOpacity={config.opacity * 0.14}
            />
          )}
          {renderMotif(40, config.shape === 'minimal-tab' ? 46 : 47.5)}
        </>
      )}
    </svg>
  );
};
