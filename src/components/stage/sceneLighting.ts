export type AmbientState = 'critical' | 'warning' | 'nominal';
export type TimeOfDayPhase = 'dawn' | 'day' | 'dusk' | 'night';

export const TIME_PHASE_LABEL: Record<TimeOfDayPhase, string> = {
  dawn: '黎明',
  day: '白昼',
  dusk: '黄昏',
  night: '深夜',
};

export function getTimeOfDayPhase(date: Date): TimeOfDayPhase {
  const hour = date.getHours() + date.getMinutes() / 60;
  if (hour >= 5 && hour < 8) return 'dawn';
  if (hour >= 8 && hour < 17) return 'day';
  if (hour >= 17 && hour < 19) return 'dusk';
  return 'night';
}

export interface AmbientLightingConfig {
  swatchColor: string;
  viewportBg: string;
  viewportOverlay: string;
  slabBg: string;
  slabBorder: string;
  slabWash: string;
  slabRimShadow: string;
  umbraColor: string;
  penumbraColor: string;
  towerUmbraColor: string;
}

export interface SceneLightingConfig extends AmbientLightingConfig {
  isDarkScene: boolean;
  isLowLight: boolean;
  trackGlowOpacity: number;
  trackGlowColor: string;
  trackCoreColor: string;
  trackBedColor: string;
  trackSleeperColor: string;
  trackRailColor: string;
  sunAzimuthOffsetDeg: number;
  sunLengthScale: number;
}

export const AMBIENT_LIGHTING: Record<AmbientState, AmbientLightingConfig> = {
  critical: {
    swatchColor: '#DC2626',
    viewportBg: '#EAECEF',
    viewportOverlay:
      'radial-gradient(circle at 22% 20%, rgba(248, 113, 113, 0.16) 0%, rgba(251, 146, 60, 0.08) 38%, rgba(232, 236, 241, 0.85) 75%, rgba(224, 229, 236, 1) 100%)',
    slabBg: '#EAECEF',
    slabBorder: 'transparent',
    slabWash:
      'radial-gradient(ellipse at 48% 48%, rgba(254, 202, 202, 0.18) 0%, rgba(254, 215, 170, 0.08) 44%, rgba(15, 23, 42, 0.02) 100%)',
    slabRimShadow: 'none',
    umbraColor: 'rgba(69, 22, 28, 0.25)',
    penumbraColor: 'rgba(153, 27, 27, 0.13)',
    towerUmbraColor: 'rgba(55, 24, 34, 0.28)',
  },
  warning: {
    swatchColor: '#D97706',
    viewportBg: '#ECEEEB',
    viewportOverlay:
      'radial-gradient(circle at 22% 20%, rgba(251, 191, 36, 0.14) 0%, rgba(245, 158, 11, 0.06) 38%, rgba(235, 237, 234, 0.88) 75%, rgba(226, 229, 226, 1) 100%)',
    slabBg: '#ECEEEB',
    slabBorder: 'transparent',
    slabWash:
      'radial-gradient(ellipse at 48% 48%, rgba(253, 230, 138, 0.16) 0%, rgba(254, 243, 199, 0.08) 45%, rgba(15, 23, 42, 0.02) 100%)',
    slabRimShadow: 'none',
    umbraColor: 'rgba(68, 45, 18, 0.22)',
    penumbraColor: 'rgba(180, 83, 9, 0.12)',
    towerUmbraColor: 'rgba(48, 38, 24, 0.24)',
  },
  nominal: {
    swatchColor: '#0891B2',
    viewportBg: '#E8EDF2',
    viewportOverlay:
      'radial-gradient(circle at 50% 48%, rgba(186, 230, 253, 0.16) 0%, rgba(226, 232, 240, 0.65) 55%, rgba(220, 227, 235, 1) 100%)',
    slabBg: '#E8EDF2',
    slabBorder: 'transparent',
    slabWash:
      'radial-gradient(ellipse at 50% 50%, rgba(165, 243, 252, 0.16) 0%, rgba(224, 242, 254, 0.08) 48%, rgba(15, 23, 42, 0.02) 100%)',
    slabRimShadow: 'none',
    umbraColor: 'rgba(15, 35, 48, 0.2)',
    penumbraColor: 'rgba(8, 145, 178, 0.11)',
    towerUmbraColor: 'rgba(14, 52, 72, 0.24)',
  },
};

