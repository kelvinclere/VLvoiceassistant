import React from 'react';

interface LitmusPaperProps {
    litmusColor?: 'red' | 'blue' | 'original-red' | 'original-blue';
    originalLitmusColor?: 'red' | 'blue';
    isDipped?: boolean;
    isScaled?: boolean;
    rotation?: number;
    onClick?: (e: React.MouseEvent) => void;
    id?: string;
}

const LitmusPaper: React.FC<LitmusPaperProps> = ({
    litmusColor = 'original-red',
    originalLitmusColor,
    isDipped = false,
    isScaled = true,
    rotation = 0,
    onClick,
    id = "litmus"
}) => {
    const width = isScaled ? 0.47625 : 0.6125;
    const height = isScaled ? 3.6 : 4.2;
    
    const baseIdentity = originalLitmusColor || (litmusColor.includes('blue') ? 'blue' : 'red');
    const baseColor = baseIdentity === 'blue' ? '#888fd8' : '#fca5a5';
    const isPHChange = (baseIdentity === 'red' && litmusColor === 'blue') ||
        (baseIdentity === 'blue' && litmusColor === 'red');
    
    const getReactedColor = () => {
        const fullRed = '#fca5a5';
        const fullBlue = '#888fd8';
        const targetColor = litmusColor.includes('blue') ? fullBlue : fullRed;
        
        if (isPHChange) return targetColor;
        
        // Just wet: use a much lighter mid-tone for subtle effect
        return baseIdentity === 'blue' ? '#60a5fa' : '#f87171';
    };
    
    const reactedColor = getReactedColor();

    return (
        <div 
            className="relative select-none cursor-pointer transition-transform"
            style={{ 
                width: `${width}rem`, 
                height: `${height}rem`,
                transform: `rotate(${rotation}deg)`,
                transformOrigin: 'bottom center'
            }}
            onClick={onClick}
        >
            <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-full overflow-visible" fill="none">
                <defs>

                    


                    <linearGradient id={`wicking-grad-${id}-${litmusColor}`} x1="0%" y1="1" x2="0%" y2="0">
                        <stop offset="0%" stopColor={reactedColor} stopOpacity={litmusColor.includes('original') ? 0 : 1} />
                        <stop offset={isPHChange ? '94%' : '85%'} stopColor={reactedColor} stopOpacity={litmusColor.includes('original') ? 0 : 1} />
                        <stop offset="100%" stopColor={reactedColor} stopOpacity="0" />
                    </linearGradient>

                    <filter id={`wet-saturate-${id}`}>
                        <feColorMatrix type="matrix" values="1.05 0 0 0 0  0 1.05 0 0 0  0 0 1.05 0 0  0 0 0 1 0" />
                    </filter>
                </defs>

                {/* Main Paper Strip */}
                <rect 
                    x="0" y="0" width={width} height={height} 
                    fill={baseColor} rx="0.05" 
                    stroke="rgba(0,0,0,0.08)"
                    strokeWidth="0.05"
                    style={{ filter: 'drop-shadow(0 1px 1px rgba(0,0,0,0.15))' }}
                />
                
                {/* Dipped part */}
                <rect 
                    x="0" 
                    y={isDipped ? height/2 : height} 
                    width={width} 
                    height={isDipped ? height/2 : 0} 
                    fill={`url(#wicking-grad-${id}-${litmusColor})`}
                    rx="0.05" 
                    className="transition-all duration-[10000ms] ease-out"
                    style={{ filter: isDipped ? `url(#wet-saturate-${id})` : 'none' }}
                />
 
                {/* Wet overlay sheen */}
                <rect 
                    x="0" 
                    y={isDipped ? height/2 : height} 
                    width={width} 
                    height={isDipped ? height/2 : 0} 
                    fill="white" 
                    fillOpacity={isPHChange ? 0 : 0.1}
                    rx="0.05" 
                    className="transition-all duration-[10000ms] ease-out"
                />
            </svg>
        </div>
    );
};

export default LitmusPaper;
