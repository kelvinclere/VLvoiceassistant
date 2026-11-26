import React, { useId } from 'react';

interface MortarProps {
    id: string;
    fullness: number;
    petalLevel?: number;
    grindLevel: number;
    isReceiving?: boolean;
    receivingStatus?: 'valid' | 'invalid';
    showPart?: 'back' | 'front' | 'both';
    pouringProgress?: number;
    rotation?: number;
    targetDistance?: number;
}

import LiquidStream from '../../lab-simulation/components/LiquidStream';

const Mortar: React.FC<MortarProps> = ({ 
    id, fullness, petalLevel, grindLevel, isReceiving, receivingStatus, showPart = 'both', pouringProgress = 0, rotation = 0, targetDistance = 150
}) => {
    const uniqueId = useId().replace(/:/g, '-');
    const svgId = `mortar-${id}-${uniqueId}`;

    // Dynamic color based on grindLevel (pigment extraction) and fullness (dilution)
    const getLiquidColor = () => {
        const pigmentOpacity = grindLevel / 100;
        if (pigmentOpacity === 0) return 'rgba(56, 189, 248, 0.4)'; // Pure water

        // Base pink extract color [219, 39, 119]
        const dilutionFactor = Math.min(1, (fullness || 0) / 20);
        
        // Blend towards a lighter pinkish-white as it dilutes
        const r = Math.round(219 + (255 - 219) * dilutionFactor * 0.7);
        const g = Math.round(39 + (180 - 39) * dilutionFactor * 0.8);
        const b = Math.round(119 + (220 - 119) * dilutionFactor * 0.6);
        const alpha = Math.max(0.4, pigmentOpacity * 0.9 * (1 - dilutionFactor * 0.4));

        return `rgba(${r}, ${g}, ${b}, ${alpha})`;
    };

    const liquidColor = getLiquidColor();
    
    return (
        <div
            className="relative"
            style={{
                width: '8.75rem',
                height: '8.75rem',
                minWidth: '8.75rem',
                minHeight: '8.75rem',
                aspectRatio: '1 / 1',
                flex: '0 0 8.75rem'
            }}
        >
            {/* Mortar Shadow - Only show in 'both' or 'back' mode and if not an overlay handle */}
            {showPart !== 'front' && (
                <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-[8.5rem] h-[1.5rem] bg-black/15 blur-xl rounded-full" />
            )}

            <svg
                viewBox="0 0 140 140"
                preserveAspectRatio="xMidYMid meet"
                className="block w-full h-full"
                style={{ transform: 'scale(0.9)', transformOrigin: 'center center', aspectRatio: '1 / 1' }}
            >
                <defs>
                    <linearGradient id={`mortarBodyGrad-${svgId}`} x1="0%" y1="0%" x2="0%" y2="100%">
                        <stop offset="0%" stopColor="#f8fafc" />
                        <stop offset="100%" stopColor="#e2e8f0" />
                    </linearGradient>
                    <radialGradient id={`bowlInnerGrad-${svgId}`} cx="50%" cy="20%" r="80%">
                        <stop offset="0%" stopColor="#64748b" />
                        <stop offset="60%" stopColor="#334155" />
                        <stop offset="100%" stopColor="#1e293b" />
                    </radialGradient>
                    <linearGradient id={`pasteGrad-${svgId}`} x1="0%" y1="0%" x2="0%" y2="100%">
                        <stop offset="0%" stopColor="#881337" />
                        <stop offset="100%" stopColor="#4c0519" />
                    </linearGradient>
                    <clipPath id={`innerClip-${svgId}`}>
                        <ellipse cx="70" cy="35" rx="55" ry="16" />
                    </clipPath>
                    <filter id={`petalBlur-${svgId}`}>
                        <feGaussianBlur stdDeviation="0.4" />
                    </filter>
                    <linearGradient id={`rimShine-${svgId}`} x1="0%" y1="0%" x2="100%" y2="0%">
                        <stop offset="0%" stopColor="rgba(255,255,255,0)" />
                        <stop offset="50%" stopColor="rgba(255,255,255,0.4)" />
                        <stop offset="100%" stopColor="rgba(255,255,255,0)" />
                    </linearGradient>
                    <symbol id={`shriveledPetalMortar-${svgId}`} viewBox="-2 -4 16 18">
                        <path 
                            d="M0 0 L3 -2 L5 0 L8 -3 L11 1 L14 -1 L12 5 L15 8 L11 12 L7 10 L4 13 L0 10 L-3 7 L0 3 Z" 
                        />
                        <path d="M4 4 L8 8 M2 6 L5 10" fill="none" stroke="rgba(0,0,0,0.6)" strokeWidth="0.7" />
                    </symbol>
                </defs>

                {(showPart === 'back' || showPart === 'both') && (
                    <g>
                        <path 
                            d="M5 35 C5 125, 135 125, 135 35 C135 15, 5 15, 5 35 Z" 
                            fill={`url(#mortarBodyGrad-${svgId})`} 
                        />

                        {isReceiving && (
                            <path 
                                d="M5 35 C5 125, 135 125, 135 35 C135 15, 5 15, 5 35 Z" 
                                fill="none"
                                stroke={receivingStatus === 'valid' ? '#10b981' : '#f43f5e'} 
                                strokeWidth="4"
                                className="animate-pulse"
                                style={{ filter: `drop-shadow(0 0 8px ${receivingStatus === 'valid' ? 'rgba(16, 185, 129, 0.6)' : 'rgba(244, 63, 94, 0.6)'})` }}
                            />
                        )}

                        <g clipPath={`url(#innerClip-${svgId})`}>
                            <rect x="0" y="0" width="140" height="140" fill={`url(#bowlInnerGrad-${svgId})`} />
                            <ellipse cx="70" cy="30" rx="60" ry="10" fill="black" opacity="0.3" />
                            
                            <g transform="translate(0, 8)">
                                {(petalLevel || 0) > 0 && (
                                    <g filter={`url(#petalBlur-${svgId})`}>
                                        <g opacity={Math.max(0, 1 - (grindLevel / 80))}>
                                            <use href={`#shriveledPetalMortar-${svgId}`} x="30" y="35" width="18" height="20" fill="#2d060e" transform="rotate(15 30 35)" />
                                            <use href={`#shriveledPetalMortar-${svgId}`} x="85" y="35" width="18" height="20" fill="#701a28" transform="rotate(45 85 35)" />
                                            <use href={`#shriveledPetalMortar-${svgId}`} x="40" y="28" width="18" height="20" fill="#881337" transform="rotate(110 40 28)" />
                                            <use href={`#shriveledPetalMortar-${svgId}`} x="75" y="28" width="18" height="20" fill="#4c0519" transform="rotate(-40 75 28)" />
                                            <use href={`#shriveledPetalMortar-${svgId}`} x="55" y="14" width="22" height="24" fill="#f43f5e" transform="rotate(5 55 14)" />
                                            <use href={`#shriveledPetalMortar-${svgId}`} x="48" y="18" width="20" height="22" fill="#9f1239" transform="rotate(180 48 18)" />
                                        </g>

                                        {grindLevel > 10 && (
                                            <g opacity={Math.min(1, (grindLevel - 10) / 40)}>
                                                <ellipse 
                                                    cx="70" cy="42" 
                                                    rx={48 * ((petalLevel || 0) / 100)} 
                                                    ry={14 * ((petalLevel || 0) / 100)} 
                                                    fill={`url(#pasteGrad-${svgId})`} 
                                                />
                                                <path d="M35 40 Q70 50, 105 40 Q70 42, 35 40" fill="#4c0519" opacity="0.6" />
                                                <path d="M45 35 Q70 38, 95 35" fill="none" stroke="#f43f5e" strokeWidth="2" strokeLinecap="round" opacity="0.3" />
                                            </g>
                                        )}
                                    </g>
                                )}

                                {fullness > 0 && (
                                    <ellipse 
                                        cx="70" cy={44 - (Math.min(fullness, 24) / 20) * 4} 
                                        rx={52 + (Math.min(fullness, 24) / 20) * 4} 
                                        ry={13 + (Math.min(fullness, 24) / 20) * 3} 
                                        fill={liquidColor} 
                                        opacity={Math.min(0.92, 0.48 + fullness / 120)}
                                    />
                                )}
                            </g>
                        </g>
                    </g>
                )}

                {(showPart === 'front' || showPart === 'both') && (
                    <g>
                        <path 
                            d="M5 35 C5 125, 135 125, 135 35 C135 53, 5 53, 5 35 Z" 
                            fill={`url(#mortarBodyGrad-${svgId})`}
                        />
                        <ellipse cx="70" cy="35" rx="60" ry="18" fill={`url(#rimShine-${svgId})`} />
                        <ellipse cx="70" cy="35" rx="55" ry="16" fill="transparent" stroke="#cbd5e1" strokeWidth="0.5" />

                        {grindLevel >= 100 && fullness > 0 && (
                            <g className="pointer-events-none">
                                <circle cx="5" cy="35" r="5" fill="rgba(37,99,235,0.08)" stroke="rgba(255,255,255,0.18)" strokeWidth="1.5" />
                                <circle cx="135" cy="35" r="5" fill="rgba(37,99,235,0.08)" stroke="rgba(255,255,255,0.18)" strokeWidth="1.5" />
                                <circle cx="5" cy="35" r="8" fill="none" stroke="rgba(37,99,235,0.1)" strokeWidth="1.5" opacity="0.12" />
                                <circle cx="135" cy="35" r="8" fill="none" stroke="rgba(37,99,235,0.1)" strokeWidth="1.5" opacity="0.12" />
                            </g>
                        )}

                        {isReceiving && (
                            <ellipse 
                                cx="70" cy="35" rx="62" ry="22" 
                                fill="transparent" 
                                stroke={receivingStatus === 'valid' ? '#10b981' : '#f43f5e'} 
                                strokeWidth="4"
                                className="animate-pulse"
                            />
                        )}
                    </g>
                )}
            </svg>

            {/* Liquid Stream (Only when pouring and in back or both mode to avoid duplication) */}
            {pouringProgress > 0 && (showPart === 'back' || showPart === 'both') && (
                <div 
                    className="absolute pointer-events-none z-[15]"
                    style={{
                        // Coordinates based on local rim pour-points: Left (5, 35) or Right (135, 35)
                        // (5/140 * 8.75rem = 0.3125rem), (135/140 * 8.75rem = 8.4375rem)
                        left: rotation > 0 ? '8.4375rem' : '0.3125rem', 
                        top: '2.1875rem',
                        transform: `rotate(${-rotation}deg)`, 
                        transformOrigin: 'top center'
                    }}
                >
                    <LiquidStream 
                        color={liquidColor} 
                        height={targetDistance / 15.2} 
                        width={6} 
                    />
                </div>
            )}
        </div>
    );
};

export default Mortar;
