import React from 'react';

interface LitmusBookletProps {
    fullness?: number; // Number of strips remaining (max 7)
    onClick?: (e: React.MouseEvent) => void;
    children?: React.ReactNode;
}

const LitmusBooklet: React.FC<LitmusBookletProps> = ({
    fullness = 7,
    onClick,
    children
}) => {

    return (
        <div 
            className="relative w-[3.125rem] h-[5rem] select-none cursor-pointer group"
            onClick={onClick}
            title={`Litmus Booklet (${fullness} strips left)`}
        >
            <svg viewBox="0 0 50 80" className="w-full h-full overflow-visible" fill="none">
                {/* Pure paper fan remains */}
                {children}
            </svg>

            {/* Quantity Badge */}
            {fullness > 0 && (
                <div className="absolute -top-1 -right-1 bg-slate-900 border border-slate-700 text-white text-[8px] w-4 h-4 rounded-full flex items-center justify-center font-bold shadow-md z-20">
                    {fullness}
                </div>
            )}
        </div>
    );
};

export default LitmusBooklet;
