import React from "react";

interface ReagentBottleProps {
  size?: number;
  fullness?: number;
  rotation?: number;
  label?: string;
  isSqueezed?: boolean;
  onMouseDown?: (e: React.MouseEvent) => void;
  id?: string;
  pouringProgress?: number;
}

import LiquidStream from '../../lab-simulation/components/LiquidStream';

const ReagentBottle: React.FC<ReagentBottleProps> = ({
  size = 100,
  fullness = 100,
  rotation = 0,
  label = "Reagent",
  onMouseDown,
  id = "reagent-bottle",
  pouringProgress = 0,
}) => {
  const uniqueId = React.useId().replace(/:/g, "-");
  const svgId = `${id}-${uniqueId}`;
  const remBase = size / 16;
  const width = `${remBase}rem`;
  const height = `${remBase * 1.5}rem`;

  return (
    <div
      className="relative select-none"
      style={{ width, height }}
      onMouseDown={onMouseDown}
    >
      <svg
        viewBox="0 0 100 150"
        className="w-full h-full"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        style={{ overflow: "visible" }}
      >
        <defs>
          {/* Amber Glass Gradient */}
          <linearGradient
            id={`${svgId}-glass-grad`}
            x1="0%"
            y1="0%"
            x2="100%"
            y2="0%"
          >
            <stop offset="0%" stopColor="#451a03" />
            <stop offset="20%" stopColor="#92400e" />
            <stop offset="50%" stopColor="#d97706" stopOpacity="0.8" />
            <stop offset="80%" stopColor="#92400e" />
            <stop offset="100%" stopColor="#451a03" />
          </linearGradient>

          {/* Liquid Gradient */}
          <linearGradient
            id={`${svgId}-liquid-grad`}
            x1="0%"
            y1="0%"
            x2="0%"
            y2="100%"
          >
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.2" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0.4" />
          </linearGradient>

          {/* Clip path for the bottle interior */}
          <clipPath id={`${svgId}-bottle-shape`}>
            <path
              d="
                            M 25 140 
                            L 75 140 
                            Q 85 140 85 130 
                            L 85 60 
                            Q 85 50 70 45 
                            L 62 42 
                            L 62 35 
                            L 38 35 
                            L 38 42 
                            L 30 45 
                            Q 15 50 15 60 
                            L 15 130 
                            Q 15 140 25 140 Z
                        "
            />
          </clipPath>
        </defs>

        <g
          transform={`rotate(${rotation} 50 75)`}
          className="transition-transform duration-150 origin-center"
        >
          {/* --- LIQUID --- */}
          <g clipPath={`url(#${svgId}-bottle-shape)`}>
            {fullness > 0 && (
              <path
                d={`M 0 150 L 100 150 L 100 ${140 - fullness * 0.9} L 0 ${140 - fullness * 0.9} Z`}
                fill={`url(#${svgId}-liquid-grad)`}
                className="transition-all duration-300"
              />
            )}
          </g>

          {/* --- BOTTLE BODY --- */}
          <path
            d="
                            M 25 140 
                            L 75 140 
                            Q 85 140 85 130 
                            L 85 60 
                            Q 85 50 70 45 
                            L 62 42 
                            L 62 35 
                            L 38 35 
                            L 38 42 
                            L 30 45 
                            Q 15 50 15 60 
                            L 15 130 
                            Q 15 140 25 140 Z
                        "
            fill={`url(#${svgId}-glass-grad)`}
            stroke="#451a03"
            strokeWidth="1"
            opacity="0.9"
          />

          {/* Glass Gloss Highlight */}
          <path
            d="M 22 65 L 22 125"
            stroke="white"
            strokeWidth="3"
            strokeLinecap="round"
            opacity="0.2"
          />

          {/* Bottle sticker */}
          <g transform="translate(50, 95)">
            <rect
              x="-35"
              y="-15"
              width="70"
              height="30"
              rx="3"
              fill="white"
              fillOpacity="0.95"
              stroke="#94a3b8"
              strokeWidth="0.5"
            />
            <foreignObject x="-32" y="-12" width="64" height="24">
              <div className="w-full h-full flex items-center justify-center text-center leading-[1.1] px-0.5">
                <span className="text-[9px] font-black text-slate-800 break-words line-clamp-2">
                  {label}
                </span>
              </div>
            </foreignObject>
          </g>

        </g>
      </svg>

      {/* Liquid Stream (Only when pouring) */}
      {pouringProgress > 0 && (
        <div
          className="absolute pointer-events-none z-[-1]"
          style={{
            left: rotation < 0 ? "0.5rem" : "calc(100% - 1.5rem)",
            top: "1.5rem",
            transform: `rotate(${-rotation}deg)`,
            transformOrigin: "top center",
          }}
        >
          <LiquidStream color="rgba(255, 255, 255, 0.4)" height={6} width={4} />
        </div>
      )}
    </div>
  );
};

export default ReagentBottle;
