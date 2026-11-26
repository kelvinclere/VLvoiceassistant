import { useCallback, useEffect, useRef, useState } from 'react';

/* Minimal Web Speech API typings (not shipped in TypeScript's DOM lib). */
interface SpeechRecognitionAlternativeLike { transcript: string; confidence: number }
interface SpeechRecognitionResultLike { isFinal: boolean; length: number; [index: number]: SpeechRecognitionAlternativeLike }
interface SpeechRecognitionEventLike extends Event {
    resultIndex: number;
    results: { length: number; [index: number]: SpeechRecognitionResultLike };
}
interface SpeechRecognitionErrorEventLike extends Event { error: string }
interface SpeechRecognitionLike extends EventTarget {
    lang: string;
    continuous: boolean;
    interimResults: boolean;
    maxAlternatives: number;
    start(audioTrack?: MediaStreamTrack): void;
    stop(): void;
    abort(): void;
    onresult: ((event: SpeechRecognitionEventLike) => void) | null;
    onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
    onend: (() => void) | null;
    onstart: (() => void) | null;
}
type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

const getRecognitionCtor = (): SpeechRecognitionCtor | null => {
    const w = window as unknown as { SpeechRecognition?: SpeechRecognitionCtor; webkitSpeechRecognition?: SpeechRecognitionCtor };
    return w.SpeechRecognition || w.webkitSpeechRecognition || null;
};

export type ListeningStatus = 'off' | 'starting' | 'listening' | 'unsupported' | 'blocked' | 'error';

/** How long an interim transcript must stay unchanged before it is acted on early. */
const INTERIM_STABLE_MS = 450;
/** Delay before restarting recognition after the browser ends it. */
const RESTART_DELAY_MS = 40;
/** A result counts as "near" only if loud speech was heard this recently. */
const NEAR_VOICE_WINDOW_MS = 4000;
/** Speech must be this many times louder than the background noise to count as the nearest speaker. */
const NEAR_VOICE_RATIO = 2;
/** Absolute loudness floor (RMS, 0..1) for the nearest speaker. Kept low so quiet microphones still work. */
const NEAR_VOICE_MIN_RMS = 0.005;
/**
 * Final results the engine itself is this unsure about are dropped (only when it reports a confidence).
 * Kept low: short replies such as "yes" or "okay" often get low scores even when heard correctly.
 */
const MIN_CONFIDENCE = 0.08;
/** Time after the assistant stops talking before speech is accepted again (avoids hearing its own echo). */
const AFTER_SPEECH_GUARD_MS = 200;

export type RejectReason = 'too-quiet' | 'unsure';

interface UseSpeechOptions {
    lang: string;
    onCommand: (alternatives: string[]) => void;
    /**
     * Returns a key describing the command the alternatives mean, or null when they
     * are not a complete command yet. Used to act on interim speech without waiting
     * for the browser to finalise it, and to avoid running the same command twice.
     */
    commandKey?: (alternatives: string[]) => string | null;
    /** Only accept speech from the nearest (loudest) voice. */
    nearVoiceOnly?: boolean;
    /**
     * Called when speech was heard but is about to be ignored, so the learner can be told why.
     * Return true to accept it anyway (for example a clear "yes" the loudness check missed).
     */
    onRejected?: (reason: RejectReason, alternatives: string[]) => boolean;
}

export interface SpeakOptions {
    interrupt?: boolean;
    /** Called once the utterance has finished (or failed / was cancelled). */
    onEnd?: () => void;
}

/**
 * Watches the microphone level so speech from people further away (quieter than the
 * person at the device) can be ignored. Uses noise suppression and echo cancellation,
 * and turns off auto gain so distant voices are not boosted up to the same level.
 */
class VoiceLevelGate {
    private stream: MediaStream | null = null;
    private context: AudioContext | null = null;
    private frame = 0;
    private noiseFloor = 0.004;
    lastNearAt = 0;
    level = 0;

    get track(): MediaStreamTrack | null {
        return this.stream?.getAudioTracks()[0] ?? null;
    }

    get active() {
        return Boolean(this.stream);
    }

