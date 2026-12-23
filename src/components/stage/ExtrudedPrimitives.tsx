import React, { useEffect, useRef } from 'react';
import { MoleVariant } from '../../types/fde';
import { MoleCharacterSvg } from '../MoleCharacterSvg';

export interface CartRuntimeSpec {
  key: string;
  p0: { x: number; y: number };
  ctrl: { x: number; y: number };
  p1: { x: number; y: number };
  cycleDur: number;
  beginOffsetSec: number;
  createdAt?: number;
  scale: number;
  express: boolean;
  driverVariant: MoleVariant;
  highlighted: boolean;
}

export interface CartDomHandle {
  root: HTMLDivElement | null;
  loaded: HTMLDivElement | null;
  empty: HTMLDivElement | null;
  driver: HTMLDivElement | null;
  lastVisible?: boolean;
  lastOutbound?: boolean;
  lastDriverRot?: string;
}

export interface ExtrudedBoxProps {
  width: number;
  depth: number;
  height: number;
  baseZ?: number;
  topColor: string;
  southColor: string;
  eastColor: string;
  northColor?: string;
  westColor?: string;
  borderColor?: string;
  sideBackgroundImage?: string;
  animated?: boolean;
  className?: string;
  children?: React.ReactNode;
}

const FACE_TRANSITION =
  'transform 380ms cubic-bezier(0.16, 1, 0.3, 1), height 380ms cubic-bezier(0.16, 1, 0.3, 1), width 380ms cubic-bezier(0.16, 1, 0.3, 1), background-color 280ms ease';

export const ExtrudedBox = React.memo(function ExtrudedBox({
  width,
  depth,
  height,
  baseZ = 0,
  topColor,
  southColor,
  eastColor,
  northColor,
  westColor,
  borderColor = 'rgba(15, 23, 42, 0.16)',
  sideBackgroundImage,
  animated = false,
  className = '',
  children,
}: ExtrudedBoxProps) {
  const safeHeight = Math.max(2, height);
  const transition = animated ? FACE_TRANSITION : undefined;
  return (
    <div
      className={`pointer-events-none ${className}`}
      style={{
        position: 'absolute',
        width: `${width}px`,
        height: `${depth}px`,
        transformStyle: 'preserve-3d',
      }}
    >
      <div
        style={{
          position: 'absolute',
          inset: 0,
          backgroundColor: topColor,
          border: `1px solid ${borderColor}`,
          transform: `translateZ(${baseZ + safeHeight}px)`,
          transition: animated
            ? 'transform 380ms cubic-bezier(0.16, 1, 0.3, 1), background-color 280ms ease'
            : undefined,
        }}
      >
        {children}
      </div>

      <div
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          width: `${width}px`,
          height: `${safeHeight}px`,
          backgroundColor: southColor,
          backgroundImage: sideBackgroundImage,
          border: `1px solid ${borderColor}`,
          transformOrigin: '0 0',
          transform: `translate3d(0, ${depth}px, ${baseZ + safeHeight}px) rotateX(-90deg)`,
          transition,
        }}
      />

      <div
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          width: `${width}px`,
          height: `${safeHeight}px`,
          backgroundColor: northColor ?? southColor,
          backgroundImage: sideBackgroundImage,
          border: `1px solid ${borderColor}`,
          transformOrigin: '0 0',
          transform: `translate3d(0, 0, ${baseZ + safeHeight}px) rotateX(-90deg)`,
          transition,
        }}
      />

      <div
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          width: `${safeHeight}px`,
          height: `${depth}px`,
          backgroundColor: eastColor,
          backgroundImage: sideBackgroundImage,
          border: `1px solid ${borderColor}`,
          transformOrigin: '0 0',
          transform: `translate3d(${width}px, 0, ${baseZ + safeHeight}px) rotateY(90deg)`,
          transition,
        }}
      />

      <div
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          width: `${safeHeight}px`,
          height: `${depth}px`,
          backgroundColor: westColor ?? eastColor,
          backgroundImage: sideBackgroundImage,
          border: `1px solid ${borderColor}`,
          transformOrigin: '0 0',
          transform: `translate3d(0, 0, ${baseZ + safeHeight}px) rotateY(90deg)`,
          transition,
        }}
      />
    </div>
  );
});

