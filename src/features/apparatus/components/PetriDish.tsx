import React, { useMemo } from 'react';

interface PetriDishProps {
    id?: string;
    hasPetals?: boolean;
    petalLevel?: number;
    rotation?: number;
}

const PetriDish: React.FC<PetriDishProps> = ({ id = "pd1", hasPetals = true, petalLevel = 100, rotation = 0 }) => {
    const uniqueId = React.useId().replace(/:/g, '-');
    const svgId = `petridish-${id}-${uniqueId}`;
    void rotation;
    const normalizedPetalLevel = Math.max(0, Math.min(100, petalLevel));
    
    // Build a full, heaped mound of petals while keeping the dish deterministic.
    const petals = useMemo(() => {
        const seed = 54321;
        const pseudoRandom = (n: number) => {
            const x = Math.sin(seed + n) * 10000;
            return x - Math.floor(x);
        };

        return Array.from({ length: 170 }).map((_, i) => {
            const x = 16 + (pseudoRandom(i * 11) * 68);
            const distanceFromCenter = Math.abs(x - 50);
            const linearFactor = Math.max(0, 1 - (distanceFromCenter / 34));
            const peakFactor = Math.pow(linearFactor, 1.35);
            const maxHeapHeight = 25;
            const heapOffset = peakFactor * maxHeapHeight;
            const y = 37 - (pseudoRandom(i * 13) * heapOffset) - (pseudoRandom(i * 17) * 5);

            return {
                x,
                y,
                rotation: (i * 197) % 360,
                scale: 0.34 + (pseudoRandom(i * 19) * 0.28) + (peakFactor * 0.28),
                colorIndex: i % 5,
                isTop: peakFactor > 0.8
            };
        }).sort((a, b) => b.y - a.y);
    }, []);

    const petalColors = ['#4c0519', '#701a28', '#881337', '#9f1239', '#be123c'];

    return (
        <div className="relative" style={{ width: '6.5rem', height: '3.35rem' }}>
            {/* Dish Shadow */}
            <div className="absolute bottom-[0.05rem] left-1/2 -translate-x-1/2 w-[6.2rem] h-[0.42rem] bg-black/10 blur-md rounded-full" />

            <svg viewBox="0 0 112 58" className="w-full h-full" style={{ overflow: 'visible' }}>
                <defs>
                    <linearGradient id={`petriWall-${svgId}`} x1="0%" y1="0%" x2="0%" y2="100%">
                        <stop offset="0%" stopColor="rgba(255,255,255,0.84)" />
                        <stop offset="35%" stopColor="rgba(226,232,240,0.22)" />
                        <stop offset="72%" stopColor="rgba(255,255,255,0.48)" />
                        <stop offset="100%" stopColor="rgba(203,213,225,0.3)" />
                    </linearGradient>
                    <radialGradient id={`petriFloor-${svgId}`} cx="50%" cy="42%" r="62%">
                        <stop offset="0%" stopColor="rgba(255,255,255,0.36)" />
                        <stop offset="70%" stopColor="rgba(241,245,249,0.2)" />
                        <stop offset="100%" stopColor="rgba(203,213,225,0.3)" />
                    </radialGradient>
                    <linearGradient id={`petriRim-${svgId}`} x1="0%" x2="100%">
                        <stop offset="0%" stopColor="rgba(203,213,225,0.35)" />
                        <stop offset="16%" stopColor="rgba(255,255,255,0.96)" />
                        <stop offset="52%" stopColor="rgba(241,245,249,0.36)" />
                        <stop offset="86%" stopColor="rgba(255,255,255,0.86)" />
                        <stop offset="100%" stopColor="rgba(148,163,184,0.34)" />
                    </linearGradient>

                    <symbol id={`shriveledPetal-${svgId}`} viewBox="-2 -4 16 18">
                        <path 
                            d="M0 0 L3 -2 L5 0 L8 -3 L11 1 L14 -1 L12 5 L15 8 L11 12 L7 10 L4 13 L0 10 L-3 7 L0 3 Z" 
                        />
                        <path d="M4 4 L8 8 M2 6 L5 10" fill="none" stroke="rgba(0,0,0,0.3)" strokeWidth="0.4" />
                    </symbol>

                    <clipPath id={`dishInterior-${svgId}`}>
                        <path d="M5 10 L107 10 L107 48 Q95 56 56 56 Q17 56 5 48 Z" />
                    </clipPath>
                </defs>

                <path
                    d="M7 22 C7 43, 21 51, 56 52 C91 51, 105 43, 105 22 L105 30 C105 49, 88 56, 56 56 C24 56, 7 49, 7 30 Z"
                    fill={`url(#petriWall-${svgId})`}
                    stroke="rgba(148,163,184,0.36)"
                    strokeWidth="0.9"
                />
                <ellipse cx="56" cy="35" rx="43" ry="12" fill={`url(#petriFloor-${svgId})`} stroke="rgba(203,213,225,0.32)" strokeWidth="0.8" />

                <ellipse cx="56" cy="22" rx="50" ry="16" fill="rgba(255,255,255,0.16)" stroke={`url(#petriRim-${svgId})`} strokeWidth="2" />
                <ellipse cx="56" cy="22" rx="46" ry="13" fill="none" stroke="rgba(255,255,255,0.72)" strokeWidth="1.2" />
                <ellipse cx="56" cy="22" rx="42" ry="10" fill="none" stroke="rgba(148,163,184,0.18)" strokeWidth="0.9" />
                <ellipse cx="56" cy="25" rx="48" ry="15" fill="none" stroke="rgba(255,255,255,0.35)" strokeWidth="1" />

                {hasPetals && normalizedPetalLevel > 0 && (
                    <g
                        clipPath={`url(#dishInterior-${svgId})`}
                        opacity={normalizedPetalLevel / 100}
                    >
                        {petals.map((p, i) => (
                            <g key={i} transform={`translate(${p.x}, ${p.y}) rotate(${p.rotation}) scale(${p.scale})`}>
                                <use 
                                    href={`#shriveledPetal-${svgId}`}
                                    width="14" height="16" 
                                    fill={p.isTop ? '#f43f5e' : petalColors[p.colorIndex]} 
                                    opacity={0.95}
                                />
                            </g>
                        ))}
                    </g>
                )}

                {Array.from({ length: 34 }).map((_, i) => {
                    const x = 11 + i * 2.65;
                    const h = i % 2 === 0 ? 3.5 : 2.2;
                    return <line key={i} x1={x} y1={10 + h} x2={x + 0.6} y2={15 + h} stroke="rgba(148,163,184,0.18)" strokeWidth="0.35" />;
                })}
                <path d="M16 20 C29 10, 54 7, 84 13" stroke="white" strokeWidth="2.2" opacity="0.52" fill="none" strokeLinecap="round" />
                <path d="M18 37 C34 46, 78 46, 96 36" stroke="white" strokeWidth="1.6" opacity="0.42" fill="none" strokeLinecap="round" />
            </svg>

        </div>
    );
};

export default PetriDish;
