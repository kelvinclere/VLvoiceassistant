import React, { useId } from 'react';

interface BeakerProps {
    id: string;
    fullness: number;
    label?: string;
    isReceiving?: boolean;
    receivingStatus?: 'valid' | 'invalid';
    hasIndicator?: boolean;
    chemicalType?: 'acid' | 'base' | 'neutral' | 'indicator';
    pouringProgress?: number;
    rotation?: number;
    targetDistance?: number;
    isOverflowing?: boolean;
    isFillingFromFaucet?: boolean;
    isAggressiveOverflowing?: boolean;
    onDoubleClick?: (event: React.MouseEvent) => void;
}

import LiquidStream from '../../lab-simulation/components/LiquidStream';

const Beaker: React.FC<BeakerProps> = ({ 
    id, fullness, label, isReceiving, receivingStatus, hasIndicator, chemicalType, pouringProgress = 0, rotation = 0, targetDistance = 150, isOverflowing = false, isFillingFromFaucet = false, isAggressiveOverflowing = false, onDoubleClick
}) => {
    const uniqueId = useId().replace(/:/g, '-');
    const isWaterBeaker = id.includes('beaker-water') || label === 'Water';
    const isWaterContent = isWaterBeaker || /water/i.test(label || '');
    const widthRem = '7.5rem';
    const heightRem = '7rem';
    const calibrationValues = isWaterBeaker ? [250, 200, 150, 100, 50] : [100, 80, 60, 40, 20];
    const waterColor = 'rgba(37, 150, 235, 0.72)';
    
    const getLiquidColor = () => {
        if (isFillingFromFaucet) return waterColor;

        // If has indicator, use reaction colors
        if (hasIndicator || label === 'Hibiscus Extract') {
            if (chemicalType === 'acid') return '#ff0000'; // Vivid Red for Acids
            if (chemicalType === 'base') return '#a3e635'; // Yellow-Green for Bases
            return '#db2777'; // Pink for Neutral/Extract
        }

        if (isWaterContent) return waterColor;
        if (!label) return 'rgba(255, 255, 255, 0.3)';
        switch (label) {
            case 'Hibiscus Extract': return '#db2777'; // Pink
            default: return 'rgba(255, 255, 255, 0.3)';
        }
    };
    const liquidColor = getLiquidColor();

    // Use stagnant fullness during pour animation to avoid the "magic refilling" look.
    // While tilted and pouring, we keep the liquid visual at the spout level.
    const isTiltedAndPouring = rotation !== 0 && pouringProgress > 0;
    const displayFullness = isTiltedAndPouring ? 100 : fullness;
    const visualFullness = isWaterBeaker && displayFullness > 0
        ? Math.max(displayFullness, 7)
        : displayFullness;

    return (
        <div 
            className="relative" 
            onDoubleClick={onDoubleClick}
            style={{ 
                width: widthRem,
                height: heightRem,
                zIndex: isReceiving ? 1100 : undefined // Ensure it stays above mortar
            }}
        >
            <svg viewBox="0 0 120 112" className="w-full h-full overflow-visible">
                <defs>
                    <linearGradient id={`beakerGlass-${uniqueId}`} x1="0%" y1="0%" x2="100%" y2="0%">
                        <stop offset="0%" stopColor="rgba(15,23,42,0.18)" />
                        <stop offset="8%" stopColor="rgba(255,255,255,0.72)" />
                        <stop offset="22%" stopColor="rgba(226,232,240,0.16)" />
                        <stop offset="50%" stopColor="rgba(255,255,255,0.24)" />
                        <stop offset="82%" stopColor="rgba(226,232,240,0.16)" />
                        <stop offset="94%" stopColor="rgba(255,255,255,0.68)" />
                        <stop offset="100%" stopColor="rgba(15,23,42,0.2)" />
                    </linearGradient>
                    <linearGradient id={`beakerEdge-${uniqueId}`} x1="0%" x2="100%">
                        <stop offset="0%" stopColor="rgba(2,6,23,0.9)" />
                        <stop offset="14%" stopColor="rgba(71,85,105,0.5)" />
                        <stop offset="50%" stopColor="rgba(15,23,42,0.42)" />
                        <stop offset="86%" stopColor="rgba(71,85,105,0.5)" />
                        <stop offset="100%" stopColor="rgba(2,6,23,0.9)" />
                    </linearGradient>
                    <clipPath id={`beakerBodyClip-${uniqueId}`}>
                        <path d="M22 17 L22 88 Q22 103, 35 105 L85 105 Q98 103, 98 88 L98 17 Z" />
                    </clipPath>
                </defs>

                {/* Glass body */}
                <path 
                    d="M22 17 L22 88 Q22 103, 35 105 L85 105 Q98 103, 98 88 L98 17"
                    fill={`url(#beakerGlass-${uniqueId})`}
                    stroke={`url(#beakerEdge-${uniqueId})`}
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                />

                {/* Spout and rolled lip */}
                <path d="M22 17 C17 12, 13 11, 10 15 C14 15, 18 18, 22 21" fill="none" stroke="rgba(2,6,23,0.86)" strokeWidth="2" strokeLinecap="round" />
                <ellipse cx="60" cy="16" rx="44" ry="5" fill="rgba(255,255,255,0.18)" stroke="rgba(2,6,23,0.82)" strokeWidth="1.8" />
                <ellipse cx="60" cy="17" rx="36" ry="3" fill="none" stroke="rgba(15,23,42,0.55)" strokeWidth="1" />

                {/* Liquid (Horizontal/Horizon-level surface) */}
                {displayFullness > 0 && (
                    <g clipPath={`url(#beakerBodyClip-${uniqueId})`}>
                        {/* 
                            We rotate the liquid group around the SPOUT tip (10, 5).
                            This ensures that during pouring, the liquid level stays anchored to the spout.
                        */}
                        <g transform={`rotate(${-rotation}, 10, 5)`}>
                            <rect 
                                x="-500" 
                                y={17 + (1 - visualFullness/100) * 86}
                                width="1000" 
                                height="400" 
                                fill={liquidColor}
                                opacity={isWaterContent ? 0.9 : 0.72}
                            />
                            {isWaterContent && (
                                /* Blue surface line so the water level is easy to read against the scale */
                                <rect
                                    x="-500"
                                    y={17 + (1 - visualFullness/100) * 86 - 1}
                                    width="1000"
                                    height="2.2"
                                    fill="rgba(29, 78, 216, 0.85)"
                                />
                            )}
                        </g>
                    </g>
                )}

                {isFillingFromFaucet && (
                    <g opacity="0.88">
                        <path
                            d="M60 14 L60 78"
                            stroke="rgba(14,165,233,0.64)"
                            strokeWidth="3"
                            strokeLinecap="round"
                            strokeDasharray="7 7"
                        >
                            <animate attributeName="stroke-dashoffset" from="0" to="-14" dur="0.35s" repeatCount="indefinite" />
                        </path>
                        <ellipse cx="60" cy={17 + (1 - Math.max(8, displayFullness) / 100) * 86} rx="18" ry="3.5" fill="rgba(56,189,248,0.34)">
                            <animate attributeName="rx" values="12;20;12" dur="0.55s" repeatCount="indefinite" />
                            <animate attributeName="opacity" values="0.7;0.25;0.7" dur="0.55s" repeatCount="indefinite" />
                        </ellipse>
                    </g>
                )}

                {/* Bottom thickness and highlights */}
                <path d="M31 96 Q60 90, 89 96" fill="none" stroke="rgba(15,23,42,0.56)" strokeWidth="1.2" />
                <path d="M27 25 L27 86" stroke="white" strokeWidth="2.4" opacity="0.5" strokeLinecap="round" />
                <path d="M92 24 L92 86" stroke="rgba(15,23,42,0.18)" strokeWidth="2" opacity="0.65" strokeLinecap="round" />

                {/* Measurements */}
                <g stroke="rgba(15,23,42,0.76)" strokeWidth="1.6" strokeLinecap="square" fill="rgba(15,23,42,0.82)" fontFamily="'Courier New',monospace">
                    {[32, 46, 60, 74, 88].map((y, i) => (
                        <React.Fragment key={y}>
                            <line x1="58" y1={y} x2="74" y2={y} />
                            <text x="78" y={y + 3} fontSize={isWaterBeaker ? 8.5 : 10} stroke="none" fontWeight="700">
                                {calibrationValues[i]}
                            </text>
                        </React.Fragment>
                    ))}
                    {[39, 53, 67, 81].map(y => <line key={y} x1="58" y1={y} x2="68" y2={y} strokeWidth="1.2" />)}
                </g>

                {/* Receiving Indicator */}
                {isReceiving && (
                    <g style={{ filter: `drop-shadow(0 0 5px ${receivingStatus === 'valid' ? 'rgba(16, 185, 129, 0.8)' : 'rgba(244, 63, 94, 0.8)'})` }}>
                        <path 
                            d="M22 17 L22 88 Q22 103, 35 105 L85 105 Q98 103, 98 88 L98 17" 
                            fill="none"
                            stroke={receivingStatus === 'valid' ? '#10b981' : '#f43f5e'} 
                            strokeWidth="4"
                            className="animate-pulse"
                        />
                    </g>
                )}

                {label && (
                    <text 
                        x="43" y="84"
                        textAnchor="middle" 
                        fill="rgba(15,23,42,0.78)"
                        fontSize="5"
                        fontWeight="bold"
                    >
                        {label === 'Empty Beaker' ? 'Collect' : label.length > 8 ? `${label.slice(0, 8)}.` : label}
                    </text>
                )}

                {isOverflowing && (
                    <g opacity={isAggressiveOverflowing ? '0.95' : '0.82'}>
                        <path d="M24 18 C31 25, 39 25, 47 18" fill="none" stroke="rgba(56,189,248,0.78)" strokeWidth={isAggressiveOverflowing ? 5 : 3} strokeLinecap="round">
                            <animate attributeName="d" values="M24 18 C31 25, 39 25, 47 18; M24 19 C32 15, 40 26, 47 18; M24 18 C31 25, 39 25, 47 18" dur={isAggressiveOverflowing ? '0.28s' : '0.6s'} repeatCount="indefinite" />
                        </path>
                        <path d="M92 18 C84 26, 76 25, 68 18" fill="none" stroke="rgba(56,189,248,0.78)" strokeWidth={isAggressiveOverflowing ? 5 : 3} strokeLinecap="round">
                            <animate attributeName="d" values="M92 18 C84 26, 76 25, 68 18; M92 19 C83 15, 75 26, 68 18; M92 18 C84 26, 76 25, 68 18" dur={isAggressiveOverflowing ? '0.25s' : '0.55s'} repeatCount="indefinite" />
                        </path>
                        <path d="M27 21 Q23 42 29 63" fill="none" stroke="rgba(14,165,233,0.64)" strokeWidth={isAggressiveOverflowing ? 4 : 2.4} strokeLinecap="round" strokeDasharray="4 6">
                            <animate attributeName="stroke-dashoffset" from="0" to="-10" dur={isAggressiveOverflowing ? '0.2s' : '0.4s'} repeatCount="indefinite" />
                        </path>
                        <path d="M93 21 Q99 44 91 68" fill="none" stroke="rgba(14,165,233,0.64)" strokeWidth={isAggressiveOverflowing ? 4 : 2.4} strokeLinecap="round" strokeDasharray="4 6">
                            <animate attributeName="stroke-dashoffset" from="0" to="-10" dur={isAggressiveOverflowing ? '0.2s' : '0.4s'} repeatCount="indefinite" />
                        </path>
                        {isAggressiveOverflowing && (
                            <>
                                <path d="M40 18 Q37 43 43 80" fill="none" stroke="rgba(125,211,252,0.65)" strokeWidth="3" strokeLinecap="round" strokeDasharray="3 5">
                                    <animate attributeName="stroke-dashoffset" from="0" to="-8" dur="0.22s" repeatCount="indefinite" />
                                </path>
                                <path d="M78 18 Q83 45 77 82" fill="none" stroke="rgba(125,211,252,0.65)" strokeWidth="3" strokeLinecap="round" strokeDasharray="3 5">
                                    <animate attributeName="stroke-dashoffset" from="0" to="-8" dur="0.18s" repeatCount="indefinite" />
                                </path>
                            </>
                        )}
                    </g>
                )}
            </svg>

            {/* Liquid Stream (Only when pouring) */}
            {pouringProgress > 0 && (
                <div 
                    className="absolute pointer-events-none z-50"
                    style={{
                        // Coordinates based on local spout tip (10, 5) in 120x112 viewBox
                        // (10/120 * 7.5rem = 0.625rem), (5/112 * 7rem = 0.3125rem)
                        left: '0.625rem', 
                        top: '0.3125rem',
                        transform: `rotate(${-rotation}deg)`, // Counter-rotate to stay vertical
                        transformOrigin: 'top center'
                    }}
                >
                    <LiquidStream 
                        color={liquidColor} 
                        height={targetDistance / 15.2} // Dynamic height (150px -> ~9.8rem, 75px -> ~4.9rem)
                        width={6}  // Stream thickness
                    />
                </div>
            )}
        </div>
    );
};

export default Beaker;
