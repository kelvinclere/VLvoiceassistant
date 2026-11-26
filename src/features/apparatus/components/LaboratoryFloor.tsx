import React from 'react';
import TileWall from './TileWall';

const LaboratoryFloor: React.FC = () => {
    return (
        <>
        <div className="absolute inset-0 pointer-events-none" style={{ zIndex: 4 }}>
            <TileWall />
        </div>
        <svg
            width="100%"
            height="100%"
            viewBox="0 0 800 600"
            className="absolute inset-0 pointer-events-none"
            style={{ zIndex: 5 }}
            preserveAspectRatio="none"
            xmlns="http://www.w3.org/2000/svg"
        >
            <defs>
                <pattern
                    id="floor-tiles"
                    x="0"
                    y="0"
                    width="20"
                    height="20"
                    patternUnits="userSpaceOnUse"
                    patternTransform="skewX(21.8) scale(1, 0.6)"
                >
                    <rect width="10" height="10" x="0" y="0" fill="#b0a191" stroke="#dcd4cc" strokeWidth="0.5" />
                    <rect width="10" height="10" x="10" y="0" fill="#c9c1b8" stroke="#dcd4cc" strokeWidth="0.5" />
                    <rect width="10" height="10" x="0" y="10" fill="#968a7f" stroke="#dcd4cc" strokeWidth="0.5" />
                    <rect width="10" height="10" x="10" y="10" fill="#dcd4cc" stroke="#dcd4cc" strokeWidth="0.5" />
                </pattern>
            </defs>

            {/* WALL/BENCH EDGE LINE */}
            <line x1="0" y1="300" x2="800" y2="300" stroke="#d8d2c8" strokeWidth="2" strokeOpacity="0.42" />

            {/* FLOOR SLIVER (Space to the left of the table) */}
            <path
                d="M 0 388 L 65 388 L 0 550 Z"
                fill="url(#floor-tiles)"
                stroke="#94a3b8"
                strokeWidth="0.5"
                strokeOpacity="0.3"
            />

            {/* WALL/FLOOR EDGE LINE */}
            <line x1="0" y1="388" x2="65" y2="388" stroke="#94a3b8" strokeWidth="1" strokeOpacity="0.5" />
        </svg>
        </>
    );
};

export default LaboratoryFloor;