    async start() {
        if (this.stream || !navigator.mediaDevices?.getUserMedia) return;
        this.stream = await navigator.mediaDevices.getUserMedia({
            audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: false, channelCount: 1 },
        });
        const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!Ctx) return;
        this.context = new Ctx();
        const source = this.context.createMediaStreamSource(this.stream);
        const analyser = this.context.createAnalyser();
        analyser.fftSize = 1024;
        source.connect(analyser);
        const data = new Float32Array(analyser.fftSize);
        const tick = () => {
            analyser.getFloatTimeDomainData(data);
            let sum = 0;
            for (let i = 0; i < data.length; i += 1) sum += data[i] * data[i];
            const rms = Math.sqrt(sum / data.length);
            this.level = rms;
            // Noise floor follows quiet moments quickly and loud moments very slowly.
            const rate = rms < this.noiseFloor ? 0.05 : 0.0015;
            this.noiseFloor = Math.max(0.0005, this.noiseFloor + (rms - this.noiseFloor) * rate);
            if (rms >= NEAR_VOICE_MIN_RMS && rms >= this.noiseFloor * NEAR_VOICE_RATIO) this.lastNearAt = Date.now();
            this.frame = requestAnimationFrame(tick);
        };
        tick();
    }

    /** True when the nearest speaker was talking recently, or when the gate cannot measure. */
    heardNearVoice(windowMs = NEAR_VOICE_WINDOW_MS) {
        if (!this.context) return true;
        return Date.now() - this.lastNearAt <= windowMs;
    }

    stop() {
        cancelAnimationFrame(this.frame);
        this.stream?.getTracks().forEach(t => t.stop());
        void this.context?.close().catch(() => undefined);
        this.stream = null;
        this.context = null;
        this.lastNearAt = 0;
    }
}

