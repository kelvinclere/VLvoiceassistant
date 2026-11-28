import React, { useRef, useState } from 'react';
import { EyeOff, Maximize2, Minimize2, Pause, Play, RotateCcw } from 'lucide-react';
import { isReviewedClip, type SignSegment } from './types';

interface SignLanguageWindowProps {
    /** What the window can show, e.g. Intro, Safety and the current step. */
    segments: SignSegment[];
    /** Segment shown at first and again whenever `followKey` changes. */
    defaultSegmentId: string;
    /**
     * Changes when the learner moves to another step. The window then switches back to
     * the default segment (the current step) and plays its clip.
     */
    followKey: string;
    /** Hide the interpreter (the learner can turn it back on with the toggle). */
    onHide: () => void;
    /** Sign language name shown in the window, e.g. "KSL". */
    languageLabel?: string;
    /** Extra class for placement by the page that uses it. */
    className?: string;
}

/**
 * A TV-style sign language interpreter window: one video at a time, with play, pause,
 * replay, enlarge and hide controls that work by mouse, touch and keyboard.
 * It knows nothing about a particular lab, so any lab can pass its own segments.
 *
 * Keyboard (when focus is inside the window): K play/pause, R replay, F enlarge,
 * Escape return to normal size.
 */
const SignLanguageWindow: React.FC<SignLanguageWindowProps> = ({
    segments,
    defaultSegmentId,
    followKey,
    onHide,
    languageLabel = 'KSL',
    className = '',
}) => {
    const videoRef = useRef<HTMLVideoElement | null>(null);
    const [selectedId, setSelectedId] = useState(defaultSegmentId);
    const [seenFollowKey, setSeenFollowKey] = useState(followKey);
    const [enlarged, setEnlarged] = useState(false);
    const [playing, setPlaying] = useState(false);
    /** Video URLs that failed to load in this session. */
    const [failedSrcs, setFailedSrcs] = useState<string[]>([]);

    // New step: go back to the step's own clip (adjusting state during render, not in an effect).
    if (seenFollowKey !== followKey) {
        setSeenFollowKey(followKey);
        setSelectedId(defaultSegmentId);
    }

    const segment = segments.find(s => s.id === selectedId) ?? segments.find(s => s.id === defaultSegmentId) ?? segments[0];
    const clip = segment && isReviewedClip(segment.clip) && !failedSrcs.includes(segment.clip.src) ? segment.clip : null;
    const isPlaying = !!clip && playing;

    const togglePlay = () => {
        const video = videoRef.current;
        if (!video) return;
        if (video.paused) void video.play().catch(() => undefined);
        else video.pause();
    };
    const replay = () => {
        const video = videoRef.current;
        if (!video) return;
        video.currentTime = 0;
        void video.play().catch(() => undefined);
    };

    const onKeyDown = (event: React.KeyboardEvent<HTMLElement>) => {
        if (event.altKey || event.ctrlKey || event.metaKey) return;
        const key = event.key.toLowerCase();
        if (key === 'escape' && enlarged) {
            event.preventDefault();
            setEnlarged(false);
        } else if (key === 'f') {
            event.preventDefault();
            setEnlarged(current => !current);
        } else if (clip && key === 'k') {
            event.preventDefault();
            togglePlay();
        } else if (clip && key === 'r') {
            event.preventDefault();
            replay();
        }
    };

    const controlClass = 'flex h-9 min-w-9 items-center justify-center gap-1 rounded-md px-2 text-xs font-bold text-white hover:bg-white/15 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-amber-300 disabled:cursor-not-allowed disabled:opacity-40';

    return (
        <section
            className={`sign-language-window ${enlarged ? 'is-enlarged' : ''} ${className}`}
            aria-label={`Sign language (${languageLabel}) interpreter`}
            onKeyDown={onKeyDown}
        >
            <div className="sign-language-head flex items-center justify-between gap-2 px-2 pt-1.5">
                <span className="rounded bg-amber-400 px-1.5 py-0.5 text-[0.65rem] font-black tracking-wide text-slate-950">
                    {languageLabel}
                </span>
                {segments.length > 1 && (
                    <div className="flex min-w-0 flex-wrap justify-end gap-1" role="group" aria-label="Choose what to watch">
                        {segments.map(s => (
                            <button
                                key={s.id}
                                type="button"
                                onClick={() => setSelectedId(s.id)}
                                aria-pressed={s.id === segment?.id}
                                className={`rounded px-1.5 py-0.5 text-[0.68rem] font-bold focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-300 ${
                                    s.id === segment?.id ? 'bg-white text-slate-950' : 'text-slate-200 hover:bg-white/15'
                                }`}
                            >
                                {s.label}
                            </button>
                        ))}
                    </div>
                )}
            </div>

            <div className="sign-language-screen">
                {clip ? (
                    <video
                        key={clip.src}
                        onLoadStart={() => setPlaying(false)}
                        ref={videoRef}
                        src={clip.src}
                        poster={clip.poster}
                        autoPlay
                        muted
                        playsInline
                        preload="metadata"
                        aria-label={`${languageLabel} interpreter video: ${segment?.label ?? ''}`}
                        onPlay={() => setPlaying(true)}
                        onPause={() => setPlaying(false)}
                        onEnded={() => setPlaying(false)}
                        onError={() => {
                            setPlaying(false);
                            setFailedSrcs(current => (current.includes(clip.src) ? current : [...current, clip.src]));
                        }}
                        onClick={togglePlay}
                    >
                        {clip.captionsSrc && <track kind="captions" src={clip.captionsSrc} srcLang="en" label="English" />}
                    </video>
                ) : (
                    <p className="px-3 text-center text-sm font-semibold text-slate-100" role="status">
                        {segment?.unavailableMessage ?? `${languageLabel} video unavailable for this step.`}
                    </p>
                )}
            </div>

            {segment?.description && (
                // Written version of a section that is not a procedure step (e.g. the safety briefing).
                <p className="sign-language-text">{segment.description}</p>
            )}

            <div className="sign-language-controls flex items-center gap-0.5 px-1 pb-1" role="toolbar" aria-label={`${languageLabel} video controls`}>
                <button
                    type="button"
                    className={controlClass}
                    onClick={togglePlay}
                    disabled={!clip}
                    aria-label={isPlaying ? 'Pause sign language video' : 'Play sign language video'}
                    title={isPlaying ? 'Pause (K)' : 'Play (K)'}
                >
                    {isPlaying ? <Pause size={16} /> : <Play size={16} />}
                </button>
                <button
                    type="button"
                    className={controlClass}
                    onClick={replay}
                    disabled={!clip}
                    aria-label="Replay sign language video"
                    title="Replay (R)"
                >
                    <RotateCcw size={16} />
                </button>
                <button
                    type="button"
                    className={controlClass}
                    onClick={() => setEnlarged(current => !current)}
                    aria-pressed={enlarged}
                    aria-label={enlarged ? 'Make sign language window smaller' : 'Enlarge sign language window'}
                    title={enlarged ? 'Smaller (F or Escape)' : 'Enlarge (F)'}
                >
                    {enlarged ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
                </button>
                <span className="min-w-0 flex-1 truncate px-1 text-[0.7rem] font-semibold text-slate-300" aria-hidden="true">
                    {segment?.label}
                </span>
                <button
                    type="button"
                    className={controlClass}
                    onClick={onHide}
                    aria-label="Hide sign language window"
                    title="Hide"
                >
                    <EyeOff size={16} /> Hide
                </button>
            </div>
        </section>
    );
};

export default SignLanguageWindow;
