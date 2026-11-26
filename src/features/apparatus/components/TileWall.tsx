import React from 'react';

const TILE_PITCH = 84;
const TILE_WIDTH = 79;
const TILE_HEIGHT = 25;
const ROW_HEIGHT = 29;
const tileColumns = Array.from({ length: 14 }, (_, index) => (index - 2) * TILE_PITCH);

interface TileWallProps {
    viewBoxHeight?: number;
}

const TileWall: React.FC<TileWallProps> = ({ viewBoxHeight = 600 }) => {
    const rowCount = Math.ceil(viewBoxHeight / ROW_HEIGHT) + 2;
    const rows = Array.from({ length: rowCount }, (_, index) => index - 1);

    return (
        <svg
            width="100%"
            height="100%"
            viewBox={`0 0 800 ${viewBoxHeight}`}
            className="absolute inset-0 pointer-events-none"
            preserveAspectRatio="none"
            xmlns="http://www.w3.org/2000/svg"
        >
            <defs>
                <linearGradient id="tile-wall-face" x1="0%" y1="0%" x2="0%" y2="100%">
                    <stop offset="0%" stopColor="#ffffff" />
                    <stop offset="55%" stopColor="#fffdf8" />
                    <stop offset="100%" stopColor="#fbf7ef" />
                </linearGradient>
                <linearGradient id="tile-wall-bevel" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="rgba(255,255,255,0.85)" />
                    <stop offset="45%" stopColor="rgba(255,255,255,0)" />
                    <stop offset="100%" stopColor="rgba(120,113,108,0.1)" />
                </linearGradient>
                <filter id="tile-wall-soft-shadow" x="-8%" y="-12%" width="116%" height="124%">
                    <feDropShadow dx="0.35" dy="0.8" stdDeviation="0.6" floodColor="#a8a29e" floodOpacity="0.12" />
                </filter>
            </defs>

            <rect x="0" y="0" width="800" height={viewBoxHeight} fill="#f7f2ea" />
            {rows.map(rowIndex => {
                const y = rowIndex * ROW_HEIGHT;
                const offsetX = rowIndex % 2 === 0 ? 0 : TILE_PITCH / 2;

                return (
                    <g key={rowIndex} transform={`translate(${offsetX}, ${y})`}>
                        {tileColumns.map(x => (
                            <g key={`${rowIndex}-${x}`} filter="url(#tile-wall-soft-shadow)">
                                <rect x={x + 1.5} y="1.5" width={TILE_WIDTH} height={TILE_HEIGHT} rx="3" fill="url(#tile-wall-face)" stroke="#eee8dd" strokeWidth="1" />
                                <path d={`M ${x + 6} 6 H ${x + TILE_WIDTH - 2} V 10 H ${x + 10} V 22 H ${x + 6} Z`} fill="url(#tile-wall-bevel)" opacity="0.46" />
                                <path d={`M ${x + 8} 5 H ${x + TILE_WIDTH - 5}`} stroke="#ffffff" strokeWidth="1.6" strokeLinecap="round" opacity="0.66" />
                                <path d={`M ${x + 5} 23 H ${x + TILE_WIDTH - 1}`} stroke="#e3ddd2" strokeWidth="0.8" strokeLinecap="round" opacity="0.24" />
                            </g>
                        ))}
                    </g>
                );
            })}
            <rect x="0" y="0" width="800" height={viewBoxHeight} fill="#fffdf8" opacity="0.1" />
        </svg>
    );
};

export default TileWall;
