import React, { useId } from 'react';
import LiquidStream from '../../lab-simulation/components/LiquidStream';

interface WashBottleProps {
    fullness: number;
    label?: string;
    isReceiving?: boolean;
    receivingStatus?: 'valid' | 'invalid';
    pouringProgress?: number;
    rotation?: number;
    targetDistance?: number;
    streamAngle?: number;
    isSqueezed?: boolean;
    onClick?: (event: React.MouseEvent) => void;
    onPointerDown?: (event: React.PointerEvent) => void;
    onPointerMove?: (event: React.PointerEvent) => void;
    onPointerUp?: (event: React.PointerEvent) => void;
    onPointerLeave?: (event: React.PointerEvent) => void;
}

const WashBottle: React.FC<WashBottleProps> = ({
    fullness,
    isReceiving,
    receivingStatus,
    pouringProgress = 0,
    rotation = 0,
    targetDistance = 150,
    streamAngle = 0,
    isSqueezed = false,
    onClick,
    onPointerDown,
    onPointerMove,
    onPointerUp,
    onPointerLeave
}) => {
    const uniqueId = useId().replace(/:/g, '-');
    const liquidColor = 'rgba(18, 103, 248, 0.58)';
    const streamColor = '#1267f8';
    const displayFullness = fullness;

    return (
        <div
            className="relative"
            onClick={onClick}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            onPointerLeave={onPointerLeave}
            style={{
                width: '6.9rem',
                height: '11.2rem',
                zIndex: isReceiving ? 1100 : undefined,
                transform: isSqueezed ? 'scaleX(0.94)' : undefined,
                transformOrigin: 'center bottom',
                transition: 'transform 120ms ease-out'
            }}
        >
            <svg viewBox="0 0 150 230" className="h-full w-full overflow-visible">
                <defs>
                    <linearGradient id={`washBottleBody-${uniqueId}`} x1="0%" x2="100%">
                        <stop offset="0%" stopColor="rgba(100,116,139,0.36)" />
                        <stop offset="10%" stopColor="rgba(255,255,255,0.78)" />
                        <stop offset="28%" stopColor="rgba(226,232,240,0.38)" />
                        <stop offset="50%" stopColor="rgba(248,250,252,0.56)" />
                        <stop offset="74%" stopColor="rgba(226,232,240,0.34)" />
                        <stop offset="90%" stopColor="rgba(255,255,255,0.78)" />
                        <stop offset="100%" stopColor="rgba(100,116,139,0.32)" />
                    </linearGradient>
                    <linearGradient id={`washBottleCap-${uniqueId}`} x1="0%" x2="100%">
                        <stop offset="0%" stopColor="#0754df" />
                        <stop offset="48%" stopColor="#2b86ff" />
                        <stop offset="100%" stopColor="#0648bf" />
                    </linearGradient>
                    <clipPath id={`washBottleClip-${uniqueId}`}>
                        <path d="M38 94 C38 80 48 72 62 72 H88 C102 72 112 80 112 94 V196 C112 215 100 224 75 224 C50 224 38 215 38 196 Z" />
                    </clipPath>
                </defs>

                <path
                    d="M83 55 V22 C83 8 72 3 62 8 C50 14 37 30 23 51"
                    fill="none"
                    stroke="#1267f8"
                    strokeWidth="12"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                />
                <path
                    d="M23 51 L11 68"
                    fill="none"
                    stroke="#1267f8"
                    strokeWidth="7.5"
                    strokeLinecap="round"
                />
                <path
                    d="M83 55 V22 C83 8 72 3 62 8 C50 14 37 30 23 51"
                    fill="none"
                    stroke="rgba(96,165,250,0.82)"
                    strokeWidth="4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                />
                <path
                    d="M75 56 V83"
                    fill="none"
                    stroke="#1267f8"
                    strokeWidth="10"
                    strokeLinecap="round"
                />

                <path
                    d="M38 94 C38 80 48 72 62 72 H88 C102 72 112 80 112 94 V196 C112 215 100 224 75 224 C50 224 38 215 38 196 Z"
                    fill={`url(#washBottleBody-${uniqueId})`}
                    stroke="rgba(71,85,105,0.34)"
                    strokeWidth="2"
                />

                {displayFullness > 0 && (
                    <g clipPath={`url(#washBottleClip-${uniqueId})`}>
                        <rect
                            x="-500"
                            y={92 + (1 - displayFullness / 100) * 124}
                            width="1000"
                            height="360"
                            fill={liquidColor}
                            opacity="0.72"
                        />
                    </g>
                )}

                <path d="M57 76 V64 H93 V76" fill="rgba(219,234,254,0.52)" stroke="rgba(71,85,105,0.25)" strokeWidth="1.2" />
                <rect x="44" y="58" width="62" height="30" rx="3.5" fill={`url(#washBottleCap-${uniqueId})`} stroke="rgba(15,23,42,0.42)" strokeWidth="1.6" />
                {[49, 54, 59, 64, 69, 74, 79, 84, 89, 94, 99, 104].map(x => (
                    <line key={x} x1={x} y1="61" x2={x} y2="86" stroke="rgba(255,255,255,0.2)" strokeWidth="1" />
                ))}
                <path d="M48 62 H102" stroke="rgba(255,255,255,0.48)" strokeWidth="2" strokeLinecap="round" />
                <path d="M44 88 H106" stroke="rgba(15,23,42,0.32)" strokeWidth="2" strokeLinecap="round" />

                <path d="M75 76 V205" fill="none" stroke="rgba(100,116,139,0.22)" strokeWidth="8" strokeLinecap="round" />
                <path d="M78 76 V205" fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth="2" strokeLinecap="round" />
                <path d="M48 101 C59 94 91 94 102 101" fill="none" stroke="rgba(255,255,255,0.68)" strokeWidth="3" strokeLinecap="round" />
                <path d="M48 111 V190" fill="none" stroke="rgba(255,255,255,0.42)" strokeWidth="3" strokeLinecap="round" />
                <path d="M102 111 V190" fill="none" stroke="rgba(15,23,42,0.08)" strokeWidth="3" strokeLinecap="round" />
                <path d="M50 210 C63 216 87 216 100 210" fill="none" stroke="rgba(15,23,42,0.12)" strokeWidth="2" strokeLinecap="round" />

                {isReceiving && (
                    <path
                        d="M38 94 C38 80 48 72 62 72 H88 C102 72 112 80 112 94 V196 C112 215 100 224 75 224 C50 224 38 215 38 196 Z"
                        fill="none"
                        stroke={receivingStatus === 'valid' ? '#10b981' : '#f43f5e'}
                        strokeWidth="4"
                        className="animate-pulse"
                    />
                )}
            </svg>

            {pouringProgress > 0 && (
                <div
                    className="pointer-events-none absolute z-50"
                    style={{
                        left: '0.5rem',
                        top: '3.31rem',
                        transform: `rotate(${streamAngle - rotation}deg)`,
                        transformOrigin: 'top center'
                    }}
                >
                    <LiquidStream
                        color={streamColor}
                        height={targetDistance / 15.2}
                        width={3}
                        style={{
                            opacity: 0.88,
                            maskImage: 'linear-gradient(to bottom, black 0%, black 84%, transparent 100%)',
                            WebkitMaskImage: 'linear-gradient(to bottom, black 0%, black 84%, transparent 100%)'
                        }}
                    />
                </div>
            )}
        </div>
    );
};

export default WashBottle;
