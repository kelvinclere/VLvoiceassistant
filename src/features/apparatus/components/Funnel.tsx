import React from 'react';

interface FunnelProps {
    id: string;
    hasPaper?: boolean;
    isReceiving?: boolean;
    receivingStatus?: 'valid' | 'invalid';
    pouringProgress?: number;
    chemicalType?: string;
}

import LiquidStream from '../../lab-simulation/components/LiquidStream';

const Funnel: React.FC<FunnelProps & { children?: React.ReactNode }> = ({ 
    isReceiving, receivingStatus, children, pouringProgress = 0, chemicalType 
}) => {
    const uniqueId = React.useId().replace(/:/g, '-');

    const getLiquidColor = () => {
        if (chemicalType === 'indicator') return 'rgba(219, 39, 119, 0.4)';
        if (chemicalType === 'acid') return 'rgba(239, 68, 68, 0.4)';
        if (chemicalType === 'base') return 'rgba(34, 197, 94, 0.4)';
        return 'rgba(56, 189, 248, 0.4)'; // water/neutral
    };
    return (
        <div className="relative" style={{ width: '6.5rem', height: '6.6rem' }}>
            {/* Funnel Shadow */}
            <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-[2.2rem] h-[0.45rem] bg-black/10 blur-md rounded-full" />

            <div className="absolute left-[0.05rem] right-0 top-[0rem] h-full z-20 pointer-events-auto">
                {children}
            </div>

            <svg viewBox="0 0 100 100" className="w-full h-full drop-shadow-lg relative z-10 pointer-events-none" style={{ overflow: 'visible' }}>
                <defs>
                    <linearGradient id={`funnelGlass-${uniqueId}`} x1="0%" y1="0%" x2="100%" y2="0%">
                        <stop offset="0%" stopColor="rgba(15,23,42,0.22)" />
                        <stop offset="12%" stopColor="rgba(255,255,255,0.75)" />
                        <stop offset="50%" stopColor="rgba(255,255,255,0.18)" />
                        <stop offset="88%" stopColor="rgba(255,255,255,0.62)" />
                        <stop offset="100%" stopColor="rgba(15,23,42,0.2)" />
                    </linearGradient>
                    <linearGradient id={`funnelEdge-${uniqueId}`} x1="0%" x2="100%">
                        <stop offset="0%" stopColor="rgba(15,23,42,0.78)" />
                        <stop offset="45%" stopColor="rgba(100,116,139,0.36)" />
                        <stop offset="100%" stopColor="rgba(15,23,42,0.78)" />
                    </linearGradient>
                </defs>

                {/* Cone body */}
                <path 
                    d="M9 16 C22 28, 37 62, 44 72 C47 76, 48 79, 48 82 L52 82 C52 79, 53 76, 56 72 C63 62, 78 28, 91 16 Z"
                    fill={`url(#funnelGlass-${uniqueId})`}
                    stroke={`url(#funnelEdge-${uniqueId})`}
                    strokeWidth="1.9"
                    strokeLinejoin="round"
                />

                {/* Rolled elliptical rim */}
                <ellipse cx="50" cy="15" rx="43" ry="8" fill="rgba(255,255,255,0.22)" stroke="rgba(15,23,42,0.76)" strokeWidth="2.2" />
                <ellipse cx="50" cy="15" rx="37" ry="5" fill="none" stroke="rgba(15,23,42,0.42)" strokeWidth="1.1" />
                <path d="M12 15 C28 9, 70 9, 88 15" stroke="white" strokeWidth="2.4" opacity="0.55" fill="none" strokeLinecap="round" />

                {/* Long glass stem */}
                <path 
                    d="M46 81 L46 92 Q46 97, 50 98 Q54 97, 54 92 L54 81 Z"
                    fill={`url(#funnelGlass-${uniqueId})`}
                    stroke={`url(#funnelEdge-${uniqueId})`}
                    strokeWidth="1.8"
                />
                <ellipse cx="50" cy="92" rx="4.6" ry="5.8" fill="rgba(255,255,255,0.38)" stroke="rgba(15,23,42,0.38)" strokeWidth="1" />
                <path d="M48.5 82 L48.5 92" stroke="white" strokeWidth="1.4" opacity="0.62" strokeLinecap="round" />
                <path d="M52.5 82 L52.5 92" stroke="rgba(15,23,42,0.22)" strokeWidth="1.2" opacity="0.55" strokeLinecap="round" />

                {/* Individual draggable paper is used instead of internal path */}

                {/* Receiving Glow */}
                {isReceiving && (
                    <ellipse 
                        cx="50" cy="15" rx="45" ry="9" 
                        fill="transparent" 
                        stroke={receivingStatus === 'valid' ? '#10b981' : '#f43f5e'}
                        strokeWidth="4"
                        style={{ filter: `drop-shadow(0 0 8px ${receivingStatus === 'valid' ? 'rgba(16, 185, 129, 0.9)' : 'rgba(244, 63, 94, 0.9)'})` }}
                    />
                )}
            </svg>

            {/* Stem Drip (Only when receiving/pouring) */}
            {pouringProgress > 0 && (
                <div 
                    className="absolute pointer-events-none z-50 overflow-hidden"
                    style={{
                        left: '50%',
                        bottom: '0', 
                        transform: 'translateX(-50%)',
                        width: '10px',
                        height: '1.5rem'
                    }}
                >
                    <LiquidStream 
                        color={getLiquidColor()} 
                        height={1.5} 
                        width={3} 
                    />
                </div>
            )}
        </div>
    );
};

export default Funnel;
