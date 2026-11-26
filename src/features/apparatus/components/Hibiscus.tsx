import React from 'react';

interface HibiscusPetalsProps {
    fullness: number;
}

const HibiscusPetals: React.FC<HibiscusPetalsProps> = ({ fullness }) => {
    // Generate a fixed set of shriveled petals for the resource container
    const containerPetals = React.useMemo(() => {
        return Array.from({ length: 60 }).map((_, i) => ({
            x: 12 + (i % 8) * 7.5 + (Math.sin(i * 123) * 5),
            y: 78 - Math.floor(i / 8) * 6 + (Math.cos(i * 456) * 4),
            rotation: (i * 197) % 360,
            scale: 0.7 + ((i * 11) % 4) / 10,
            colorIndex: i % 5
        }));
    }, []);

    const petalColors = ['#2d060e', '#4c0519', '#881337', '#9f1239', '#701a28'];

    return (
        <div className="relative group" style={{ width: '5rem', height: '5.625rem' }}>
            <svg viewBox="0 0 80 90" className="w-full h-full drop-shadow-lg">
                <defs>
                    <linearGradient id="containerGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                        <stop offset="0%" stopColor="rgba(255,255,255,0.4)" />
                        <stop offset="100%" stopColor="rgba(255,255,255,0.1)" />
                    </linearGradient>

                    {/* Realistic Shriveled Petal Definition */}
                    <symbol id="shriveledPetalRes" viewBox="-2 -4 16 18">
                        <path 
                            d="M0 0 
                               L3 -2 L5 0 L8 -3 L11 1 L14 -1 
                               L12 5 L15 8 L11 12 L7 10 L4 13 
                               L0 10 L-3 7 L0 3 Z" 
                        />
                        <path d="M4 4 L8 8 M2 6 L5 10" fill="none" stroke="rgba(0,0,0,0.4)" strokeWidth="0.5" />
                    </symbol>
                </defs>

                {/* Glass Container */}
                <path 
                    d="M10 10 L70 10 L75 80 Q75 85, 70 85 L10 85 Q5 85, 5 80 L10 10" 
                    fill="url(#containerGrad)" 
                    stroke="rgba(255,255,255,0.3)" 
                    strokeWidth="1"
                />

                {/* Petals Inside (High Density Dried Texture) */}
                {fullness > 0 && (
                    <g opacity={fullness / 100}>
                        {containerPetals.map((p, i) => (
                            <g key={i} transform={`translate(${p.x}, ${p.y}) rotate(${p.rotation}) scale(${p.scale})`}>
                                <use href="#shriveledPetalRes" width="14" height="16" fill={petalColors[p.colorIndex]} />
                            </g>
                        ))}
                    </g>
                )}

                {/* Rim */}
                <ellipse cx="40" cy="10" rx="30" ry="5" fill="none" stroke="rgba(255,255,255,0.4)" strokeWidth="1" />
            </svg>

            {/* Label */}
            <div className="absolute -top-4 left-1/2 -translate-x-1/2 bg-rose-600 px-2 py-0.5 rounded text-[8px] font-black text-white uppercase tracking-tighter whitespace-nowrap shadow-lg">
                Hibiscus Petals
            </div>
        </div>
    );
};

export default HibiscusPetals;
