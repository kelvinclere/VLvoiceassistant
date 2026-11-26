import React from 'react';
import { Info } from 'lucide-react';

interface InfoTooltipProps {
    title: string;
    text: string;
    align?: 'center' | 'left' | 'right';
}

const InfoTooltip: React.FC<InfoTooltipProps> = ({ title, text, align = 'center' }) => (
    <div className="group relative inline-flex items-center ml-1">
        <Info size={12} className="text-sky-500/60 group-hover:text-sky-500 cursor-help" />
        <div className={`absolute top-full ${align === 'center' ? 'left-1/2 -translate-x-1/2' :
            align === 'right' ? 'right-0' : 'left-0'
            } mt-2 px-3 py-2 bg-slate-800 text-white text-[10px] rounded-lg opacity-0 group-hover:opacity-100 transition-all duration-200 whitespace-normal w-40 pointer-events-none border border-white/10 shadow-xl z-[110] leading-relaxed`}>
            <div className={`absolute bottom-full ${align === 'center' ? 'left-1/2 -translate-x-1/2' :
                align === 'right' ? 'right-1' : 'left-1'
                } border-8 border-transparent border-b-slate-800`} />
            <p className="font-bold text-sky-400 mb-0.5">{title}</p>
            {text}
        </div>
    </div>
);

export default InfoTooltip;
