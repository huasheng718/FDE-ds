import React from 'react';
import { HealthStatus, MoleVariant } from '../types/fde';

interface MoleCharacterSvgProps {
  variant: MoleVariant;
  status: HealthStatus;
  size?: number;
  animated?: boolean;
}

export const MoleCharacterSvg = React.memo(function MoleCharacterSvg({
  variant,
  status,
  size = 46,
  animated = true,
}: MoleCharacterSvgProps) {
  const isCritical = status === 'critical';
  const isWarning = status === 'warning';

  // Vest color subtly reflects role/variant
  const vestMap: Record<MoleVariant, string> = {
    foreman: '#D97706',
    sapper: '#2563EB',
    sonar: '#0D9488',
    driller: '#475569',
    cart: '#16A34A',
    scholar: '#0284C7',
    laser: '#4F46E5',
  };

  const vestColor = vestMap[variant];

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 54 54"
      className={`overflow-visible ${
        animated ? (isCritical ? 'mole-dig-fast' : 'mole-dig') : ''
      }`}
    >
      {/* Ground Shadow */}
      <ellipse cx="27" cy="49" rx="15" ry="4" fill="rgba(15, 23, 42, 0.22)" />

      {/* Headlamp light beam for foreman */}
      {variant === 'foreman' && (
        <polygon
          points="27,13 52,5 52,22"
          fill="rgba(253, 224, 71, 0.28)"
        />
      )}

      {/* Mole Torso / Fur */}
      <path
        d="M14 45 C14 31, 17 24, 27 24 C37 24, 40 31, 40 45 Z"
        fill="#6B4F3B"
        stroke="#291D15"
        strokeWidth="1.4"
      />

      {/* Miner Vest */}
      <path
        d="M16 45 C16 34, 19 30, 27 30 C35 30, 38 34, 38 45 L33 45 L33 36 L21 36 L21 45 Z"
        fill={vestColor}
        stroke="#1E293B"
        strokeWidth="1.1"
      />

      {/* Reflective Vest Stripes */}
      <line x1="18" y1="39" x2="21" y2="39" stroke="#FEF08A" strokeWidth="1.6" />
      <line x1="33" y1="39" x2="36" y2="39" stroke="#FEF08A" strokeWidth="1.6" />

      {/* Mole Head */}
      <ellipse
        cx="27"
        cy="22"
        rx="11.5"
        ry="10"
        fill="#7C5D46"
        stroke="#291D15"
        strokeWidth="1.4"
      />

      {/* Snout / Muzzle */}
      <ellipse cx="27" cy="24.5" rx="6" ry="4.2" fill="#D6B59C" />
      {/* Pink Mole Nose */}
      <ellipse cx="27" cy="22.8" rx="2.6" ry="1.8" fill="#FB7185" stroke="#881337" strokeWidth="0.6" />

      {/* Whiskers */}
      <line x1="18" y1="24" x2="21.5" y2="24.5" stroke="#291D15" strokeWidth="0.9" />
      <line x1="18" y1="26" x2="21.5" y2="25.5" stroke="#291D15" strokeWidth="0.9" />
      <line x1="32.5" y1="24.5" x2="36" y2="24" stroke="#291D15" strokeWidth="0.9" />
      <line x1="32.5" y1="25.5" x2="36" y2="26" stroke="#291D15" strokeWidth="0.9" />

      {/* Eyes / Eyewear by Variant */}
      {variant === 'sapper' && (
        <g>
          {/* Amber Safety Goggles */}
          <rect x="17.5" y="16.5" width="8.5" height="5.5" rx="2" fill="#FBBF24" stroke="#1E293B" strokeWidth="1.1" />
          <rect x="28" y="16.5" width="8.5" height="5.5" rx="2" fill="#FBBF24" stroke="#1E293B" strokeWidth="1.1" />
          <line x1="26" y1="19" x2="28" y2="19" stroke="#1E293B" strokeWidth="1.2" />
        </g>
      )}

      {variant === 'laser' && (
        <g>
          {/* Cyan Precision Visor */}
          <rect x="17" y="16.5" width="20" height="5.5" rx="2.2" fill="#22D3EE" stroke="#0F172A" strokeWidth="1.1" />
          <line x1="19" y1="18.2" x2="34" y2="18.2" stroke="#ECFEFF" strokeWidth="1" opacity="0.7" />
        </g>
      )}

      {variant !== 'sapper' && variant !== 'laser' && (
        <g>
          <circle cx="22.5" cy="19.5" r="1.5" fill="#0F172A" />
          <circle cx="31.5" cy="19.5" r="1.5" fill="#0F172A" />
          {/* Strained brows when overloaded */}
          {(isCritical || isWarning) && (
            <>
              <line x1="20" y1="16.8" x2="24.5" y2="18" stroke="#291D15" strokeWidth="1.2" />
              <line x1="34" y1="16.8" x2="29.5" y2="18" stroke="#291D15" strokeWidth="1.2" />
            </>
          )}
          {variant === 'scholar' && (
            <g>
              {/* Round Scholar Spectacles */}
              <circle cx="22.5" cy="19.5" r="3.4" fill="none" stroke="#1E293B" strokeWidth="1.1" />
              <circle cx="31.5" cy="19.5" r="3.4" fill="none" stroke="#1E293B" strokeWidth="1.1" />
              <line x1="25.9" y1="19.5" x2="28.1" y2="19.5" stroke="#1E293B" strokeWidth="1.1" />
            </g>
          )}
        </g>
      )}

      {/* Headgear per Variant */}
      {variant === 'foreman' && (
        <g>
          {/* Brass Miner Helmet + Headlamp */}
          <path d="M15 15 C15 8, 39 8, 39 15 Z" fill="#FACC15" stroke="#854D0E" strokeWidth="1.2" />
          <rect x="13.5" y="14" width="27" height="3" rx="1.2" fill="#EAB308" stroke="#854D0E" strokeWidth="1" />
          <circle cx="27" cy="12" r="2.8" fill="#FEF08A" stroke="#854D0E" strokeWidth="1" />
        </g>
      )}

      {variant === 'driller' && (
        <g>
          {/* Steel Hardhat */}
          <path d="M15.5 15 C15.5 8.5, 38.5 8.5, 38.5 15 Z" fill="#3B82F6" stroke="#1E3A8A" strokeWidth="1.2" />
          <rect x="14" y="14" width="26" height="2.8" rx="1.2" fill="#2563EB" stroke="#1E3A8A" strokeWidth="1" />
        </g>
      )}

      {variant === 'cart' && (
        <g>
          {/* Red Mobility Bandanna */}
          <path d="M16.5 15.5 C16.5 10, 37.5 10, 37.5 15.5 Z" fill="#EF4444" stroke="#991B1B" strokeWidth="1.1" />
          <path d="M36 14 L42 11 L40 16 Z" fill="#DC2626" />
        </g>
      )}

      {variant === 'sonar' && (
        <g>
          {/* Acoustic Comms Headset */}
          <path d="M15.5 18 C15.5 9.5, 38.5 9.5, 38.5 18" fill="none" stroke="#0F172A" strokeWidth="2" />
          <rect x="13.5" y="17" width="3.5" height="6" rx="1.5" fill="#14B8A6" stroke="#0F172A" strokeWidth="0.9" />
          <rect x="37" y="17" width="3.5" height="6" rx="1.5" fill="#14B8A6" stroke="#0F172A" strokeWidth="0.9" />
        </g>
      )}

      {variant === 'scholar' && (
        <g>
          {/* Explorer Cap */}
          <path d="M17 15 C17 10, 37 10, 37 15 Z" fill="#0284C7" stroke="#0C4A6E" strokeWidth="1.1" />
          <path d="M17 14.5 L39 14.5 L36 16 L17 16 Z" fill="#0369A1" />
        </g>
      )}

      {/* Little Digging Paws */}
      <ellipse cx="14.5" cy="39" rx="3.4" ry="2.6" fill="#D6B59C" stroke="#291D15" strokeWidth="1" />
      <ellipse cx="39.5" cy="39" rx="3.4" ry="2.6" fill="#D6B59C" stroke="#291D15" strokeWidth="1" />

      {/* Held Tools on Right / Left Side */}
      {variant === 'foreman' && (
        <g>
          {/* Pickaxe */}
          <line x1="40" y1="40" x2="47" y2="23" stroke="#78350F" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M41 21 Q47 20 51 27" fill="none" stroke="#475569" strokeWidth="2.6" strokeLinecap="round" />
        </g>
      )}

      {variant === 'sapper' && (
        <g>
          {/* Shovel */}
          <line x1="40" y1="41" x2="46" y2="24" stroke="#78350F" strokeWidth="2" />
          <path d="M43.5 22 L48.5 22 L47.5 17 L44.5 17 Z" fill="#94A3B8" stroke="#334155" strokeWidth="0.9" />
        </g>
      )}

      {variant === 'sonar' && (
        <g>
          {/* Sonar Scanner */}
          <line x1="40" y1="39" x2="44" y2="27" stroke="#0F172A" strokeWidth="2" />
          <circle cx="44.5" cy="25" r="3" fill="#2DD4BF" stroke="#0F766E" strokeWidth="1" />
        </g>
      )}

      {variant === 'driller' && (
        <g>
          {/* Pneumatic Drill */}
          <rect x="38" y="32" width="9" height="5" rx="1" fill="#334155" />
          <polygon points="47,33 53,34.5 47,36" fill="#CBD5E1" stroke="#475569" strokeWidth="0.7" />
        </g>
      )}

      {variant === 'cart' && (
        <g>
          {/* Mini Empty Cart */}
          <polygon points="39,40 51,40 49,47 41,47" fill="#64748B" stroke="#1E293B" strokeWidth="1" />
          <circle cx="42.5" cy="48.5" r="1.8" fill="#0F172A" />
          <circle cx="47.5" cy="48.5" r="1.8" fill="#0F172A" />
        </g>
      )}

      {variant === 'scholar' && (
        <g>
          {/* Glowing Knowledge Crystal Scroll */}
          <rect x="38" y="30" width="8" height="11" rx="1.5" fill="#E0F2FE" stroke="#0284C7" strokeWidth="1" />
          <polygon points="42,24 45,28 42,32 39,28" fill="#38BDF8" stroke="#0369A1" strokeWidth="0.8" />
        </g>
      )}

      {variant === 'laser' && (
        <g>
          {/* Laser Crystal Cutter */}
          <rect x="38" y="34" width="6" height="4" rx="1" fill="#312E81" />
          <line x1="44" y1="36" x2="52" y2="33" stroke="#22D3EE" strokeWidth="2" strokeLinecap="round" />
        </g>
      )}

      {/* Overload Sweat Drop */}
      {isCritical && (
        <path
          d="M12 13 C12 13, 9.5 16.5, 11 18 C12.5 19.5, 14.5 18, 13.5 16 C13 15, 12 13, 12 13 Z"
          fill="#38BDF8"
          stroke="#0284C7"
          strokeWidth="0.7"
        />
      )}
    </svg>
  );
});
