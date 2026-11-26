import React from 'react';

interface DropperProps {
    label?: string;
    fullness?: number;
    isSqueezed?: boolean;
    hideStem?: boolean;
    onClick?: (e: React.MouseEvent) => void;
    id?: string;
    isReceiving?: boolean;
}

const Dropper: React.FC<DropperProps> = ({
    label = '',
    fullness = 60,
    isSqueezed = false,
    hideStem = false,
    onClick,
    id = "dropper",
    isReceiving = false
}) => {
    // Realistic liquid color mapping (transport tool, not indicator)
    const getRealisticColor = () => {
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
            case 'Hibiscus Extract': return 'rgba(219, 39, 119, 0.9)'; // Pink (#db2777)
            default: return 'rgba(255, 255, 255, 0.3)';
        }
    };

    const liquidColor = getRealisticColor();
    const liquidOpacity = 0.8;
    const isCleanDropper = id.startsWith('dropper-general');
    const bulbGradientStops = isCleanDropper
        ? { light: '#34d399', mid: '#16a34a', dark: '#15803d', stroke: '#166534' }
        : { light: '#3b82f6', mid: '#2563eb', dark: '#1d4ed8', stroke: '#1e3a8a' };

    return (
        <div 
            className="relative w-[2.1rem] h-[6.3rem] select-none"
            onClick={onClick}
            style={{ 
                filter: isReceiving 
                    ? 'drop-shadow(0 0 8px rgba(34, 197, 94, 0.9))' 
                    : 'drop-shadow(0 4px 6px rgba(0,0,0,0.1))' 
            }}
        >
            <svg viewBox="0 0 40 120" className="w-full h-full" fill="none" xmlns="http://www.w3.org/2000/svg">
                <defs>
                    {/* Bulb Gradient */}
                    <radialGradient id={`bulb-grad-${id}`} cx="35%" cy="35%" r="65%">
                        <stop offset="0%" stopColor={bulbGradientStops.light} />
                        <stop offset="60%" stopColor={bulbGradientStops.mid} />
                        <stop offset="100%" stopColor={bulbGradientStops.dark} />
                    </radialGradient>
                    
                    {/* Glass Shine */}
                    <linearGradient id={`glass-shine-${id}`} x1="0%" y1="0%" x2="100%" y2="0%">
                        <stop offset="0%" stopColor="white" stopOpacity="0.4" />
                        <stop offset="50%" stopColor="white" stopOpacity="0.1" />
                        <stop offset="100%" stopColor="white" stopOpacity="0.3" />
                    </linearGradient>
                </defs>

                {/* --- GLASS TUBE --- */}
                {!hideStem && (
                    <>
                        {/* Tapered shape */}
                        <path 
                            d="M 16 40 L 24 40 L 23 110 L 20 115 L 17 110 Z" 
                            fill="rgba(255,255,255,0.1)" 
                            stroke="rgba(255,255,255,0.4)" 
                            strokeWidth="0.5" 
                        />

                        {/* --- LIQUID IN TUBE --- */}
                        {fullness > 0 && (
                            <path 
                                d={`M 17 ${110 - (fullness * 0.6)} L 23 ${110 - (fullness * 0.6)} L 23 110 L 20 115 L 17 110 Z`} 
                                fill={liquidColor} 
                                fillOpacity={liquidOpacity} 
                                className="transition-all duration-300"
                            />
                        )}

                        {/* Gloss on Glass */}
                        <path d="M 18 45 L 18 105" stroke={`url(#glass-shine-${id})`} strokeWidth="1.5" strokeLinecap="round" />
                    </>
                )}

                {/* --- CAP --- */}
                <rect x="12" y="30" width="16" height="12" rx="1" fill="#1f2937" stroke="#111827" strokeWidth="0.5" />
                {/* Ribbed texture on cap */}
                {Array.from({ length: 5 }).map((_, i) => (
                    <line key={i} x1={14 + i * 3} y1="32" x2={14 + i * 3} y2="40" stroke="#374151" strokeWidth="0.5" />
                ))}

                {/* --- RUBBER BULB --- */}
                <g transform={isSqueezed ? 'scale(1.1, 0.85) translate(-2, 5)' : ''} className="transition-transform duration-100 origin-bottom">
                    {/* Bulb base - More bulbous/spherical */}
                    <path 
                        d="M 12 30 C 8 30, 4 28, 4 18 C 4 8, 11 2, 20 2 C 29 2, 36 8, 36 18 C 36 28, 32 30, 28 30 Z" 
                        fill={`url(#bulb-grad-${id})`} 
                        stroke={bulbGradientStops.stroke}
                        strokeWidth="0.5" 
                    />
                    {/* Highlight */}
                    <ellipse cx="14" cy="12" rx="4" ry="6" fill="white" fillOpacity="0.3" transform="rotate(-20, 14, 12)" />
                </g>
            </svg>
        </div>
    );
};

export default Dropper;
