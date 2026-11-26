import React from 'react';
import { getHoleX } from '../utils/testTubeRack';

interface TestTubeRackProps {
    onMouseDown?: (e: React.MouseEvent) => void;
    children?: React.ReactNode;
    id?: string;
    isScaled?: boolean;
    holeCount?: number;
    receivingSlotIndex?: number;
}

const TestTubeRack: React.FC<TestTubeRackProps> = ({ 
    onMouseDown, 
    children, 
    id,
    isScaled = true,
    holeCount = 8,
    receivingSlotIndex
}) => {
    const reactId = React.useId().replace(/:/g, '-');
    // Generate a unique ID for SVG references to avoid collisions in DragOverlay
    const uniqueId = (id ? id.replace(/[^a-zA-Z0-9]/g, '-') : 'rack') + `-${reactId}`;
    // Dynamic dimensions in pixels for internal SVG math
    const baseWidth = isScaled ? 315 : 252;
    const widthPx = (baseWidth / 8) * holeCount + 40; 
    const heightPx = isScaled ? 126 : 105; 

    // Convert to REM for the outer container
    const widthRem = widthPx / 16;
    const heightRem = heightPx / 16;

    if (!isScaled && id === 'test-tube-rack-empty-act1') {
        const sideWidth = 3.75;
        const sideHeight = 6.5625;
        
        return (
            <div 
                className="relative select-none flex justify-center items-end"
                style={{ width: `${sideWidth}rem`, height: `${sideHeight}rem` }}
                onMouseDown={onMouseDown}
            >
                <svg viewBox={`0 0 60 105`} className="absolute inset-0 w-full h-full" fill="none" xmlns="http://www.w3.org/2000/svg">
                    {/* Top Rail Side Profile */}
                    <path d={`M 15 20 L 45 20 L 45 35 L 15 35 Z`} fill="#92400e" stroke="#451a03" strokeWidth="1" />
                    <path d={`M 15 20 L 45 20 L 40 15 L 20 15 Z`} fill="#d97706" stroke="#451a03" strokeWidth="1" />
                    
                    {/* Bottom Base Side Profile */}
                    <path d={`M 5 85 L 55 85 L 55 95 L 5 95 Z`} fill="#451a03" stroke="#2d1502" strokeWidth="1" />
                    <path d={`M 5 85 L 55 85 L 50 75 L 10 75 Z`} fill="#d97706" stroke="#451a03" strokeWidth="1" />
                    
                    {/* Side Pillar */}
                    <path d={`M 25 35 L 35 35 L 45 75 L 15 75 Z`} fill="#78350f" stroke="#451a03" strokeWidth="1" />
                </svg>
            </div>
        );
    }

    return (
        <div 
            className="relative select-none"
            style={{ width: `${widthRem}rem`, height: `${heightRem}rem` }}
            onMouseDown={onMouseDown}
        >
            {/* COMMON DEFS */}
            <svg style={{ position: 'absolute', width: 0, height: 0 }}>
                <defs>
                    <linearGradient id={`wood-top-grad-${uniqueId}`} x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stopColor="#fbbf24" />
                        <stop offset="50%" stopColor="#d97706" />
                        <stop offset="100%" stopColor="#b45309" />
                    </linearGradient>

                    {/* Unified hole mask for both layers */}
                    <mask id={`rail-hole-mask-${uniqueId}`}>
                        <rect x="0" y="0" width={widthPx} height={heightPx} fill="white" />
                        {Array.from({ length: holeCount }).map((_, i) => (
                            <ellipse 
                                key={`mask-hole-shared-${i}`} 
                                cx={getHoleX(i, isScaled, holeCount)} 
                                cy={heightPx * 0.19} 
                                rx={widthPx * 0.045} 
                                ry={heightPx * 0.04} 
                                fill="black" 
                            />
                        ))}
                    </mask>
                </defs>
            </svg>

            {/* BACK LAYER OF THE RACK - Lowest Z */}
            <svg viewBox={`0 0 ${widthPx} ${heightPx}`} className="absolute inset-0 w-full h-full" style={{ zIndex: 0 }} fill="none" xmlns="http://www.w3.org/2000/svg">
                {/* Base Surface */}
                <path d={`M ${widthPx*0.02} ${heightPx*0.8} L ${widthPx*0.98} ${heightPx*0.8} L ${widthPx*0.95} ${heightPx*0.66} L ${widthPx*0.05} ${heightPx*0.66} Z`} fill={`url(#wood-top-grad-${uniqueId})`} stroke="#451a03" strokeWidth="0.5" />
                
                {/* Bottom Dips */}
                {Array.from({ length: holeCount }).map((_, i) => (
                    <ellipse 
                        key={`dip-${i}`} 
                        cx={getHoleX(i, isScaled, holeCount)} 
                        cy={heightPx * 0.73} 
                        rx={widthPx * 0.035} 
                        ry={heightPx * 0.03} 
                        fill="#2d1502" 
                        opacity="0.4" 
                    />
                ))}

                {/* Back Pillars */}
                <rect x={widthPx*0.05} y={heightPx*0.16} width={widthPx*0.04} height={heightPx*0.5} fill="#78350f" opacity="0.8" />
                <rect x={widthPx*0.91} y={heightPx*0.16} width={widthPx*0.04} height={heightPx*0.5} fill="#78350f" opacity="0.8" />

                {/* Top Rail Back Half */}
                <path mask={`url(#rail-hole-mask-${uniqueId})`} d={`M ${widthPx*0.05} ${heightPx*0.13} L ${widthPx*0.95} ${heightPx*0.13} L ${widthPx*0.95} ${heightPx*0.2} L ${widthPx*0.05} ${heightPx*0.2} Z`} fill={`url(#wood-top-grad-${uniqueId})`} stroke="#451a03" strokeWidth="0.5" />
            </svg>

            {/* TEST TUBES (The children) - Middle Z */}
            <div className="absolute inset-0" style={{ zIndex: 10 }}>
                {children}
            </div>

            {/* FRONT LAYER OF THE RACK - Highest Z */}
            <svg viewBox={`0 0 ${widthPx} ${heightPx}`} className="absolute inset-0 w-full h-full pointer-events-none" style={{ zIndex: 20 }} fill="none" xmlns="http://www.w3.org/2000/svg">
                {/* Top Rail Front Half */}
                <g mask={`url(#rail-hole-mask-${uniqueId})`}>
                    <path d={`M ${widthPx*0.03} ${heightPx*0.26} L ${widthPx*0.97} ${heightPx*0.26} L ${widthPx*0.95} ${heightPx*0.2} L ${widthPx*0.05} ${heightPx*0.2} Z`} fill={`url(#wood-top-grad-${uniqueId})`} stroke="#451a03" strokeWidth="0.5" />
                    <path d={`M ${widthPx*0.03} ${heightPx*0.26} L ${widthPx*0.97} ${heightPx*0.26} L ${widthPx*0.97} ${heightPx*0.34} L ${widthPx*0.03} ${heightPx*0.34} Z`} fill="#92400e" />
                </g>

                {/* Left Pillar Front */}
                <path d={`M ${widthPx*0.03} ${heightPx*0.26} L ${widthPx*0.08} ${heightPx*0.26} L ${widthPx*0.08} ${heightPx*0.8} L ${widthPx*0.02} ${heightPx*0.8} Z`} fill="#92400e" />
                
                {/* Right Pillar Front */}
                <path d={`M ${widthPx*0.92} ${heightPx*0.26} L ${widthPx*0.97} ${heightPx*0.26} L ${widthPx*0.98} ${heightPx*0.8} L ${widthPx*0.92} ${heightPx*0.8} Z`} fill="#92400e" />
                
                {/* Base Front Face */}
                <path d={`M ${widthPx*0.02} ${heightPx*0.8} L ${widthPx*0.98} ${heightPx*0.8} L ${widthPx*0.98} ${heightPx*0.9} L ${widthPx*0.02} ${heightPx*0.9} Z`} fill="#451a03" />

                {/* Receiving Glow Indicator */}
                {receivingSlotIndex !== undefined && receivingSlotIndex >= 0 && receivingSlotIndex < holeCount && (
                    <ellipse 
                        cx={getHoleX(receivingSlotIndex, isScaled, holeCount)} 
                        cy={heightPx * 0.19} 
                        rx={widthPx * 0.045} 
                        ry={heightPx * 0.04} 
                        stroke="#22c55e" 
                        strokeWidth="2.5"
                        style={{ filter: `drop-shadow(0 0 5px rgba(34, 197, 94, 0.8))` }}
                    />
                )}
            </svg>
        </div>
    );
};

export default TestTubeRack;
