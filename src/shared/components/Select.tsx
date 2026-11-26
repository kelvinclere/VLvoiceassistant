import React from 'react';

interface SelectProps {
    value: string;
    options: string[];
    placeholder: string;
    onChange: (val: string) => void;
    disabled?: boolean;
    className?: string;
}

const Select: React.FC<SelectProps> = ({ value, options, placeholder, onChange, disabled, className = "" }) => (
    <div className={`relative w-full h-full ${className}`}>
        <select
            disabled={disabled}
            value={value || ''}
            onChange={(e) => onChange(e.target.value)}
            className="w-full bg-white/50 border border-slate-200 rounded px-2 py-1 outline-none font-inherit text-slate-950 text-[0.8rem] hover:bg-white transition-colors focus:border-sky-400 focus:bg-white appearance-none cursor-pointer"
        >
            <option value="" disabled>{placeholder}</option>
            {options.map(opt => (
                <option key={opt} value={opt}>{opt}</option>
            ))}
        </select>
        <div className="absolute right-1 top-1/2 -translate-y-1/2 pointer-events-none opacity-40">
            <svg width="8" height="8" viewBox="0 0 10 10">
                <path d="M0 3 L5 8 L10 3" fill="none" stroke="currentColor" strokeWidth="2" />
            </svg>
        </div>
    </div>
);

export default Select;