interface ExtrudedMinecart3DProps {
  cartKey: string;
  driverVariant: MoleVariant;
  express: boolean;
  isLowLight?: boolean;
  onBindHandle: (key: string, handle: CartDomHandle | null) => void;
}

const WHEEL_OFFSETS = [
  { left: 4, top: -2 },
  { left: 22, top: -2 },
  { left: 4, top: 19 },
  { left: 22, top: 19 },
] as const;

export const ExtrudedMinecart3D = React.memo(function ExtrudedMinecart3D({
  cartKey,
  driverVariant,
  express,
  isLowLight = false,
  onBindHandle,
}: ExtrudedMinecart3DProps) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const loadedRef = useRef<HTMLDivElement | null>(null);
  const emptyRef = useRef<HTMLDivElement | null>(null);
  const driverRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    onBindHandle(cartKey, {
      root: rootRef.current,
      loaded: loadedRef.current,
      empty: emptyRef.current,
      driver: driverRef.current,
    });
    return () => {
      onBindHandle(cartKey, null);
    };
  }, [cartKey, onBindHandle]);

  return (
    <div
      ref={rootRef}
      className="pointer-events-none"
      style={{
        position: 'absolute',
        left: 0,
        top: 0,
        width: '0px',
        height: '0px',
        opacity: 0,
        transformStyle: 'preserve-3d',
        zIndex: express ? 48 : 34,
        willChange: 'transform, opacity',
      }}
    >
      <div
        style={{
          position: 'absolute',
          left: '-17px',
          top: '-10px',
          width: '34px',
          height: '20px',
          transformStyle: 'preserve-3d',
        }}
      >
        {express && (
          <div
            className="absolute -inset-2.5 rounded-full border-2 border-cyan-400"
            style={{
              backgroundColor: 'rgba(34, 211, 238, 0.24)',
              boxShadow: '0 0 12px rgba(6, 182, 212, 0.45)',
              transform: 'translateZ(1px)',
            }}
          />
        )}

        {/* Lightweight Ground Shadow (no filter: blur) */}
        <div
          className="absolute -inset-0.5 rounded-md"
          style={{
            backgroundColor: 'rgba(15, 23, 42, 0.28)',
            transform: 'translate3d(3px, 4px, 0px)',
          }}
        />

        {/* Forward Headlamp Beam */}
        <div
          style={{
            position: 'absolute',
            left: '31px',
            top: isLowLight ? '-8px' : '-3px',
            width: isLowLight ? '48px' : '30px',
            height: isLowLight ? '36px' : '26px',
            background: express
              ? 'linear-gradient(to right, rgba(103, 232, 249, 0.72), rgba(103, 232, 249, 0))'
              : isLowLight
              ? 'linear-gradient(to right, rgba(254, 240, 138, 0.78), rgba(253, 224, 71, 0.16) 58%, rgba(253, 224, 71, 0))'
              : 'linear-gradient(to right, rgba(253, 224, 71, 0.44), rgba(253, 224, 71, 0))',
            clipPath: 'polygon(0 32%, 100% 0%, 100% 100%, 0 68%)',
            transform: 'translateZ(3px)',
          }}
        />

        {/* 4 Rail Wheels (lightweight extruded vertical flanges instead of 20 full 5-face faces) */}
        {WHEEL_OFFSETS.map((wheel, wIdx) => (
          <div
            key={wIdx}
            style={{
              position: 'absolute',
              left: `${wheel.left}px`,
              top: `${wheel.top}px`,
              width: '8px',
              height: '5px',
              backgroundColor: '#1E293B',
              border: '1px solid #475569',
              transformOrigin: '0 0',
              transform: 'translateZ(5px) rotateX(-90deg)',
            }}
          />
        ))}

        {/* Chassis */}
        <ExtrudedBox
          width={34}
          depth={18}
          height={4}
          baseZ={3}
          topColor="#475569"
          southColor="#334155"
          eastColor="#1E293B"
          borderColor="rgba(15, 23, 42, 0.65)"
        />

        {/* Main 2.5D Ore Hopper Body */}
        <div
          style={{
            position: 'absolute',
            left: '1px',
            top: '1px',
            width: '32px',
            height: '18px',
            transformStyle: 'preserve-3d',
          }}
        >
          <ExtrudedBox
            width={32}
            depth={18}
            height={10}
            baseZ={7}
            topColor="#92400E"
            southColor="#B45309"
            northColor="#78350F"
            eastColor="#475569"
            westColor="#78350F"
            borderColor="rgba(28, 25, 23, 0.7)"
            sideBackgroundImage="repeating-linear-gradient(to right, transparent, transparent 7px, rgba(30, 41, 59, 0.45) 7px, rgba(30, 41, 59, 0.45) 9.5px)"
          >
            <div className="w-full h-full p-[2px] flex items-center">
              <div className="w-full h-full bg-slate-900 rounded-[2px] border border-amber-950/80 relative overflow-hidden">
                <div className="absolute left-[11px] top-0 bottom-0 w-[2px] bg-amber-600/85" />
                <div
                  ref={emptyRef}
                  className="absolute left-[13px] right-[1px] top-[1px] bottom-[1px] bg-slate-700/90 flex justify-evenly items-stretch"
                  style={{ display: 'none' }}
                >
                  <span className="w-[1.5px] h-full bg-slate-900/80" />
                  <span className="w-[1.5px] h-full bg-slate-900/80" />
                  <span className="w-[1.5px] h-full bg-slate-900/80" />
                </div>
              </div>
            </div>
          </ExtrudedBox>
        </div>

        {/* Front Headlamp Plate */}
        <div
          style={{
            position: 'absolute',
            left: '33px',
            top: '3px',
            width: '6px',
            height: '14px',
            backgroundColor: '#FEF08A',
            border: '1px solid rgba(15, 23, 42, 0.55)',
            transformOrigin: '0 0',
            transform: 'translateZ(12px) rotateY(90deg)',
          }}
        />

        {/* Loaded Crystal Cargo (visible outbound) */}
        <div
          ref={loadedRef}
          style={{
            position: 'absolute',
            left: '15px',
            top: '2px',
            width: '16px',
            height: '16px',
            transformStyle: 'preserve-3d',
          }}
        >
          <div
            className="absolute -inset-1 rounded-full"
            style={{
              background: isLowLight
                ? 'radial-gradient(circle, rgba(34, 211, 238, 0.78) 0%, rgba(34, 211, 238, 0) 72%)'
                : 'radial-gradient(circle, rgba(34, 211, 238, 0.45) 0%, rgba(34, 211, 238, 0) 72%)',
              transform: 'translateZ(17px)',
            }}
          />
          <div
            style={{
              position: 'absolute',
              left: '4px',
              top: '3px',
              width: '9px',
              height: '9px',
              transformStyle: 'preserve-3d',
            }}
          >
            <ExtrudedBox
              width={9}
              depth={9}
              height={17}
              baseZ={14}
              topColor="#ECFEFF"
              southColor="#06B6D4"
              eastColor="#0E7490"
              borderColor="rgba(255, 255, 255, 0.72)"
            />
          </div>
          <div
            style={{
              position: 'absolute',
              left: '8px',
              top: '8px',
              width: '7px',
              height: '7px',
              transformStyle: 'preserve-3d',
            }}
          >
            <ExtrudedBox
              width={7}
              depth={7}
              height={12}
              baseZ={14}
              topColor="#A5F3FC"
              southColor="#22D3EE"
              eastColor="#0891B2"
              borderColor="rgba(255, 255, 255, 0.65)"
            />
          </div>
        </div>

        {/* Driver Mole (static dig pose for fast 60fps cart transform) */}
        <div
          ref={driverRef}
          className="pointer-events-none"
          style={{
            position: 'absolute',
            left: '9px',
            top: '10px',
            transform: 'translate3d(-50%, -82%, 17px)',
          }}
        >
          <MoleCharacterSvg
            variant={driverVariant}
            status="nominal"
            size={30}
            animated={false}
          />
        </div>
      </div>
    </div>
  );
});