export const useSpeech = ({ lang, onCommand, commandKey, nearVoiceOnly = true, onRejected }: UseSpeechOptions) => {
    const [status, setStatus] = useState<ListeningStatus>(() => (getRecognitionCtor() ? 'off' : 'unsupported'));
    const [interim, setInterim] = useState('');
    const [isSpeaking, setIsSpeaking] = useState(false);
    const [rate, setRate] = useState(0.95);

    const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
    const wantListeningRef = useRef(false);
    const speakingUntilRef = useRef(0);
    const onCommandRef = useRef(onCommand);
    const commandKeyRef = useRef(commandKey);
    const nearVoiceOnlyRef = useRef(nearVoiceOnly);
    const onRejectedRef = useRef(onRejected);
    const restartTimerRef = useRef<number | null>(null);
    const startRecognitionRef = useRef<() => void>(() => undefined);
    const gateRef = useRef<VoiceLevelGate | null>(null);
    const interimTimerRef = useRef<number | null>(null);
    /** Result index (within the current session) already acted on early, and the command it meant. */
    const earlyFiredRef = useRef<{ index: number; key: string } | null>(null);

    useEffect(() => {
        onCommandRef.current = onCommand;
        commandKeyRef.current = commandKey;
        nearVoiceOnlyRef.current = nearVoiceOnly;
        onRejectedRef.current = onRejected;
    }, [onCommand, commandKey, nearVoiceOnly, onRejected]);

    const clearInterimTimer = () => {
        if (interimTimerRef.current) window.clearTimeout(interimTimerRef.current);
        interimTimerRef.current = null;
    };

    const ensureGate = useCallback(async () => {
        if (!nearVoiceOnlyRef.current) {
            gateRef.current?.stop();
            gateRef.current = null;
            return null;
        }
        if (!gateRef.current) gateRef.current = new VoiceLevelGate();
        try {
            await gateRef.current.start();
        } catch {
            // Without our own mic stream we simply skip the loudness check.
            gateRef.current.stop();
            gateRef.current = null;
        }
        return gateRef.current;
    }, []);

    const startRecognition = useCallback(async () => {
        const Ctor = getRecognitionCtor();
        if (!Ctor) {
            setStatus('unsupported');
            return;
        }
        recognitionRef.current?.abort();
        clearInterimTimer();
        earlyFiredRef.current = null;
        setStatus('starting');
        await ensureGate();
        if (!wantListeningRef.current) return;

        const recognition = new Ctor();
        recognition.lang = lang;
        recognition.continuous = true;
        recognition.interimResults = true;
        recognition.maxAlternatives = 5;

        const assistantTalking = () => window.speechSynthesis?.speaking || Date.now() < speakingUntilRef.current;
        const isNear = (windowMs?: number) => !nearVoiceOnlyRef.current || !gateRef.current || gateRef.current.heardNearVoice(windowMs);

        recognition.onstart = () => setStatus('listening');
        recognition.onresult = (event) => {
            if (recognitionRef.current !== recognition) return;
            const talking = assistantTalking();
            let interimText = '';
            let interimIndex = -1;
            let interimAlternatives: string[] = [];
            for (let i = event.resultIndex; i < event.results.length; i += 1) {
                const result = event.results[i];
                const alternatives: string[] = [];
                for (let a = 0; a < result.length; a += 1) {
                    const text = result[a].transcript.trim();
                    if (text && !alternatives.includes(text)) alternatives.push(text);
                }
                if (result.isFinal) {
                    const early = earlyFiredRef.current;
                    if (early?.index === i) {
                        earlyFiredRef.current = null;
                        clearInterimTimer();
                        setInterim('');
                        // Already acted on; only run the final if it turned into a different command.
                        const key = commandKeyRef.current?.(alternatives) ?? null;
                        if (!key || key === early.key) continue;
                    }
                    if (talking || !alternatives[0]) continue;
                    // A result we already understand as a command is trusted even when the engine is unsure.
                    const understood = !!commandKeyRef.current?.(alternatives);
                    const confidence = result[0].confidence;
                    if (!understood && confidence > 0 && confidence < MIN_CONFIDENCE && !onRejectedRef.current?.('unsure', alternatives)) continue;
                    if (!isNear() && !onRejectedRef.current?.('too-quiet', alternatives)) continue;
                    clearInterimTimer();
                    setInterim('');
                    onCommandRef.current(alternatives);
                } else if (!talking && earlyFiredRef.current?.index !== i) {
                    interimText += result[0].transcript;
                    interimIndex = i;
                    interimAlternatives = alternatives;
                }
            }
            if (interimText && isNear()) setInterim(interimText);

            // Act on a complete-looking command once the speaker pauses briefly,
            // instead of waiting for the browser to finalise the sentence.
            clearInterimTimer();
            if (interimIndex >= 0 && commandKeyRef.current && interimAlternatives.length > 0) {
                const index = interimIndex;
                const alternatives = interimAlternatives;
                interimTimerRef.current = window.setTimeout(() => {
                    interimTimerRef.current = null;
                    if (recognitionRef.current !== recognition || assistantTalking() || !isNear(1500)) return;
                    if (earlyFiredRef.current?.index === index) return;
                    const key = commandKeyRef.current?.(alternatives) ?? null;
                    if (!key) return;
                    earlyFiredRef.current = { index, key };
                    setInterim('');
                    onCommandRef.current(alternatives);
                }, INTERIM_STABLE_MS);
            }
        };
        recognition.onerror = (event) => {
            if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
                wantListeningRef.current = false;
                setStatus('blocked');
            } else if (event.error !== 'no-speech' && event.error !== 'aborted') {
                setStatus('error');
            }
        };
        recognition.onend = () => {
            if (recognitionRef.current !== recognition) return;
            clearInterimTimer();
            earlyFiredRef.current = null;
            if (wantListeningRef.current) {
                // Browsers stop continuous recognition after silence; restart right away.
                restartTimerRef.current = window.setTimeout(() => {
                    if (!wantListeningRef.current) return;
                    try {
                        recognition.start();
                    } catch {
                        void startRecognitionRef.current();
                    }
                }, RESTART_DELAY_MS);
            } else {
                setStatus(current => (current === 'blocked' || current === 'unsupported' ? current : 'off'));
            }
        };

        recognitionRef.current = recognition;
        try {
            recognition.start();
        } catch {
            setStatus('error');
        }
    }, [lang, ensureGate]);

    useEffect(() => {
        startRecognitionRef.current = () => void startRecognition();
    }, [startRecognition]);

    const startListening = useCallback(() => {
        wantListeningRef.current = true;
        void startRecognition();
    }, [startRecognition]);

    const stopListening = useCallback(() => {
        wantListeningRef.current = false;
        if (restartTimerRef.current) window.clearTimeout(restartTimerRef.current);
        clearInterimTimer();
        recognitionRef.current?.stop();
        gateRef.current?.stop();
        gateRef.current = null;
        setInterim('');
        setStatus(current => (current === 'unsupported' ? current : 'off'));
    }, []);

    // Restart with the new language or voice filter if they change while listening.
    useEffect(() => {
        if (wantListeningRef.current) void startRecognition();
    }, [startRecognition, nearVoiceOnly]);

    useEffect(() => () => {
        wantListeningRef.current = false;
        if (restartTimerRef.current) window.clearTimeout(restartTimerRef.current);
        clearInterimTimer();
        recognitionRef.current?.abort();
        gateRef.current?.stop();
        window.speechSynthesis?.cancel();
    }, []);

    const speak = useCallback((text: string, options?: SpeakOptions) => {
        const synth = window.speechSynthesis;
        if (!synth || !text) {
            options?.onEnd?.();
            return;
        }
        if (options?.interrupt !== false) synth.cancel();
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.lang = lang;
        utterance.rate = rate;
        const voices = synth.getVoices();
        const voice = voices.find(v => v.lang === lang) || voices.find(v => v.lang.startsWith(lang.split('-')[0]));
        if (voice) utterance.voice = voice;
        let finished = false;
        const finish = () => {
            if (finished) return;
            finished = true;
            setIsSpeaking(false);
            speakingUntilRef.current = Date.now() + AFTER_SPEECH_GUARD_MS;
            options?.onEnd?.();
        };
        utterance.onstart = () => setIsSpeaking(true);
        utterance.onend = finish;
        utterance.onerror = finish;
        // Rough guard window in case onstart fires late.
        speakingUntilRef.current = Date.now() + Math.min(15000, 600 + text.length * 70);
        synth.speak(utterance);
    }, [lang, rate]);

    const cancelSpeech = useCallback(() => {
        window.speechSynthesis?.cancel();
        setIsSpeaking(false);
        speakingUntilRef.current = 0;
    }, []);

    return {
        status,
        interim,
        isSpeaking,
        rate,
        setRate,
        startListening,
        stopListening,
        speak,
        cancelSpeech,
        isSupported: status !== 'unsupported',
    };
};
