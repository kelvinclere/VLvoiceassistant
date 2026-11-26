import React from 'react';

const PHScale: React.FC = () => {
    const scaleItems = [
        { ph: 0, color: '#e81e25' },
        { ph: 1, color: '#f16522' },
        { ph: 2, color: '#f7941d' },
        { ph: 3, color: '#fff200' },
        { ph: 4, color: '#8dc63f' },
        { ph: 5, color: '#4fb848' },
        { ph: 6, color: '#00a651' },
        { ph: 7, color: '#009444' },
        { ph: 8, color: '#00a99d' },
        { ph: 9, color: '#00aeef' },
        { ph: 10, color: '#2e3192' },
        { ph: 11, color: '#262262' },
        { ph: 12, color: '#662d91' },
        { ph: 13, color: '#440e62' },
        { ph: 14, color: '#2b0a3d' },
    ];

    return (
        <div className="relative group" style={{ width: '26.25rem', height: '11.25rem' }}>
            <div className="absolute inset-0 bg-white p-4 rounded-2xl border border-slate-200 shadow-2xl flex flex-col gap-4">
                <div className="flex items-center justify-between px-1">
                    <span className="text-xs font-black text-slate-800 uppercase tracking-widest">pH Color Scale</span>
                    <div className="h-px flex-1 mx-4 bg-slate-200" />
                </div>

                <div className="flex gap-0.5 justify-center items-end flex-1 pb-6">
                    {scaleItems.map((item) => (
                        <div key={item.ph} className="flex flex-col items-center group/item relative flex-1">
                            {/* pH Number */}
                            <span className="text-[10px] font-black text-slate-900 mb-1">{item.ph}</span>
                            
                            {/* Color Block */}
                            <div 
                                className="w-full h-16 border-x border-white/20 shadow-sm transition-transform group-hover/item:scale-y-110 origin-bottom"
                                style={{ backgroundColor: item.color }}
                            />
                        </div>
                    ))}
                </div>

                {/* Brackets/Grouping indicators */}
                <div className="absolute bottom-10 left-4 right-4 flex justify-between px-2">
                    <div className="flex-1 border-b-2 border-slate-300 h-2 mr-2 relative">
                        <span className="absolute -bottom-5 left-1/2 -translate-x-1/2 text-[9px] font-bold text-slate-400 uppercase">Acidic</span>
                    </div>
                    <div className="w-8 border-b-2 border-slate-900 h-2 mx-1 relative">
                        <span className="absolute -bottom-5 left-1/2 -translate-x-1/2 text-[9px] font-black text-slate-900 uppercase">Neutral</span>
                    </div>
                    <div className="flex-1 border-b-2 border-slate-300 h-2 ml-2 relative">
                        <span className="absolute -bottom-5 left-1/2 -translate-x-1/2 text-[9px] font-bold text-slate-400 uppercase">Alkaline</span>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default PHScale;
