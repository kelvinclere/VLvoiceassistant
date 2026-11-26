import React from 'react';

interface LiquidStreamProps {
    color: string;
    height: number; // in rem
    width?: number; // in px
    className?: string;
    style?: React.CSSProperties;
}

const LiquidStream: React.FC<LiquidStreamProps> = ({ 
    color, 
    height, 
    width = 4, 
    className = "",
    style = {}
}) => {
    return (
        <div 
            className={`pointer-events-none ${className}`}
            style={{
                width: `${width}px`,
                height: `${height}rem`,
                backgroundColor: color,
                opacity: 0.5,
                boxShadow: `0 0 12px ${color}, 0 0 4px white`,
                borderRadius: '999px',
                filter: 'blur(1px)',
                maskImage: 'linear-gradient(to bottom, black 0%, black 40%, transparent 75%)',
                WebkitMaskImage: 'linear-gradient(to bottom, black 0%, black 40%, transparent 75%)',
                ...style
            }}
        >
            {/* Subtle flow animation using a gradient overlay */}
            <div className="w-full h-full relative overflow-hidden">
                <div 
                    className="absolute inset-0 w-full"
                    style={{
                        height: '200%',
                        background: `linear-gradient(to bottom, 
                            transparent, 
                            rgba(255,255,255,0.4) 25%, 
                            transparent 50%, 
                            rgba(255,255,255,0.4) 75%, 
                            transparent
                        )`,
                        animation: 'flow 0.5s linear infinite'
                    }}
                />
            </div>
            <style>{`
                @keyframes flow {
                    0% { transform: translateY(-50%); }
                    100% { transform: translateY(0%); }
                }
            `}</style>
        </div>
    );
};

export default LiquidStream;
