import React from 'react';
import { AiAgentStatus, AiAgentVariant } from '../types/fde';

interface AgentBeeSvgProps {
  variant: AiAgentVariant;
  status: AiAgentStatus;
  size?: number;
  animated?: boolean;
}

const VARIANT_ACCENT: Record<
  AiAgentVariant,
  {
    visor: string;
    stripe: string;
    wing: string;
    glow: string;
  }
> = {
  collector: {
    visor: '#38BDF8',
    stripe: '#0EA5E9',
    wing: '#E0F2FE',
    glow: '#0284C7',
  },
  curator: {
    visor: '#2DD4BF',
    stripe: '#14B8A6',
    wing: '#CCFBF1',
    glow: '#0D9488',
  },
  tracker: {
    visor: '#FBBF24',
    stripe: '#F59E0B',
    wing: '#FEF3C7',
    glow: '#D97706',
  },
  dispatcher: {
    visor: '#818CF8',
    stripe: '#6366F1',
    wing: '#E0E7FF',
    glow: '#4F46E5',
  },
};

export const AgentBeeSvg = React.memo(function AgentBeeSvg({
  variant,
  status,
  size = 44,
  animated = true,
}: AgentBeeSvgProps) {
  const isPaused = status === 'paused';
  const isBusy = status === 'busy';
  const palette = VARIANT_ACCENT[variant];
  const visorColor = isPaused ? '#94A3B8' : palette.visor;
  const stripeColor = isPaused ? '#64748B' : palette.stripe;
  const wingFill = isPaused ? '#E2E8F0' : palette.wing;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 54 54"
      className={`overflow-visible ${
        animated && !isPaused ? (isBusy ? 'mole-dig-fast' : 'iso-bob') : ''
      }`}
    >
      {/* Ground Hover Shadow */}
      <ellipse
        cx="27"
        cy="49"
        rx={isPaused ? 14 : 12}
        ry="3.4"
        fill="rgba(15, 23, 42, 0.22)"
      />

      {/* Mechanical Aero Wings */}
      <g opacity={isPaused ? 0.55 : 0.92}>
        <ellipse
          cx="15"
          cy="22"
          rx="9"
          ry="4.6"
          transform={isPaused ? 'rotate(-14 15 22)' : 'rotate(-28 15 22)'}
          fill={wingFill}
          stroke="#475569"
          strokeWidth="1.1"
        />
        <ellipse
          cx="39"
          cy="22"
          rx="9"
          ry="4.6"
          transform={isPaused ? 'rotate(14 39 22)' : 'rotate(28 39 22)'}
          fill={wingFill}
          stroke="#475569"
          strokeWidth="1.1"
        />
        <line
          x1="10"
          y1="22"
          x2="20"
          y2="24"
          stroke="#94A3B8"
          strokeWidth="0.9"
        />
        <line
          x1="44"
          y1="22"
          x2="34"
          y2="24"
          stroke="#94A3B8"
          strokeWidth="0.9"
        />
      </g>

      {/* Dual Telemetry Antennae */}
      <line
        x1="21"
        y1="14"
        x2="17"
        y2="7"
        stroke="#1E293B"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <line
        x1="33"
        y1="14"
        x2="37"
        y2="7"
        stroke="#1E293B"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <circle
        cx="17"
        cy="7"
        r="2.2"
        fill={visorColor}
        stroke="#0F172A"
        strokeWidth="0.9"
      />
      <circle
        cx="37"
        cy="7"
        r="2.2"
        fill={visorColor}
        stroke="#0F172A"
        strokeWidth="0.9"
      />

      {/* Bee Abdomen / Chassis */}
      <path
        d="M17 29 C17 24, 37 24, 37 29 L35 41 C34 44, 20 44, 19 41 Z"
        fill="#1E293B"
        stroke="#0F172A"
        strokeWidth="1.3"
      />

      {/* Bee Worker Stripes */}
      <path
        d="M18 32 L36 32 L35.5 35 L18.5 35 Z"
        fill={stripeColor}
      />
      <path
        d="M18.8 37.5 L35.2 37.5 L34.7 40 L19.3 40 Z"
        fill={isPaused ? '#94A3B8' : '#FACC15'}
      />

      {/* Robotic Head Pod */}
      <rect
        x="16.5"
        y="13"
        width="21"
        height="13.5"
        rx="5.5"
        fill="#F8FAFC"
        stroke="#0F172A"
        strokeWidth="1.3"
      />

      {/* Optical Visor */}
      <rect
        x="19"
        y="16"
        width="16"
        height="7.5"
        rx="2.6"
        fill="#0F172A"
      />

      {isPaused ? (
        <line
          x1="22"
          y1="19.8"
          x2="32"
          y2="19.8"
          stroke="#94A3B8"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      ) : (
        <g>
          <circle cx="23.2" cy="19.8" r="2" fill={visorColor} />
          <circle cx="30.8" cy="19.8" r="2" fill={visorColor} />
          <line
            x1="25.5"
            y1="19.8"
            x2="28.5"
            y2="19.8"
            stroke={visorColor}
            strokeWidth="1.1"
            opacity="0.7"
          />
        </g>
      )}

      {/* Role-Specific Tool Module */}
      {variant === 'collector' && (
        <g>
          <rect
            x="38"
            y="29"
            width="9.5"
            height="12"
            rx="1.6"
            fill="#E0F2FE"
            stroke="#0284C7"
            strokeWidth="1"
          />
          <line x1="40.5" y1="33" x2="45" y2="33" stroke="#0369A1" strokeWidth="1.2" />
          <line x1="40.5" y1="36" x2="45" y2="36" stroke="#0369A1" strokeWidth="1.2" />
        </g>
      )}

      {variant === 'curator' && (
        <g>
          <polygon
            points="43,26 48,32 43,39 38,32"
            fill="#99F6E4"
            stroke="#0D9488"
            strokeWidth="1.1"
          />
          <line x1="43" y1="26" x2="43" y2="39" stroke="#0F766E" strokeWidth="0.9" />
        </g>
      )}

      {variant === 'tracker' && (
        <g>
          <line x1="41" y1="41" x2="41" y2="27" stroke="#1E293B" strokeWidth="1.6" />
          <polygon
            points="41,27 49.5,30 41,33.5"
            fill="#FBBF24"
            stroke="#B45309"
            strokeWidth="0.9"
          />
        </g>
      )}

      {variant === 'dispatcher' && (
        <g>
          <circle
            cx="43"
            cy="34"
            r="5"
            fill="#E0E7FF"
            stroke="#4F46E5"
            strokeWidth="1.1"
          />
          <path
            d="M40.5 33 L45.5 33 M44 31.5 L45.5 33 L44 34.5 M45.5 35.5 L40.5 35.5 M42 34 L40.5 35.5 L42 37"
            fill="none"
            stroke="#3730A3"
            strokeWidth="1"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      )}
    </svg>
  );
});