export function resolveSceneLighting(
  ambientState: AmbientState,
  timeLightingEnabled: boolean,
  now: Date,
): { lighting: SceneLightingConfig; phase: TimeOfDayPhase } {
  const base = AMBIENT_LIGHTING[ambientState];
  const phase = getTimeOfDayPhase(now);

  if (!timeLightingEnabled) {
    return {
      phase,
      lighting: {
        ...base,
        isDarkScene: false,
        isLowLight: false,
        trackGlowOpacity: 0,
        trackGlowColor: '#06B6D4',
        trackCoreColor: '#EDE8DC',
        trackBedColor: '#475569',
        trackSleeperColor: '#64748B',
        trackRailColor: '#94A3B8',
        sunAzimuthOffsetDeg: 0,
        sunLengthScale: 1,
      },
    };
  }

  const hourFloat = now.getHours() + now.getMinutes() / 60;
  const sunAzimuthOffsetDeg = Math.round(((hourFloat - 12) / 12) * 52);

  if (phase === 'night') {
    const criticalRim =
      ambientState === 'critical'
        ? 'rgba(239, 68, 68, 0.16)'
        : ambientState === 'warning'
        ? 'rgba(245, 158, 11, 0.12)'
        : 'rgba(34, 211, 238, 0.16)';
    return {
      phase,
      lighting: {
        swatchColor: '#22D3EE',
        viewportBg: '#070E1C',
        viewportOverlay: `radial-gradient(circle at 50% 48%, rgba(14, 116, 144, 0.2) 0%, rgba(10, 18, 34, 0.8) 54%, rgba(5, 10, 20, 1) 100%), radial-gradient(circle at 20% 18%, ${criticalRim} 0%, transparent 45%)`,
        slabBg: '#091224',
        slabBorder: 'transparent',
        slabWash:
          'radial-gradient(circle at 50% 50%, rgba(34, 211, 238, 0.12) 0%, rgba(15, 23, 42, 0.22) 56%, rgba(2, 6, 23, 0.45) 100%)',
        slabRimShadow: 'none',
        umbraColor: 'rgba(2, 6, 23, 0.64)',
        penumbraColor: 'rgba(8, 145, 178, 0.28)',
        towerUmbraColor: 'rgba(2, 6, 23, 0.74)',
        isDarkScene: true,
        isLowLight: true,
        trackGlowOpacity: 0.58,
        trackGlowColor: '#22D3EE',
        trackCoreColor: '#A5F3FC',
        trackBedColor: '#0E7490',
        trackSleeperColor: '#164E63',
        trackRailColor: '#67E8F9',
        sunAzimuthOffsetDeg,
        sunLengthScale: 1.24,
      },
    };
  }

  if (phase === 'dusk') {
    return {
      phase,
      lighting: {
        swatchColor: '#F59E0B',
        viewportBg: '#1D192B',
        viewportOverlay:
          'radial-gradient(circle at 18% 22%, rgba(251, 146, 60, 0.24) 0%, rgba(168, 85, 247, 0.1) 38%, rgba(24, 24, 38, 0.92) 78%, rgba(15, 18, 32, 1) 100%)',
        slabBg: '#1F1D2E',
        slabBorder: 'transparent',
        slabWash:
          'radial-gradient(ellipse at 20% 20%, rgba(251, 191, 36, 0.18) 0%, rgba(34, 211, 238, 0.08) 48%, rgba(15, 23, 42, 0.34) 100%)',
        slabRimShadow: 'none',
        umbraColor: 'rgba(10, 8, 24, 0.52)',
        penumbraColor: 'rgba(217, 119, 6, 0.2)',
        towerUmbraColor: 'rgba(10, 8, 24, 0.6)',
        isDarkScene: true,
        isLowLight: true,
        trackGlowOpacity: 0.36,
        trackGlowColor: '#22D3EE',
        trackCoreColor: '#CFFAFE',
        trackBedColor: '#155E75',
        trackSleeperColor: '#475569',
        trackRailColor: '#67E8F9',
        sunAzimuthOffsetDeg,
        sunLengthScale: 1.32,
      },
    };
  }

  if (phase === 'dawn') {
    return {
      phase,
      lighting: {
        ...base,
        swatchColor: '#F97316',
        viewportBg: '#ECE6E3',
        viewportOverlay:
          'radial-gradient(circle at 82% 20%, rgba(251, 146, 60, 0.2) 0%, rgba(253, 186, 116, 0.12) 36%, rgba(235, 228, 225, 0.92) 76%, rgba(224, 216, 214, 1) 100%)',
        slabBg: '#ECE6E3',
        slabBorder: 'transparent',
        slabWash:
          'radial-gradient(ellipse at 80% 20%, rgba(254, 215, 170, 0.28) 0%, rgba(254, 205, 211, 0.14) 45%, rgba(120, 53, 15, 0.03) 100%)',
        isDarkScene: false,
        isLowLight: false,
        trackGlowOpacity: 0.12,
        trackGlowColor: '#06B6D4',
        trackCoreColor: '#EDE8DC',
        trackBedColor: '#475569',
        trackSleeperColor: '#64748B',
        trackRailColor: '#94A3B8',
        sunAzimuthOffsetDeg,
        sunLengthScale: 1.28,
      },
    };
  }

  return {
    phase,
    lighting: {
      ...base,
      isDarkScene: false,
      isLowLight: false,
      trackGlowOpacity: 0,
      trackGlowColor: '#06B6D4',
      trackCoreColor: '#EDE8DC',
      trackBedColor: '#475569',
      trackSleeperColor: '#64748B',
      trackRailColor: '#94A3B8',
      sunAzimuthOffsetDeg,
      sunLengthScale: 0.92,
    },
  };
}

