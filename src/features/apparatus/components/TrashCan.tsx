import React from 'react';

interface TrashCanProps {
    isReceiving?: boolean;
    receivingStatus?: 'valid' | 'invalid';
}

const TrashCan: React.FC<TrashCanProps> = ({ isReceiving = false, receivingStatus = 'valid' }) => {
    const glowColor = receivingStatus === 'valid' ? '#4ade80' : '#ef4444';
    const glowFill = receivingStatus === 'valid' ? 'rgba(34, 197, 94, 0.15)' : 'rgba(239, 68, 68, 0.15)';

    return (
        <div 
            className={`relative w-[5.25rem] h-[7.25rem] flex flex-col items-center transition-all duration-500 ease-out ${
                isReceiving ? 'scale-110 translate-y-[-0.25rem]' : 'scale-100'
            }`}
        >
            <svg
                viewBox="0 0 100 120"
                className="w-full h-full drop-shadow-2xl"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
            >
                <defs>
                    {/* Metal Mesh Pattern */}
                    <pattern id="wire-mesh" x="0" y="0" width="4" height="4" patternUnits="userSpaceOnUse">
                        <path d="M 0 0 L 4 4 M 4 0 L 0 4" stroke="#1e293b" strokeWidth="0.5" />
                    </pattern>

                    {/* Cylindrical Shading Gradient */}
                    <linearGradient id="mesh-grad" x1="0%" y1="0%" x2="100%" y2="0%">
                        <stop offset="0%" stopColor="#0f172a" />
                        <stop offset="30%" stopColor="#334155" />
                        <stop offset="50%" stopColor="#1e293b" />
                        <stop offset="70%" stopColor="#334155" />
                        <stop offset="100%" stopColor="#0f172a" />
                    </linearGradient>

                    {/* Inner Shadow/Depth */}
                    <linearGradient id="inner-shadow" x1="0%" y1="0%" x2="0%" y2="100%">
                        <stop offset="0%" stopColor="rgba(0,0,0,0.4)" />
                        <stop offset="20%" stopColor="rgba(0,0,0,0)" />
                    </linearGradient>
                </defs>

                {/* Glow Effect when receiving */}
                {isReceiving && (
                    <path
                        d="M 10 10 L 90 10 L 80 110 L 20 110 Z"
                        fill={glowFill}
                        filter="blur(12px)"
                    />
                )}

                {/* Back side of the rim (gives depth) */}
                <ellipse cx="50" cy="12" rx="40" ry="6" fill="#0f172a" />

                {/* Main Body (Mesh) */}
                <path
                    d="M 10 12 L 90 12 L 80 110 Q 80 115 50 115 Q 20 115 20 110 Z"
                    fill="url(#mesh-grad)"
                    fillOpacity="0.8"
                />
                <path
                    d="M 10 12 L 90 12 L 80 110 Q 80 115 50 115 Q 20 115 20 110 Z"
                    fill="url(#wire-mesh)"
                />
                
                {/* Inner Top Shadow */}
                <ellipse cx="50" cy="12" rx="40" ry="6" fill="url(#inner-shadow)" />

                {/* Solid Bottom Rim */}
                <path
                    d="M 20 105 L 80 105 L 80 110 Q 80 115 50 115 Q 20 115 20 110 Z"
                    fill="#0f172a"
                    stroke="#334155"
                    strokeWidth="1"
                />

                {/* Solid Top Rim */}
                <ellipse 
                    cx="50" cy="12" rx="42" ry="7" 
                    fill="#1e293b" 
                    stroke={isReceiving ? glowColor : "#334155"} 
                    strokeWidth={isReceiving ? "3" : "1.5"}
                    className="transition-all duration-300"
                />
                <ellipse cx="48" cy="10" rx="38" ry="4" fill="white" fillOpacity="0.05" />
            </svg>
        </div>
    );
};

export default TrashCan;
