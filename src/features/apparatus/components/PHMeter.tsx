import React from 'react';

interface PHMeterProps {
    ph?: number;
    isDipped?: boolean;
}

const PHMeter: React.FC<PHMeterProps> = ({ ph, isDipped }) => {
    // Determine display color based on pH
    const getDisplayColor = (val: number) => {
        if (val < 7) return '#f43f5e'; // Acidic - Rose
        if (val > 7) return '#10b981'; // Basic - Emerald
        return '#8b5cf6'; // Neutral - Purple (Matches Hibiscus)
    };

    const displayText = isDipped && ph !== undefined ? ph.toFixed(1) : "---";
    const displayColor = isDipped && ph !== undefined ? getDisplayColor(ph) : "#475569";

    return (
        <div className="relative group" style={{ width: '6.25rem', height: '10rem' }}>
            <svg viewBox="0 0 100 160" className="w-full h-full drop-shadow-xl">
                <defs>
                    <linearGradient id="meterBodyGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                        <stop offset="0%" stopColor="#1e293b" />
                        <stop offset="100%" stopColor="#0f172a" />
                    </linearGradient>
                    <filter id="lcdGlow">
                        <feGaussianBlur stdDeviation="1.5" result="glow" />
                        <feMerge>
                            <feMergeNode in="glow" />
                            <feMergeNode in="SourceGraphic" />
                        </feMerge>
                    </filter>
                </defs>

                {/* Device Body */}
                <rect x="10" y="5" width="80" height="120" rx="12" fill="url(#meterBodyGrad)" stroke="#334155" strokeWidth="2" />
                
                {/* LCD Screen */}
                <rect x="20" y="20" width="60" height="40" rx="4" fill="#020617" stroke="#334155" strokeWidth="1" />
                
                {/* LCD Content */}
                <text 
                    x="50" y="50" 
                    textAnchor="middle" 
                    fill={displayColor}
                    filter={isDipped ? "url(#lcdGlow)" : ""}
                    className="font-mono text-xl font-black"
                    style={{ fontSize: '1.25rem' }}
                >
                    {displayText}
                </text>
                <text x="50" y="65" textAnchor="middle" fill="#475569" className="font-sans text-[6px] font-bold uppercase tracking-widest">pH Level</text>

                {/* Buttons */}
                <circle cx="35" cy="85" r="6" fill="#334155" />
                <circle cx="50" cy="85" r="6" fill="#334155" />
                <circle cx="65" cy="85" r="6" fill="#334155" />
                <rect x="30" y="100" width="40" height="10" rx="5" fill="#0ea5e9" opacity="0.3" />

                {/* Probe Wire / Cable */}
                <path d="M50 125 L50 140" stroke="#1e293b" strokeWidth="4" />
                
                {/* Probe Sensor */}
                <rect x="42" y="140" width="16" height="20" rx="4" fill="#334155" />
                <rect x="46" y="155" width="8" height="5" fill="#94a3b8" />
            </svg>

            {/* Label */}
            <div className="absolute -top-4 left-1/2 -translate-x-1/2 bg-sky-500 px-2 py-0.5 rounded text-[8px] font-black text-white uppercase tracking-tighter whitespace-nowrap shadow-lg">
                Digital pH Meter
            </div>
        </div>
    );
};

export default PHMeter;
