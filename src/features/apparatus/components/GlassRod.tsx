import React from 'react';

interface GlassRodProps {
    size?: number;
    rotation?: number;
    onMouseDown?: (e: React.MouseEvent) => void;
    id?: string;
    scumLevel?: number;
    latherLevel?: number;
}

const GlassRod: React.FC<GlassRodProps> = ({
    size = 120,
    rotation = 0,
    onMouseDown,
    id = "glass-rod",
    scumLevel = 0,
    latherLevel = 0
}) => {
    const width = 10;
    const height = size;
    const totalResidue = Math.min(100, (scumLevel || 0) + (latherLevel || 0));

    return (
        <div
            className="relative select-none cursor-pointer"
            style={{
                width: width,
                height: height,
                transform: `rotate(${rotation}deg)`,
                transformOrigin: 'top center'
            }}
            onMouseDown={onMouseDown}
        >
            <svg
                viewBox={`0 0 ${width} ${height}`}
                className="w-full h-full"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
            >
                <defs>
                    <linearGradient id={`${id}-rod-grad`} x1="0%" y1="0%" x2="100%" y2="0%">
                        <stop offset="0%" stopColor="rgba(255, 255, 255, 0.2)" />
                        <stop offset="50%" stopColor="rgba(255, 255, 255, 0.5)" />
                        <stop offset="100%" stopColor="rgba(255, 255, 255, 0.2)" />
                    </linearGradient>

                    <filter id={`${id}-glow`}>
                        <feGaussianBlur stdDeviation="1" result="blur" />
                        <feComposite in="SourceGraphic" in2="blur" operator="over" />
                    </filter>
                </defs>

                <rect
                    x="0" y="0" width={width} height={height} rx="5"
                    fill={`url(#${id}-rod-grad)`}
                    stroke="rgba(203, 213, 225, 0.5)"
                    strokeWidth="1"
                />

                {/* Gloss highlight */}
                <rect x="2" y="10" width="1" height={height - 20} fill="white" fillOpacity="0.3" rx="0.5" />

                {/* Visual Residue (Scum/Lather) hanging off the outside */}
                {totalResidue > 0 && (
                    <g style={{ filter: `url(#${id}-glow)` }}>
                        {/* Lather Blobs (Left Side) */}
                        {latherLevel > 0 && (
                            <>
                                <path
                                    d={`M 0 ${height - 25} Q -8 ${height - 20} 0 ${height - 10} Z`}
                                    fill="white"
                                    fillOpacity={Math.min(0.9, latherLevel / 50)}
                                />
                                <circle cx="-3" cy={height - 15} r="4" fill="white" fillOpacity={Math.min(0.95, latherLevel / 20)} />
                                <circle cx="-1" cy={height - 30} r="3" fill="white" fillOpacity={Math.min(0.8, latherLevel / 60)} />
                            </>
                        )}

                        {/* Lather Blobs (Right Side) */}
                        {latherLevel > 10 && (
                            <>
                                <path
                                    d={`M ${width} ${height - 30} Q ${width + 6} ${height - 22} ${width} ${height - 12} Z`}
                                    fill="white"
                                    fillOpacity={Math.min(0.9, latherLevel / 50)}
                                />
                                <circle cx={width + 3} cy={height - 20} r="3.5" fill="white" fillOpacity={Math.min(0.9, latherLevel / 30)} />
                            </>
                        )}

                        {/* Lather Bottom Tip Cap */}
                        {latherLevel > 5 && (
                            <path
                                d={`M -1 ${height - 5} Q ${width / 2} ${height + 6} ${width + 1} ${height - 5} Z`}
                                fill="white"
                                fillOpacity={Math.min(0.95, latherLevel / 40)}
                            />
                        )}

                        {/* Scum Flakes (Harder edge pieces, grayish) */}
                        {scumLevel > 20 && (
                            <>
                                <circle cx="-4" cy={height - 12} r="1.5" fill="#cbd5e1" fillOpacity={Math.min(1, scumLevel / 30)} />
                                <circle cx={width + 4} cy={height - 25} r="2" fill="#cbd5e1" fillOpacity={Math.min(1, scumLevel / 40)} />
                                <circle cx={width / 2} cy={height - 40} r="1.5" fill="#cbd5e1" fillOpacity={Math.min(0.8, scumLevel / 50)} />
                            </>
                        )}

                        {/* Very dirty scum pieces */}
                        {scumLevel > 60 && (
                            <>
                                <path d={`M -5 ${height - 22} L -2 ${height - 20} L -4 ${height - 18} Z`} fill="#94a3b8" />
                                <path d={`M ${width + 3} ${height - 10} L ${width + 5} ${height - 13} L ${width + 6} ${height - 10} Z`} fill="#94a3b8" />
                            </>
                        )}
                    </g>
                )}
            </svg>
        </div>
    );
};

export default GlassRod;
