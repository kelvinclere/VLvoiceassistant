import React from 'react';

interface SignLanguageToggleProps {
    enabled: boolean;
    onChange: (enabled: boolean) => void;
    /** Visible label, e.g. "Sign language (KSL)". */
    label?: string;
    className?: string;
}

/** A clearly labelled on/off switch for the sign language interpreter. */
const SignLanguageToggle: React.FC<SignLanguageToggleProps> = ({
    enabled,
    onChange,
    label = 'Sign language (KSL)',
    className = '',
}) => (
    <button
        type="button"
        role="switch"
        aria-checked={enabled}
        onClick={() => onChange(!enabled)}
        className={`inline-flex items-center gap-2 rounded-md border px-2 py-1 text-xs font-bold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ${
            enabled ? 'border-blue-700 bg-blue-50 text-blue-900' : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
        } ${className}`}
    >
        <span
            aria-hidden="true"
            className={`relative inline-block h-4 w-7 rounded-full transition-colors ${enabled ? 'bg-blue-700' : 'bg-slate-300'}`}
        >
            <span className={`absolute top-0.5 h-3 w-3 rounded-full bg-white transition-all ${enabled ? 'left-3.5' : 'left-0.5'}`} />
        </span>
        {label}
    </button>
);

export default SignLanguageToggle;
