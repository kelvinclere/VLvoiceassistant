interface WorkbenchSinkProps {
    isFaucetOn: boolean;
    isStreamCaptured?: boolean;
    capturedStreamHeight?: number;
    isSinkOverflowing?: boolean;
    isSinkOverflowAggressive?: boolean;
    onFaucetToggle: () => void;
}

const WorkbenchSink = ({ isFaucetOn, isStreamCaptured = false, capturedStreamHeight, isSinkOverflowing = false, isSinkOverflowAggressive = false, onFaucetToggle }: WorkbenchSinkProps) => {
    const streamHeight = isStreamCaptured ? Math.max(10, Math.min(90, capturedStreamHeight ?? 42)) : 90;

    return (
        <div className="pointer-events-none absolute inset-0" style={{ zIndex: 50 }}>
            <svg
                width="100%"
                height="100%"
                viewBox="0 0 800 600"
                className="absolute inset-0 pointer-events-none"
                preserveAspectRatio="none"
                xmlns="http://www.w3.org/2000/svg"
            >
            <defs>
                <linearGradient id="bench-top-grad" x1="0%" y1="0%" x2="0%" y2="100%">
                    <stop offset="0%" stopColor="#94a3b8" />
                    <stop offset="100%" stopColor="#64748b" />
                </linearGradient>

                <linearGradient id="bench-side-grad" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#475569" />
                    <stop offset="100%" stopColor="#334155" />
                </linearGradient>

                <linearGradient id="bench-front-grad" x1="0%" y1="0%" x2="0%" y2="100%">
                    <stop offset="0%" stopColor="#cbd5e1" />
                    <stop offset="20%" stopColor="#f1f5f9" />
                    <stop offset="100%" stopColor="#94a3b8" />
                </linearGradient>

                <linearGradient id="silver-metallic" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#94a3b8" />
                    <stop offset="30%" stopColor="#f8fafc" />
                    <stop offset="50%" stopColor="#cbd5e1" />
                    <stop offset="70%" stopColor="#94a3b8" />
                    <stop offset="100%" stopColor="#475569" />
                </linearGradient>

                <filter id="faucet-shadow" x="-20%" y="-20%" width="140%" height="140%">
                    <feGaussianBlur in="SourceAlpha" stdDeviation="2" />
                    <feOffset dx="0" dy="2" result="offsetblur" />
                    <feComponentTransfer>
                        <feFuncA type="linear" slope="0.5" />
                    </feComponentTransfer>
                    <feMerge>
                        <feMergeNode />
                        <feMergeNode in="SourceGraphic" />
                    </feMerge>
                </filter>
            </defs>

            {/* BENCH SIDE FACE (LEFT EDGE) */}
            <path
                d="M 0 550 L 100 300 L 100 400 L 0 650 Z"
                fill="url(#bench-side-grad)"
                stroke="#1e293b"
                strokeWidth="1"
            />

            {/* BENCH TOP (Trapezoid for perspective) */}
            <path
                d="M 100 300 L 800 300 L 800 550 L 0 550 Z"
                fill="url(#bench-top-grad)"
                stroke="#475569"
                strokeWidth="1"
            />

            {/* BENCH FRONT */}
            <rect x="0" y="550" width="800" height="150" fill="url(#bench-front-grad)" />

            {/* DEPTH SHADOW & LIP */}
            <line x1="0" y1="550" x2="800" y2="550" stroke="#334155" strokeWidth="1" strokeOpacity="0.3" />
            <line x1="0" y1="551" x2="800" y2="551" stroke="#ffffff" strokeWidth="0.5" strokeOpacity="0.4" />

            {/* CORNER ACCENT */}
            <line x1="0" y1="550" x2="0" y2="700" stroke="#94a3b8" strokeWidth="1" strokeOpacity="0.5" />

            {/* SINK INTEGRATION */}
            <g transform="translate(600, 370) scale(0.82)">
                {/* Outer rim */}
                <polygon points="-10,5 230,5 215,-45 5,-45" fill="#e2e8f0" stroke="#000000" strokeWidth="2" />

                {/* Basin depth */}
                <polygon points="15,-38 205,-38 205,-2 15,-2" fill="rgba(0,0,0,0.1)" />
                <line x1="15" y1="-38" x2="15" y2="-2" stroke="#000000" strokeWidth="1.5" />
                <line x1="205" y1="-38" x2="205" y2="-2" stroke="#000000" strokeWidth="1.5" />
                <polygon points="5,-2 215,-2 205,-38 15,-38" fill="none" stroke="#000000" strokeWidth="2" />

                {/* Drain */}
                <circle cx="110" cy="-20" r="4" fill="#334155" />

                {isSinkOverflowing && (
                    <g opacity={isSinkOverflowAggressive ? '0.98' : '0.78'}>
                        <ellipse cx="110" cy="-28" rx={isSinkOverflowAggressive ? 78 : 48} ry={isSinkOverflowAggressive ? 10 : 7} fill="rgba(14,165,233,0.18)">
                            <animate attributeName="rx" values={isSinkOverflowAggressive ? '58;84;58' : '38;54;38'} dur={isSinkOverflowAggressive ? '0.22s' : '0.5s'} repeatCount="indefinite" />
                            <animate attributeName="opacity" values="0.72;0.28;0.72" dur={isSinkOverflowAggressive ? '0.22s' : '0.5s'} repeatCount="indefinite" />
                        </ellipse>
                        {isSinkOverflowAggressive && [76, 108, 140].map((x, index) => (
                            <g key={`splash-${x}`} transform={`translate(${x}, -12)`}>
                                <circle cx="0" cy="0" r="2.2" fill="#7dd3fc">
                                    <animate attributeName="cy" values="0;-14;2" dur={`${0.22 + index * 0.02}s`} repeatCount="indefinite" />
                                    <animate attributeName="opacity" values="0.9;0.35;0.9" dur={`${0.22 + index * 0.02}s`} repeatCount="indefinite" />
                                </circle>
                                <circle cx={index % 2 === 0 ? -8 : 8} cy="-2" r="1.7" fill="#bae6fd">
                                    <animate attributeName="cy" values="-2;-18;1" dur={`${0.2 + index * 0.018}s`} repeatCount="indefinite" />
                                    <animate attributeName="opacity" values="0.85;0.25;0.85" dur={`${0.2 + index * 0.018}s`} repeatCount="indefinite" />
                                </circle>
                            </g>
                        ))}
                        <ellipse cx="110" cy="-14" rx={isSinkOverflowAggressive ? 46 : 30} ry={isSinkOverflowAggressive ? 9 : 6} fill="rgba(56,189,248,0.22)">
                            <animate attributeName="rx" values={isSinkOverflowAggressive ? '36;52;36' : '24;34;24'} dur={isSinkOverflowAggressive ? '0.28s' : '0.55s'} repeatCount="indefinite" />
                            <animate attributeName="opacity" values="0.65;0.25;0.65" dur={isSinkOverflowAggressive ? '0.28s' : '0.55s'} repeatCount="indefinite" />
                        </ellipse>
                    </g>
                )}

                {/* Faucet water stream */}
                {isFaucetOn && (
                    <g transform="translate(65, -95)">
                        <path
                            d={`M 0,0 Q 0,${streamHeight * 0.25} 0,${streamHeight * 0.5} Q 0,${streamHeight * 0.75} 0,${streamHeight}`}
                            stroke="#0ea5e9"
                            strokeWidth="4"
                            strokeLinecap="round"
                            strokeOpacity="0.6"
                        >
                            <animate
                                attributeName="d"
                                values={`M 0,0 Q 0,${streamHeight * 0.25} 0,${streamHeight * 0.5} Q 0,${streamHeight * 0.75} 0,${streamHeight}; M 0,0 Q 2,${streamHeight * 0.25} 0,${streamHeight * 0.5} Q -2,${streamHeight * 0.75} 0,${streamHeight}; M 0,0 Q 0,${streamHeight * 0.25} 0,${streamHeight * 0.5} Q 0,${streamHeight * 0.75} 0,${streamHeight}`}
                                dur="0.2s"
                                repeatCount="indefinite"
                            />
                        </path>
                        <path
                            d={`M 0,0 L 0,${streamHeight}`}
                            stroke="white"
                            strokeWidth="1.5"
                            strokeOpacity="0.4"
                            strokeDasharray="5,10"
                        >
                            <animate
                                attributeName="stroke-dashoffset"
                                from="0"
                                to="-15"
                                dur="0.3s"
                                repeatCount="indefinite"
                            />
                        </path>
                        {isStreamCaptured && (
                            <g transform={`translate(0, ${streamHeight})`} opacity="0.86">
                                <ellipse cx="0" cy="0" rx="11" ry="3.5" fill="rgba(56,189,248,0.42)">
                                    <animate attributeName="rx" values="7;13;7" dur="0.45s" repeatCount="indefinite" />
                                    <animate attributeName="opacity" values="0.7;0.25;0.7" dur="0.45s" repeatCount="indefinite" />
                                </ellipse>
                                <circle cx="-6" cy="2" r="1.6" fill="#7dd3fc">
                                    <animate attributeName="cy" values="0;4;0" dur="0.35s" repeatCount="indefinite" />
                                </circle>
                                <circle cx="5" cy="1" r="1.4" fill="#bae6fd">
                                    <animate attributeName="cy" values="1;5;1" dur="0.38s" repeatCount="indefinite" />
                                </circle>
                            </g>
                        )}
                    </g>
                )}

                {/* Whole tap (base, arch, spout and knob) toggles the water on click */}
                <g
                    role="button"
                    aria-label={isFaucetOn ? 'Turn faucet off' : 'Turn faucet on'}
                    style={{ cursor: 'pointer', pointerEvents: 'auto' }}
                    onClick={(event) => {
                        event.stopPropagation();
                        onFaucetToggle();
                    }}
                >
                <title>{isFaucetOn ? 'Click to turn the tap off' : 'Click to turn the tap on'}</title>

                {/* High-arch lab faucet */}
                <g transform="translate(110, -45)" filter="url(#faucet-shadow)">
                    {/* Invisible wide hit area so the thin pipe is easy to click */}
                    <path
                        d="M 0,8 L 0,-60 C 0,-85 -45,-85 -45,-60 L -45,-44"
                        fill="none"
                        stroke="transparent"
                        strokeWidth="18"
                        strokeLinecap="round"
                        style={{ pointerEvents: 'stroke' }}
                    />
                    <rect x="-8" y="0" width="16" height="8" rx="1" fill="url(#silver-metallic)" stroke="#334155" strokeWidth="0.5" />
                    <path
                        d="M 0,0 L 0,-60 C 0,-85 -45,-85 -45,-60 L -45,-50"
                        fill="none"
                        stroke="url(#silver-metallic)"
                        strokeWidth="6"
                        strokeLinecap="round"
                    />
                    <rect x="-48" y="-50" width="6" height="5" fill="#475569" stroke="#334155" strokeWidth="0.5" />
                </g>

                {/* Cold-water knob */}
                <g transform="translate(150, -47)">
                    <circle cx="0" cy="4" r="12" fill="transparent" />
                    <circle cx="0" cy="4" r="7" fill={isFaucetOn ? '#bfdbfe' : '#cbd5e1'} stroke="#000000" strokeWidth="1.5" />
                    <circle cx="0" cy="4" r="2" fill="#3b82f6" />
                    {isFaucetOn && (
                        <circle cx="0" cy="4" r="10" fill="none" stroke="#38bdf8" strokeWidth="1.5" opacity="0.7">
                            <animate attributeName="r" values="8;12;8" dur="0.9s" repeatCount="indefinite" />
                            <animate attributeName="opacity" values="0.8;0.15;0.8" dur="0.9s" repeatCount="indefinite" />
                        </circle>
                    )}
                </g>
                </g>
            </g>
            </svg>

            <button
                type="button"
                aria-label={isFaucetOn ? 'Turn faucet off' : 'Turn faucet on'}
                title={isFaucetOn ? 'Turn faucet off' : 'Turn faucet on'}
                className="pointer-events-auto absolute h-8 w-8 -translate-x-1/2 -translate-y-1/2 rounded-full border-0 bg-transparent p-0"
                style={{
                    left: '86.9%',
                    top: '57%'
                }}
                onClick={(event) => {
                    event.stopPropagation();
                    onFaucetToggle();
                }}
            />
        </div>
    );
};

export default WorkbenchSink;
