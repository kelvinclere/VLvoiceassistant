import React from 'react';

interface PestleProps {
    id?: string;
    isDragging?: boolean;
    hasPetalResidue?: boolean;
}

const Pestle: React.FC<PestleProps> = ({ id = "p1", isDragging, hasPetalResidue = false }) => {
    const uniqueId = React.useId().replace(/:/g, '-');
    const svgId = `pestle-${id}-${uniqueId}`;
    
    return (
        <div className="relative" style={{ width: '2.5rem', height: '6.875rem' }}>
            {/* Pestle Shadow - Hidden during drag or when inside mortar */}
            {!isDragging && (
                <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-[2.5rem] h-[0.4rem] bg-black/15 blur-md rounded-full" />
            )}

            <svg 
                viewBox="0 0 40 110" 
                className={`w-full h-full drop-shadow-lg transition-transform duration-200 
                    ${isDragging ? 'scale-110 rotate(15deg)' : 'rotate(25deg)'}`}
            >
                <defs>
                    <linearGradient id={`ceramicGrad-${svgId}`} x1="0%" y1="0%" x2="100%" y2="0%">
                        <stop offset="0%" stopColor="#f4f4f5" />
                        <stop offset="30%" stopColor="#ffffff" />
                        <stop offset="70%" stopColor="#f9fafb" />
                        <stop offset="100%" stopColor="#e2e8f0" />
                    </linearGradient>

                    <linearGradient id={`ceramicShine-${svgId}`} x1="0%" y1="0%" x2="100%" y2="0%">
                        <stop offset="20%" stopColor="white" stopOpacity="0" />
                        <stop offset="45%" stopColor="white" stopOpacity="0.4" />
                        <stop offset="70%" stopColor="white" stopOpacity="0" />
                    </linearGradient>

                    <radialGradient id={`bulbShading-${svgId}`} cx="50%" cy="85%" r="50%">
                        <stop offset="0%" stopColor="#cbd5e1" stopOpacity="0.3" />
                        <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
                    </radialGradient>
                </defs>

                <path 
                    d="M14 5 C14 2, 26 2, 26 5 L28 80 C28 85, 12 85, 12 80 Z" 
                    fill={`url(#ceramicGrad-${svgId})`}
                    stroke="#94a3b8"
                    strokeWidth="0.2"
                />
                
                <path 
                    d="M6 80 C6 70, 34 70, 34 80 C34 106, 6 106, 6 80 Z" 
                    fill={`url(#ceramicGrad-${svgId})`}
                    stroke="#94a3b8"
                    strokeWidth="0.2"
                />

                <path 
                    d="M6 80 C6 106, 34 106, 34 80 Z" 
                    fill={`url(#bulbShading-${svgId})`}
                />
                
                <path 
                    d="M17 10 L19 75" 
                    stroke={`url(#ceramicShine-${svgId})`}
                    strokeWidth="3" 
                    strokeLinecap="round" 
                    opacity="0.6"
                />

                {hasPetalResidue && (
                    <g fill="#ec4899" opacity="0.78">
                        <path d="M9 82 C14 79, 20 80, 25 84 C22 89, 14 89, 9 82 Z" />
                        <circle cx="27" cy="76" r="1.5" />
                        <circle cx="12" cy="85" r="1.2" />
                    </g>
                )}

                <ellipse cx="20" cy="5" rx="5" ry="1.5" fill="white" opacity="0.3" />
                <circle cx="15" cy="85" r="5" fill={`url(#ceramicShine-${svgId})`} opacity="0.4" />
            </svg>
        </div>
    );
};

export default Pestle;
