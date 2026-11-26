import React from 'react';

interface FilterPaperProps {
    isWet?: boolean;
    isInFunnel?: boolean;
    foldLevel?: number;
    residueLevel?: number;
    onFold?: () => void;
}

const FilterPaper: React.FC<FilterPaperProps> = ({ isWet, isInFunnel, foldLevel = 0, residueLevel = 0, onFold }) => {
    const reactId = React.useId().replace(/:/g, '-');
    const residueOpacity = Math.min(1, Math.max(0, residueLevel / 100));
    const wetGradientId = `wet-gradient-${reactId}`;
    const rem = (px: number) => `${px / 16}rem`;
    const visibleDrops = Math.max(1, Math.ceil(residueOpacity * 7));
    const drops = [
        { cx: 48, cy: 28, r: 2.1, fill: '#9f1239' },
        { cx: 54, cy: 31, r: 1.6, fill: '#be185d' },
        { cx: 43, cy: 32, r: 1.4, fill: '#831843' },
        { cx: 58, cy: 27, r: 1.1, fill: '#db2777' },
        { cx: 50, cy: 35, r: 1.2, fill: '#9f1239' },
        { cx: 39, cy: 29, r: 0.9, fill: '#be185d' },
        { cx: 62, cy: 34, r: 0.85, fill: '#831843' },
    ];
    const residue = (
        <g opacity={residueOpacity}>
            {drops.slice(0, visibleDrops).map((drop, index) => (
                <circle
                    key={index}
                    cx={drop.cx}
                    cy={drop.cy}
                    r={drop.r}
                    fill={drop.fill}
                    opacity={0.72 + (index % 3) * 0.08}
                />
            ))}
            {residueLevel > 65 && (
                <>
                    <circle cx="51" cy="30" r="0.8" fill="#4c0519" opacity="0.65" />
                    <circle cx="46" cy="35" r="0.75" fill="#9f1239" opacity="0.5" />
                </>
            )}
        </g>
    );

    // If in funnel, it's always the seated cone shape
    if (isInFunnel) {
        return (
            <div className="relative" style={{ width: rem(78), height: rem(54) }}>
                <svg viewBox="0 0 100 60" className="w-full h-full drop-shadow-md">
                    <defs>
                        <linearGradient id={wetGradientId} x1="0" y1="0" x2="0" y2="100%">
                            <stop offset="0%" stopColor="#ffffff" />
                            <stop offset="70%" stopColor="#fffaf0" />
                            <stop offset="100%" stopColor="#fde68a" />
                        </linearGradient>
                    </defs>
                    {/* Main Cone */}
                    <path 
                        d="M12 10 L50 58 L86 10 Q69 5, 50 5 Q31 5, 12 10 Z" 
                        fill={isWet ? `url(#${wetGradientId})` : "#ffffff"}
                        stroke={isWet ? "#f59e0b" : "#cbd5e1"}
                        strokeWidth={isWet ? "0.9" : "1"}
                    />
                    {isWet && residueLevel > 0 && residue}
                    {/* Subtle Inner Fold Line (Simple Stroke) */}
                    <path 
                        d="M50 58 L79 13 Q65 10, 50 10 Q35 10, 20 13" 
                        fill="none" 
                        stroke={isWet ? "#f59e0b" : "#e2e8f0"}
                        strokeWidth="0.5" 
                        opacity="0.6"
                    />
                </svg>
            </div>
        );
    }

    return (
        <div 
            className="relative cursor-pointer group" 
            style={{ width: rem(100), height: rem(60) }} 
            onClick={(e) => {
                e.stopPropagation();
                if (onFold && foldLevel < 2) onFold();
            }}
        >
            {/* Paper Shadow */}
            <div className="absolute inset-0 bg-black/5 blur-sm rounded-full scale-95" />

            <svg viewBox="0 0 100 60" className="w-full h-full drop-shadow-md">
                {foldLevel === 0 && (
                    <>
                        <circle cx="50" cy="30" r="28" fill={isWet ? "#fff7ed" : "#fff"} stroke={isWet ? "#f59e0b" : "#cbd5e1"} strokeWidth={isWet ? "0.9" : "0.5"} />
                        {isWet && residueLevel > 0 && residue}
                        <path d="M50 2 L50 58" stroke="#e2e8f0" strokeWidth="0.5" opacity="0.5" />
                        <path d="M22 30 L78 30" stroke="#e2e8f0" strokeWidth="0.5" opacity="0.5" />
                    </>
                )}

                {foldLevel === 1 && (
                    <>
                        <path d="M22 31 Q50 4 78 31 Q50 58 22 31 Z" fill={isWet ? "#fff7ed" : "#fff"} stroke={isWet ? "#f59e0b" : "#cbd5e1"} strokeWidth={isWet ? "0.9" : "0.7"} />
                        {isWet && residueLevel > 0 && residue}
                        <path d="M22 31 Q50 22 78 31" fill="none" stroke="#e2e8f0" strokeWidth="0.7" />
                        <path d="M50 5 Q46 30 50 57" fill="none" stroke="#dbeafe" strokeWidth="0.7" opacity="0.8" />
                    </>
                )}

                {foldLevel === 2 && (
                    <>
                        <path d="M12 12 L50 38 L88 12 Q70 7, 50 7 Q30 7, 12 12" fill={isWet ? "#fff7ed" : "#fff"} stroke={isWet ? "#f59e0b" : "#cbd5e1"} strokeWidth={isWet ? "0.9" : "0.8"} />
                        <path d="M50 38 L80 15 Q65 12, 50 12 Q35 12, 20 15 Z" fill={isWet ? "#fffbeb" : "#f8fafc"} stroke={isWet ? "#fbbf24" : "#e2e8f0"} strokeWidth={isWet ? "0.7" : "0.5"} />
                        {isWet && residueLevel > 0 && residue}
                        <path d="M50 8 L50 38" stroke="#dbeafe" strokeWidth="0.7" opacity="0.8" />
                    </>
                )}
            </svg>
            <div className="absolute -top-4 left-1/2 -translate-x-1/2 bg-slate-800 text-white text-[8px] px-1.5 py-0.5 rounded opacity-0 group-hover:opacity-100 pointer-events-none whitespace-nowrap">
                {foldLevel === 0 ? 'Click: fold half' : foldLevel === 1 ? 'Click: fold quarter' : 'Ready for funnel'}
            </div>
        </div>
    );
};

export default FilterPaper;
