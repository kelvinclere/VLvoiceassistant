import React from 'react';

interface TestTubeProps {
    size?: number;
    fullness?: number;
    rotation?: number;
    id?: string;
    chemicalType?: 'acid' | 'base' | 'neutral' | 'indicator';
    hasIndicator?: boolean;
    ph?: number;
    label?: string;
    onMouseDown?: (e: React.MouseEvent) => void;
    isReceiving?: boolean;
    receivingStatus?: 'valid' | 'invalid';
    children?: React.ReactNode;
}

const TestTube: React.FC<TestTubeProps> = ({
    size = 84,
    fullness = 0,
    rotation = 0,
    id = "test-tube",
    chemicalType,
    hasIndicator,
    label,
    onMouseDown,
    isReceiving = false,
    receivingStatus,
    children
}) => {
    const uniqueId = React.useId().replace(/:/g, '-');
    const svgId = `${id}-${uniqueId}`;
    const remBase = size / 16;
    const width = `${remBase * 0.3}rem`; 
    const height = `${remBase}rem`;

    // Realistic liquid color mapping (no indicator revealing identity)
    const getLiquidColor = () => {
        // If has indicator, use reaction colors
        if (hasIndicator || label === 'Hibiscus Extract') {
            if (chemicalType === 'acid') return '#ff0000'; // Vivid Red for Acids
            if (chemicalType === 'base') return '#a3e635'; // Yellow-Green for Bases
            return '#db2777'; // Pink for Neutral/Extract
        }

        if (!label) return 'rgba(255, 255, 255, 0.3)';
        
        switch (label) {
            case 'Lemon Juice': return '#fde047'; // Yellow
            case 'Vinegar': return 'rgba(241, 245, 249, 0.4)'; // Clear
            case 'Orange Juice': return '#fb923c'; // Orange
            case 'Baking Soda Sol.':
            case 'Baking Soda': return 'rgba(226, 232, 240, 0.7)'; // Cloudy white
            case 'Soap Solution': return 'rgba(203, 213, 225, 0.5)'; // Greyish clear
            case 'Ash Solution': return '#94a3b8'; // Grey
            case 'Hydrochloric Acid':
            case 'Sodium Hydroxide':
            case 'Distilled Water':
            case 'Warm Water':
            case 'Water':
            case 'Solution A':
            case 'Solution B':
            case 'Solution C': return 'rgba(56, 189, 248, 0.3)'; // Blueish clear
            case 'Hibiscus Extract': 
                if (chemicalType === 'acid') return '#ff0000'; // Vivid Red for Acids
                if (chemicalType === 'base') return '#a3e635'; // Yellow-Green for Bases
                return '#db2777'; // Pink for Neutral/Extract
            default: return 'rgba(255, 255, 255, 0.3)';
        }
    };

    return (
        <div
            className="relative select-none"
            style={{ width, height, transform: `rotate(${rotation}deg)` }}
            onMouseDown={onMouseDown}
        >
            <svg
                viewBox="0 0 30 100"
                className="w-full h-full"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                style={{ overflow: 'visible' }}
            >
                <defs>
                    <linearGradient id={`${svgId}-glass-grad`} x1="0%" y1="0%" x2="100%" y2="0%">
                        <stop offset="0%" stopColor="rgba(255, 255, 255, 0.1)" />
                        <stop offset="30%" stopColor="rgba(255, 255, 255, 0.4)" />
                        <stop offset="50%" stopColor="rgba(255, 255, 255, 0.15)" />
                        <stop offset="80%" stopColor="rgba(255, 255, 255, 0.3)" />
                        <stop offset="100%" stopColor="rgba(255, 255, 255, 0.05)" />
                    </linearGradient>

                    <clipPath id={`${svgId}-clip`}>
                        <path d="M 5 5 L 25 5 L 25 85 Q 25 95 15 95 Q 5 95 5 85 Z" />
                    </clipPath>
                </defs>

                {/* Liquid */}
                <g clipPath={`url(#${svgId}-clip)`}>
                    {fullness > 0 && (
                        <rect
                            x="5"
                            y={95 - fullness * 0.9}
                            width="20"
                            height={fullness * 0.9}
                            fill={getLiquidColor()}
                            className="transition-all duration-300"
                            fillOpacity="0.8"
                        />
                    )}
                </g>

                {/* Glass Shell */}
                <path
                    d="M 5 5 L 25 5 L 25 85 Q 25 95 15 95 Q 5 95 5 85 Z"
                    fill={`url(#${svgId}-glass-grad)`}
                    stroke={isReceiving ? (receivingStatus === 'invalid' ? "#ef4444" : "#22c55e") : "rgba(203, 213, 225, 0.5)"}
                    strokeWidth={isReceiving ? "4" : "1"}
                    style={isReceiving ? { filter: `drop-shadow(0 0 8px ${receivingStatus === 'invalid' ? "rgba(239, 68, 68, 0.9)" : "rgba(34, 197, 94, 0.9)"})` } : {}}
                    strokeLinejoin="round"
                />

                {/* Label (Small sticker) */}
                {label && fullness > 0 && (
                    <g transform="translate(15, 60)">
                        <rect x="-10" y="-8" width="20" height="16" fill="white" fillOpacity="0.95" rx="1.5" stroke="#94a3b8" strokeWidth="0.3" />
                        <foreignObject x="-9" y="-7" width="18" height="14">
                            <div className="w-full h-full flex items-center justify-center text-center leading-[0.9] px-0.5">
                                <span className="text-[5px] font-black text-slate-800 break-words line-clamp-3">
                                    {label}
                                </span>
                            </div>
                        </foreignObject>
                    </g>
                )}
            </svg>
            <div className="absolute inset-0 flex items-center justify-center z-50 pointer-events-none">
                {children}
            </div>
        </div>
    );
};

export default TestTube;
