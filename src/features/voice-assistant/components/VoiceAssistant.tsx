import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, ChevronUp, Hash, ListOrdered, Mic, MicOff, RotateCcw, Send, Volume2 } from 'lucide-react';
import type { ApparatusItem } from '../../../shared/types/lab';
import type { LabActivity } from '../../types/activities';
import { ACTIVITY_2_SAMPLES, HOUSEHOLD_SAMPLES, STANDARD_REFERENCE_SAMPLES } from '../../../shared/constants/lab';
import { parseCommand, parseRecord, type Intent, type ItemRef, type ObservationField, type PlaceTarget } from '../commandParser';
import { VirtualHand, getElementCenter, type Point } from '../virtualHand';
import { useSpeech } from '../useSpeech';
import { OFF_TOPIC_REPLY } from '../labKnowledge';

type ActivityId = 'Activity 1' | 'Activity 2' | 'Activity 3' | 'Activity 4';

interface VoiceAssistantProps {
    activeActivity: ActivityId;
    activity: LabActivity;
    activeStep: number;
    completedSteps: number[];
    apparatusList: ApparatusItem[];
    labFeedback: string;
    workspaceRef: React.RefObject<HTMLDivElement | null>;
    cabinetRef: React.RefObject<HTMLDivElement | null>;
    onUndo: () => void;
    onRedo: () => void;
    onReset: () => void;
    onActivityChange: (activity: ActivityId) => void;
    onTableChange: (sample: string, field: ObservationField, value: string) => void;
    /** Tells the layout which procedure step (1-based) is being read aloud, or null. */
    onReadingStepChange?: (step: number | null) => void;
}

interface Badge {
    id: string;
    n: number;
    x: number;
    y: number;
}

interface Candidate {
    id: string;
    n: number;
    element: HTMLElement;
    item: ApparatusItem | undefined;
    name: string;
}

type PendingChoice = {
    intent: Intent;
    candidates: Candidate[];
};

const LANGUAGES = [
    { code: 'en-KE', label: 'English (Kenya)' },
    { code: 'en-GB', label: 'English (UK)' },
    { code: 'en-US', label: 'English (US)' },
    { code: 'sw-KE', label: 'Kiswahili (commands in English)' },
];

const STORAGE_ENABLED = 'lab-voice-enabled';
const STORAGE_LANG = 'lab-voice-lang';
const STORAGE_NUMBERS = 'lab-voice-numbers';
const STORAGE_NEAR_VOICE = 'lab-voice-near-only';

/** Intents that need the whole sentence, so they are never run from half-heard speech. */
const NEEDS_FULL_SENTENCE = new Set<Intent['type']>(['unknown', 'ask', 'record', 'verify', 'click']);

/** Key for the command a set of alternatives means, or null if it is not yet a complete command. */
const earlyCommandKey = (alternatives: string[]) => {
    for (const alt of alternatives) {
        const intent = parseCommand(alt);
        if (!NEEDS_FULL_SENTENCE.has(intent.type)) return JSON.stringify(intent);
    }
    return null;
};

// ---------- Replies while the procedure is being read step by step ----------

type WalkReply = 'confirm' | 'repeat' | 'back' | 'hint' | 'skip' | 'exit';

/**
 * Words that mean "yes, go on". Includes what speech engines commonly hear instead of
 * "okay" / "yes" (ok, okey, o k, kay, yeah, yep...) and Kiswahili replies (sawa, ndio).
 */
const CONFIRM_WORDS = new Set([
    'yes', 'yess', 'yea', 'yeah', 'yeh', 'yah', 'ya', 'yep', 'yup', 'yas', 'aye',
    'ok', 'okay', 'okey', 'okie', 'oky', 'oki', 'okk', 'o', 'k', 'kay', 'kk', 'hokay', 'ochay',
    'alright', 'alrighty', 'right', 'sure', 'fine', 'good', 'great', 'cool', 'got', 'understood', 'understand',
    'done', 'confirm', 'confirmed', 'correct', 'next', 'continue', 'proceed', 'ready', 'go', 'ahead', 'on', 'carry',
    'sawa', 'ndio', 'ndiyo', 'naam', 'endelea', 'poa',
]);
/** Words that may surround a reply without changing its meaning. */
const FILLER_WORDS = new Set([
    'please', 'thanks', 'thank', 'you', 'i', 'it', 'its', 'that', 'is', 'the', 'a', 'step', 'lab', 'assistant',
    'um', 'uh', 'umm', 'uhm', 'hmm', 'mm', 'oh', 'so', 'well', 'and', 'very', 'all', 'then', 'now', 'lets', 'let', 'us',
    'me', 'have', 'heard', 'asante', 'tafadhali',
]);
const REPEAT_RE = /^(repeat|repeat (it|that|again|the step|step)|again|say (it|that) again|once more|one more time|pardon|sorry|what|huh|come again|i (did not|didnt) (hear|get|understand)( (it|that))?|no|nope|not yet|rudia|tena)$/;
const BACK_RE = /^(back|go back|previous( step)?|last step|before that)$/;
const HINT_RE = /^(hint|give me a hint|explain|explain (it|that)|help|more detail|tell me more)$/;
const SKIP_RE = /^(skip|skip (it|this|this step|step|that)|next one|move on|i (will|ll) do (it|this|that)( myself)?|let me do (it|this|that))$/;
const EXIT_RE = /^(stop|stop reading|stop (the )?(procedure|steps|guide|guiding)|skip (the )?(procedure|steps|reading)|enough|cancel|quiet|be quiet|shut up|i know)$/;

const walkTokens = (text: string) =>
    text.toLowerCase().replace(/[’']/g, '').replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim();

const classifyWalkReply = (alternatives: string[]): WalkReply | null => {
    for (const alt of alternatives) {
        const text = walkTokens(alt);
        if (!text) continue;
        const words = text.split(' ');
        if (words.length <= 6 && words.some(w => CONFIRM_WORDS.has(w)) && words.every(w => CONFIRM_WORDS.has(w) || FILLER_WORDS.has(w))) return 'confirm';
        // Drop politeness so "please repeat" or "lab, stop reading" still match.
        const core = text.replace(/\b(please|can you|could you|lab|assistant|um|uh|oh|so|well)\b/g, ' ').replace(/\s+/g, ' ').trim();
        if (REPEAT_RE.test(core)) return 'repeat';
        if (BACK_RE.test(core)) return 'back';
        if (HINT_RE.test(core)) return 'hint';
        if (SKIP_RE.test(core)) return 'skip';
        if (EXIT_RE.test(core)) return 'exit';
    }
    return null;
};

/** Re-prompt this long after a step was read if the learner has not answered. */
const WALK_REPROMPT_MS = 12000;

const NO_EXTRACT = 'There is no hibiscus extract yet. Prepare it in Activity 1 and put the beaker back on the shelf first';

const endSentence = (text: string) => (/[.!?]$/.test(text.trim()) ? text.trim() : `${text.trim()}.`);

const readStorage = (key: string) => {
    try {
        return window.localStorage.getItem(key);
    } catch {
        return null;
    }
};
const writeStorage = (key: string, value: string) => {
    try {
        window.localStorage.setItem(key, value);
    } catch {
        /* storage unavailable: preference is just not remembered */
    }
};

const wait = (ms: number) => new Promise<void>(resolve => window.setTimeout(resolve, ms));

const TYPE_WORDS: Record<string, string[]> = {
    'test-tube': ['test', 'tube', 'testtube'],
    'test-tube-rack': ['rack', 'stand', 'holder'],
    dropper: ['dropper', 'pipette', 'droplet'],
    'reagent-bottle': ['bottle', 'reagent', 'solution'],
    beaker: ['beaker', 'glass', 'container'],
    mortar: ['mortar', 'bowl'],
    pestle: ['pestle', 'grinder', 'crusher'],
    funnel: ['funnel'],
    'filter-paper': ['filter', 'paper'],
    'petri-dish': ['petri', 'dish', 'petals', 'hibiscus', 'flowers', 'flower'],
    'litmus-booklet': ['litmus', 'booklet', 'book', 'pad'],
    'litmus-paper': ['litmus', 'paper', 'strip'],
    'trash-can': ['trash', 'bin', 'dustbin', 'can', 'waste', 'rubbish'],
    'glass-rod': ['glass', 'rod', 'stirrer', 'stirring'],
    'ph-meter': ['ph', 'meter'],
    'ph-scale': ['ph', 'scale', 'chart'],
};
/** Words that, when spoken, must match the item type for it to count. */
const STRONG_TYPE_WORDS = new Set(['tube', 'rack', 'dropper', 'pipette', 'bottle', 'beaker', 'mortar', 'pestle', 'funnel', 'filter', 'petri', 'dish', 'booklet', 'strip', 'trash', 'bin', 'dustbin', 'rod', 'stirrer']);
const IGNORED_WORDS = new Set(['the', 'a', 'an', 'of', 'with', 'my', 'this', 'that', 'percent', 'and', 'from', 'out']);

/** Widths (rem) the lab's own drop rules use for each type, so placement matches them. */
const MODEL_WIDTH: Record<string, number> = {
    mortar: 17.5, beaker: 15, 'petri-dish': 12.5, funnel: 12.5, dropper: 2.1, 'reagent-bottle': 10,
    'test-tube': 3, 'litmus-paper': 0.5,
};
const modelWidth = (item?: ApparatusItem, asTarget = false) => {
    if (!item) return 15;
    if (item.id === 'beaker-water') return 6.9;
    if (asTarget && item.type === 'test-tube') return 34.5 / 16;
    return MODEL_WIDTH[item.type] ?? 15;
};
/** Where (rem, relative to the target's top) the held item's top should sit. */
const modelTopOffset = (held?: ApparatusItem, target?: ApparatusItem) => {
    const opening = target?.type === 'test-tube' ? 0.4 : target?.type === 'mortar' ? 2.1 : 0.8;
    if (held?.type === 'dropper') return opening - 6.05 + 0.3;
    if (held?.type === 'litmus-paper') return opening - 3.6 + 1.2;
    if (held?.type === 'mortar') return -7;
    if (held?.type === 'filter-paper') return -2;
    return -5;
};

/** Where the working tip of a probe sits (rem from its top-left), as the lab measures it on drop. */
const PROBE_TIP: Record<string, { x: number; y: number }> = {
    dropper: { x: 1.05, y: 6.05 },
    'litmus-paper': { x: 0.24, y: 3.6 },
};
/** Depth (rem below the target's top) the probe tip should reach. */
const probeDepth = (probe: string, target?: ApparatusItem) => {
    if (probe === 'litmus-paper') return 1.6;
    if (target?.type === 'mortar') return 2.1;
    if (target?.type === 'beaker') return target.label === 'Hibiscus Extract' ? 2.5 : 0.8;
    return 0.6;
};

/** Approximate sizes (rem) the lab uses when it centres a drop on the pointer. */
const POINTER_CENTRED_SIZE: Record<string, { width: number; height: number }> = {
    dropper: { width: 1.2, height: 3.5 },
    'litmus-paper': { width: 0.5, height: 3.6 },
    'test-tube': { width: 34.5 / 16, height: 7.2 },
};

const tokenize = (text: string) => text.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(Boolean);

const describeItem = (item: ApparatusItem | undefined, name: string) => {
    if (!item) return name;
    const parts = [name];
    if (item.type === 'test-tube' || item.type === 'beaker' || item.type === 'dropper') {
        parts.push(item.fullness > 0 ? `${Math.round(item.fullness)} percent full` : 'empty');
        if (item.hasIndicator) parts.push('with indicator added');
    }
    if (item.type === 'mortar') {
        if ((item.petalLevel || 0) > 0) parts.push(`has petals, ground ${Math.round(item.grindLevel || 0)} percent`);
        if (item.fullness > 0) parts.push('has liquid');
    }
    if (item.type === 'litmus-paper' && item.litmusColor) parts.push(`colour ${item.litmusColor.replace('original-', '')}`);
    if (item.type === 'filter-paper') parts.push(['flat', 'folded in half', 'folded into a cone'][item.foldLevel || 0] || 'flat');
    if (item.isDirty) parts.push('needs cleaning');
    if (item.isStored) parts.push(`in the cabinet${item.storage ? `, shelf ${item.storage.shelfIndex + 1}` : ''}`);
    return parts.join(', ');
};

const HELP_GROUPS: Array<{ title: string; examples: string[] }> = [
    { title: 'Find things', examples: ['what is on the bench', 'what is 4', 'open the cabinet', 'show numbers'] },
    { title: 'Move apparatus', examples: ['take out 3', 'move 3 onto 7', 'put the lemon juice dropper in test tube 2', 'put 5 away', 'throw away 9', 'rinse 6'] },
    { title: 'Step by step', examples: ['pick up 3', 'left / right / up / down', 'a little left', 'over 7', 'drop', 'put it back'] },
    { title: 'Actions', examples: ['squeeze 4', 'tear 2', 'dip 8', 'fold 5', 'grind', 'stir 6', 'shake 6'] },
    { title: 'Results table', examples: ['open the table', 'record vinegar red litmus red', 'record vinegar is acid', 'verify vinegar'] },
    { title: 'Guidance', examples: ['read procedure (then say okay or yes after each step)', 'what next', 'hint', 'repeat', 'stop reading', 'speak slower'] },
    { title: 'Ask about the science', examples: ['what is an acid', 'what is an indicator', 'what does blue litmus do', 'how do I know if it is a base', 'why grind the petals'] },
    { title: 'Lab', examples: ['undo', 'redo', 'reset', 'next activity', 'activity 3', 'okay', 'go to sleep', 'wake up'] },
];

const VoiceAssistant: React.FC<VoiceAssistantProps> = ({
    activeActivity,
    activity,
    activeStep,
    completedSteps,
    apparatusList,
    labFeedback,
    workspaceRef,
    cabinetRef,
    onUndo,
    onRedo,
    onReset,
    onActivityChange,
    onTableChange,
    onReadingStepChange,
}) => {
    const [enabled, setEnabled] = useState(() => readStorage(STORAGE_ENABLED) === 'true' || new URLSearchParams(window.location.search).get('voice') === 'on');
    const [lang, setLang] = useState(() => readStorage(STORAGE_LANG) || (navigator.language?.startsWith('en') ? navigator.language : 'en-KE'));
    // Numbers are shown by default (with or without voice) until the learner hides them.
    const [numbersPref, setNumbersPref] = useState<'auto' | 'on' | 'off'>(() => {
        const stored = readStorage(STORAGE_NUMBERS);
        return stored === 'off' || stored === 'false' ? 'off' : 'on';
    });
    const showNumbers = numbersPref === 'on' || (numbersPref === 'auto' && enabled);
    const setShowNumbers = useCallback((show: boolean) => {
        const next = show ? 'on' : 'off';
        setNumbersPref(next);
        writeStorage(STORAGE_NUMBERS, next);
    }, []);
    const [nearVoiceOnly, setNearVoiceOnly] = useState(() => readStorage(STORAGE_NEAR_VOICE) !== 'false');
    const [expanded, setExpanded] = useState(true);
    const [showHelp, setShowHelp] = useState(false);
    const [asleep, setAsleep] = useState(false);
    const [busy, setBusy] = useState(false);
    const [heard, setHeard] = useState('');
    const [reply, setReply] = useState('');
    const [typed, setTyped] = useState('');
    const [badges, setBadges] = useState<Badge[]>([]);

    const handRef = useRef<VirtualHand | null>(null);
    const apparatusRef = useRef(apparatusList);
    const numberMapRef = useRef(new Map<string, number>());
    const nextNumberRef = useRef(1);
    const lastItemIdRef = useRef<string | null>(null);
    const heldItemIdRef = useRef<string | null>(null);
    const heldStartRef = useRef<Point | null>(null);
    /** Held item's size and the pointer's offset from its top-left, measured before grabbing
     *  (the element moves around while a drag is active, so it cannot be measured later). */
    const heldGeometryRef = useRef<{ offsetX: number; offsetY: number; width: number; height: number } | null>(null);
    const pendingRef = useRef<PendingChoice | null>(null);
    const lastReplyRef = useRef('');
    const busyRef = useRef(false);
    const queueRef = useRef<string[][]>([]);
    const asleepRef = useRef(false);
    /** Step-by-step reading of the procedure: which step (0-based) is waiting for "okay". */
    const walkRef = useRef<{ index: number; reprompted: boolean; performing?: boolean; failed?: boolean } | null>(null);
    /** Performs a procedure step in the lab; set once the lab actions below are defined. */
    const performStepRef = useRef<(index: number) => Promise<void>>(async () => undefined);
    const completedStepsRef = useRef(completedSteps);
    /** Whether a step (0-based) counts as done; refined once the step plans are defined. */
    const stepDoneRef = useRef<(index: number) => boolean>(index => completedStepsRef.current.includes(index + 1));
    /** Whether a step (0-based) is one the learner does themselves (recording observations). */
    const learnerStepRef = useRef<(index: number) => boolean>(() => false);
    const walkTokenRef = useRef(0);
    const walkTimerRef = useRef<number | null>(null);
    const [walkStep, setWalkStep] = useState<number | null>(null);
    /** Shown when speech was heard but ignored, so the learner knows to speak up. */
    const [captureNote, setCaptureNote] = useState('');
    const activityRef = useRef(activity);
    const onReadingStepChangeRef = useRef(onReadingStepChange);

    useEffect(() => {
        activityRef.current = activity;
        onReadingStepChangeRef.current = onReadingStepChange;
        completedStepsRef.current = completedSteps;
    }, [activity, onReadingStepChange, completedSteps]);

    useEffect(() => {
        apparatusRef.current = apparatusList;
    }, [apparatusList]);

    useEffect(() => {
        asleepRef.current = asleep;
    }, [asleep]);

    useEffect(() => {
        handRef.current = new VirtualHand();
        return () => handRef.current?.destroy();
    }, []);

    // Numbers restart for every activity so they stay small and predictable.
    useEffect(() => {
        numberMapRef.current = new Map();
        nextNumberRef.current = 1;
        lastItemIdRef.current = null;
        pendingRef.current = null;
    }, [activeActivity]);

    const handleCommandRef = useRef<(alternatives: string[]) => void>(() => undefined);
    const commandKey = useCallback((alternatives: string[]) => {
        if (walkRef.current) {
            const reply = classifyWalkReply(alternatives);
            if (reply) return `walk:${reply}`;
        }
        return earlyCommandKey(alternatives);
    }, []);
    const onRejected = useCallback((reason: 'too-quiet' | 'unsure', alternatives: string[]) => {
        // While reading the procedure, a short "yes" / "okay" is accepted even if it was quiet.
        if (walkRef.current && classifyWalkReply(alternatives)) return true;
        setCaptureNote(reason === 'too-quiet'
            ? `Heard "${alternatives[0]}" but it was too quiet. Move closer to the microphone, or switch to "Hear all voices".`
            : `Not sure I heard "${alternatives[0]}" correctly. Please say it again, clearly.`);
        return false;
    }, []);
    const speech = useSpeech({
        lang,
        nearVoiceOnly,
        commandKey,
        onRejected,
        onCommand: useCallback((alts: string[]) => handleCommandRef.current(alts), []),
    });
    const { speak, startListening, stopListening, status } = speech;

    const say = useCallback((text: string, onEnd?: () => void) => {
        lastReplyRef.current = text;
        setReply(text);
        speak(text, { onEnd });
    }, [speak]);

    // ---------- Reading the procedure step by step ----------

    const clearWalkTimer = useCallback(() => {
        if (walkTimerRef.current) window.clearTimeout(walkTimerRef.current);
        walkTimerRef.current = null;
    }, []);

    const setWalk = useCallback((index: number | null) => {
        walkRef.current = index === null ? null : { index, reprompted: false };
        setWalkStep(index);
        onReadingStepChangeRef.current?.(index === null ? null : index + 1);
    }, []);

    /** After a step has been read, gently ask once more if the learner says nothing. */
    const armReprompt = useCallback((token: number) => {
        clearWalkTimer();
        if (walkTokenRef.current !== token || !walkRef.current) return;
        walkTimerRef.current = window.setTimeout(() => {
            walkTimerRef.current = null;
            const walk = walkRef.current;
            if (walkTokenRef.current !== token || !walk || walk.reprompted || busyRef.current) return;
            walk.reprompted = true;
            say('Say okay or yes when you are ready for the next step, or say repeat to hear it again.');
        }, WALK_REPROMPT_MS);
    }, [clearWalkTimer, say]);

    const readWalkStep = useCallback((index: number, prefix = '') => {
        const steps = activityRef.current.steps;
        const step = steps[index];
        if (!step) return;
        setWalk(index);
        const last = index === steps.length - 1;
        const ask = stepDoneRef.current(index)
            ? 'This step is already done. Say okay to continue.'
            : learnerStepRef.current(index)
                ? `${last ? 'That is the last step. ' : ''}This step is for you to do. Say okay and I will open the table and tell you how.`
                : `${last ? 'That is the last step. ' : ''}Say okay or yes, and I will do it.`;
        const token = ++walkTokenRef.current;
        clearWalkTimer();
        say(`${prefix}Step ${index + 1} of ${steps.length}. ${endSentence(step.txt)} ${ask}`, () => armReprompt(token));
    }, [armReprompt, clearWalkTimer, say, setWalk]);

    const startWalkthrough = useCallback((prefix = '') => {
        const { label, steps } = activityRef.current;
        if (steps.length === 0) {
            say(`${prefix}This activity has no steps.`);
            return;
        }
        // Start at the first step that is not done yet.
        const first = steps.findIndex((_, i) => !stepDoneRef.current(i));
        const start = first === -1 ? 0 : first;
        const where = start > 0 ? `You are on step ${start + 1}. ` : '';
        readWalkStep(start, `${prefix}${endSentence(label)} There ${steps.length === 1 ? 'is 1 step' : `are ${steps.length} steps`}. I will read them one at a time. After each step, say okay or yes, and I will do it in the lab. ${where}`);
    }, [readWalkStep, say]);

    const endWalkthrough = useCallback(() => {
        walkTokenRef.current += 1;
        clearWalkTimer();
        if (walkRef.current) setWalk(null);
    }, [clearWalkTimer, setWalk]);

    const readStepRef = useRef<() => string>(() => '');

    /** Read the step after `index`, or finish when it was the last one. */
    const advanceWalk = useCallback((index: number, prefix = '') => {
        const steps = activityRef.current.steps;
        if (index < steps.length - 1) {
            readWalkStep(index + 1, prefix);
            return;
        }
        endWalkthrough();
        const allDone = steps.every((_, i) => stepDoneRef.current(i));
        say(`${prefix}That was the last step of ${activityRef.current.label}.${allDone ? ' Say "next activity" when you are ready.' : ` ${readStepRef.current()}`}`);
    }, [endWalkthrough, readWalkStep, say]);

    const handleWalkReply = useCallback(async (reply: WalkReply) => {
        const walk = walkRef.current;
        if (!walk || walk.performing) return;
        const steps = activityRef.current.steps;
        switch (reply) {
            case 'confirm':
                // "Okay" means: do this step now, then read the next one.
                walk.performing = true;
                try {
                    await performStepRef.current(walk.index);
                } finally {
                    if (walkRef.current) walkRef.current.performing = false;
                }
                return;
            case 'skip':
                advanceWalk(walk.index, 'Okay, skipping that step. ');
                return;
            case 'repeat':
                readWalkStep(walk.index);
                return;
            case 'back':
                readWalkStep(Math.max(0, walk.index - 1));
                return;
            case 'hint': {
                const hint = steps[walk.index]?.hint;
                if (!hint) {
                    readWalkStep(walk.index, 'There is no extra hint for this step. ');
                    return;
                }
                const token = ++walkTokenRef.current;
                walk.reprompted = false;
                say(`Hint: ${endSentence(hint)} Say okay to continue.`, () => armReprompt(token));
                return;
            }
            case 'exit':
                endWalkthrough();
                say(`Okay, I stopped reading. ${readStepRef.current()} Say "read procedure" to hear the steps again.`);
        }
    }, [advanceWalk, armReprompt, endWalkthrough, readWalkStep, say]);

    /** A lab pop-up is open: its own "okay" / "yes" buttons take priority over the walkthrough. */
    const labDialogOpen = () =>
        Array.from(document.querySelectorAll('[role="dialog"]')).some(d => !d.closest('.voice-assistant-panel'));

    // ---------- Finding apparatus on screen ----------

    const getNumber = useCallback((id: string) => {
        let n = numberMapRef.current.get(id);
        if (!n) {
            n = nextNumberRef.current;
            nextNumberRef.current += 1;
            numberMapRef.current.set(id, n);
        }
        return n;
    }, []);

    const isElementVisible = (element: HTMLElement) => {
        const rect = element.getBoundingClientRect();
        if (rect.width < 2 || rect.height < 2) return false;
        if (rect.bottom < 0 || rect.right < 0 || rect.top > window.innerHeight || rect.left > window.innerWidth) return false;
        const cx = Math.min(window.innerWidth - 1, Math.max(0, rect.left + rect.width / 2));
        const cy = Math.min(window.innerHeight - 1, Math.max(0, rect.top + rect.height / 2));
        const top = document.elementFromPoint(cx, cy);
        if (!top || element.contains(top)) return true;
        // Only a closed cabinet door or an open pop-up really hides an item; other
        // decorative layers over the bench should not hide its number.
        if (top.closest('button[aria-label*="door of cabinet shelf"]')) return false;
        if (top.closest('[role="dialog"]') && !element.closest('[role="dialog"]')) return false;
        return true;
    };

    /**
     * Things tucked inside a holder (strips in a litmus booklet, the dropper in a reagent bottle)
     * are not separate apparatus to the learner, so they get no number until they are taken out.
     */
    const isTucked = (item?: ApparatusItem) => {
        if (!item?.parentId) return false;
        const parent = apparatusRef.current.find(a => a.id === item.parentId);
        return parent?.type === 'litmus-booklet' || parent?.type === 'reagent-bottle';
    };

    const getCandidates = useCallback((includeHidden = false, includeTucked = false): Candidate[] => {
        // Whole items first, then things inside them, so the main apparatus get the small numbers.
        const isChild = (el: HTMLElement) => !!apparatusRef.current.find(a => a.id === el.dataset.apparatusId)?.parentId;
        const allElements = Array.from(document.querySelectorAll<HTMLElement>('[data-apparatus-id]'));
        const elements = [...allElements.filter(el => !isChild(el)), ...allElements.filter(isChild)];
        // Give every whole item its number in a fixed order up front, so numbers do not depend
        // on which cabinet door happened to be open first.
        allElements.forEach(el => {
            if (!isChild(el)) getNumber(el.dataset.apparatusId!);
        });
        const result: Candidate[] = [];
        const seen = new Set<string>();
        for (const element of elements) {
            const id = element.dataset.apparatusId!;
            if (seen.has(id)) continue;
            const item = apparatusRef.current.find(a => a.id === id);
            // Hidden items only count when they are whole items stored behind a cabinet door.
            if (!isElementVisible(element) && !(includeHidden && item?.isStored && !item.parentId)) continue;
            const tucked = isTucked(item);
            if (tucked && !includeTucked) continue;
            seen.add(id);
            // Tucked items only get a number once they come out (0 means "no number yet").
            const n = tucked ? numberMapRef.current.get(id) || 0 : getNumber(id);
            result.push({ id, n, element, item, name: element.dataset.apparatusName || item?.label || id });
        }
        return result;
    }, [getNumber]);

    const findElement = (id: string) =>
        document.querySelector<HTMLElement>(`[data-apparatus-id="${CSS.escape(id)}"]`);

    const scoreCandidate = (candidate: Candidate, words: string[]) => {
        const item = candidate.item;
        const typeWords = item ? TYPE_WORDS[item.type] || [] : [];
        const extra = candidate.id === 'beaker-water' ? ['wash', 'bottle', 'water', 'distilled'] : [];
        const haystack = new Set([
            ...tokenize(candidate.name),
            ...tokenize(item?.label || ''),
            ...tokenize(item?.contentLabel || ''),
            ...tokenize(item?.tooltip || ''),
            ...typeWords,
            ...extra,
        ]);
        // "test tube 2" means a tube, not the rack that is also named "Test Tube Rack".
        if (item?.type === 'test-tube-rack' && !words.some(w => ['rack', 'stand', 'holder'].includes(w))) return -1;
        let score = 0;
        for (const word of words) {
            if (haystack.has(word) || (word.endsWith('s') && haystack.has(word.slice(0, -1)))) score += 1;
            else if (STRONG_TYPE_WORDS.has(word)) return -1; // asked for a different kind of thing
        }
        return score;
    };

    type Resolution = { ok: true; candidate: Candidate } | { ok: false; message: string; choices?: Candidate[] };

    const resolveRef = useCallback((ref: ItemRef, prefer?: 'stored' | 'bench'): Resolution => {
        if (ref.kind === 'it') {
            const id = heldItemIdRef.current || lastItemIdRef.current;
            const element = id ? findElement(id) : null;
            if (!id || !element) return { ok: false, message: 'I am not sure which item you mean. Say its number.' };
            const item = apparatusRef.current.find(a => a.id === id);
            return { ok: true, candidate: { id, n: getNumber(id), element, item, name: element.dataset.apparatusName || id } };
        }

        const all = getCandidates(true, ref.kind === 'name');
        if (ref.kind === 'number') {
            const match = all.find(c => c.n === ref.n);
            return match ? { ok: true, candidate: match } : { ok: false, message: `I cannot see number ${ref.n}. Say "show numbers" or "what is on the bench".` };
        }

        let phrase = ref.phrase;
        let ordinal: number | undefined;
        const trailing = phrase.match(/^(.*\D)\s(\d{1,2})$/);
        if (trailing) {
            phrase = trailing[1];
            ordinal = Number(trailing[2]);
        }
        const words = tokenize(phrase).filter(w => !IGNORED_WORDS.has(w));
        if (words.length === 0) return { ok: false, message: 'Which item? Say its number or its name.' };

        const visible = all.filter(c => isElementVisible(c.element) || c.item?.isStored);
        const scored = visible
            .map(c => ({ c, score: scoreCandidate(c, words) }))
            .filter(s => s.score > 0);
        if (scored.length === 0) return { ok: false, message: `I could not find ${phrase}. Say "what is on the bench" to hear the numbers.` };
        const best = Math.max(...scored.map(s => s.score));
        let matches = scored.filter(s => s.score === best).map(s => s.c);
        // Prefer the copy that makes sense: stored ones when taking out, bench ones otherwise.
        const preferred = matches.filter(c => (prefer === 'stored' ? !!c.item?.isStored : !c.item?.isStored));
        if (preferred.length > 0 && preferred.length < matches.length) matches = preferred;

        if (ordinal !== undefined) {
            const byBadge = matches.find(c => c.n === ordinal);
            if (byBadge) return { ok: true, candidate: byBadge };
            const ordered = [...matches].sort((a, b) => a.element.getBoundingClientRect().left - b.element.getBoundingClientRect().left);
            if (ordered[ordinal - 1]) return { ok: true, candidate: ordered[ordinal - 1] };
        }
        if (matches.length === 1) return { ok: true, candidate: matches[0] };
        const shown = matches.slice(0, 8);
        return {
            ok: false,
            message: `There are ${matches.length} matches: ${shown.map(c => (c.n ? `number ${c.n}, ${c.name}` : `the ${c.name} ${c.item?.type.replace(/-/g, ' ') || ''}`)).join('; ')}. Which number?`,
            choices: matches,
        };
    }, [getCandidates, getNumber]);

    // ---------- Number badges ----------

    useEffect(() => {
        if (!showNumbers) return;
        const update = () => {
            const next: Badge[] = [];
            for (const c of getCandidates()) {
                const rect = (c.element.firstElementChild as HTMLElement | null)?.getBoundingClientRect() || c.element.getBoundingClientRect();
                const badge = { id: c.id, n: c.n, x: Math.max(4, rect.left + rect.width / 2), y: Math.max(4, rect.top) };
                // Nudge badges sideways so numbers never sit on top of each other.
                for (let guard = 0; guard < 6 && next.some(b => Math.abs(b.x - badge.x) < 24 && Math.abs(b.y - badge.y) < 20); guard += 1) {
                    badge.x += 26;
                }
                next.push(badge);
            }
            next.sort((a, b) => a.n - b.n);
            setBadges(prev => {
                if (prev.length === next.length && prev.every((b, i) => b.id === next[i].id && Math.abs(b.x - next[i].x) < 1 && Math.abs(b.y - next[i].y) < 1)) return prev;
                return next;
            });
        };
        update();
        const interval = window.setInterval(update, 350);
        return () => window.clearInterval(interval);
    }, [showNumbers, getCandidates, activeActivity]);

    // ---------- Cabinet doors ----------

    const setShelfDoors = useCallback(async (open: boolean, shelf?: number) => {
        const verb = open ? 'Open' : 'Close';
        const buttons = Array.from(document.querySelectorAll<HTMLButtonElement>(`button[aria-label^="${verb} "][aria-label*="door of cabinet shelf"]`))
            .filter(b => shelf === undefined || b.getAttribute('aria-label')!.endsWith(`shelf ${shelf}`));
        buttons.forEach(b => b.click());
        if (buttons.length > 0) await wait(650);
        return buttons.length;
    }, []);

    const ensureReachable = useCallback(async (candidate: Candidate) => {
        if (isElementVisible(candidate.element)) return candidate.element;
        const shelf = candidate.item?.storage?.shelfIndex;
        if (candidate.item?.isStored && shelf !== undefined) {
            await setShelfDoors(true, shelf + 1);
        }
        const element = findElement(candidate.id);
        return element && isElementVisible(element) ? element : element;
    }, [setShelfDoors]);

    // ---------- Placement geometry ----------

    const remPx = () => parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;

    const findFreeBenchPoint = useCallback((excludeId?: string): Point | null => {
        const workspace = workspaceRef.current?.getBoundingClientRect();
        if (!workspace) return null;
        // Compare the whole footprint of the item being placed with every item already on the
        // bench (edges, not centres), so wide things like racks and the trash can are avoided.
        const placing = excludeId ? findElement(excludeId)?.getBoundingClientRect() : undefined;
        const halfW = Math.min(workspace.width * 0.25, (placing?.width || 60) / 2);
        const halfH = Math.min(workspace.height * 0.2, (placing?.height || 60) / 2);
        const occupied = getCandidates()
            .filter(c => c.id !== excludeId && !c.item?.isStored && !c.item?.parentId)
            .map(c => {
                const r = c.element.getBoundingClientRect();
                // Keep well clear of the trash can: things dropped over it are thrown away.
                const margin = c.item?.type === 'trash-can' ? 24 : 0;
                return { left: r.left - margin, right: r.right + margin, top: r.top - margin, bottom: r.bottom + margin };
            });
        // The lab empties droppers squeezed over the sink, so nothing should overlap its zone.
        const sinkLeft = workspace.left + workspace.width * (525 / 800) - 6;
        const gap = (r: { left: number; right: number; top: number; bottom: number }, p: Point) => Math.hypot(
            Math.max(r.left - (p.x + halfW), 0, (p.x - halfW) - r.right),
            Math.max(r.top - (p.y + halfH), 0, (p.y - halfH) - r.bottom),
        );
        let best: Point | null = null;
        let bestDistance = -1;
        for (let fx = 0.1; fx <= 0.64; fx += 0.03) {
            for (const fy of [0.68, 0.6, 0.76, 0.84]) {
                const point = { x: workspace.left + workspace.width * fx, y: workspace.top + workspace.height * fy };
                // The bench narrows towards the back, so keep the whole item inside its front area.
                const benchLeft = workspace.left + workspace.width * 0.13;
                if (point.x - halfW < benchLeft || point.x + halfW > sinkLeft || point.y + halfH > workspace.bottom - 8) continue;
                const distance = occupied.length ? Math.min(...occupied.map(r => gap(r, point))) : 9999;
                // Prefer the upper rows (closer to the usual working area) when spots are equally free.
                if (distance > bestDistance + 4) {
                    bestDistance = distance;
                    best = point;
                }
            }
        }
        return best || { x: workspace.left + workspace.width * 0.3, y: workspace.top + workspace.height * 0.68 };
    }, [getCandidates, workspaceRef]);

    const sinkPoint = useCallback((): Point | null => {
        const workspace = workspaceRef.current?.getBoundingClientRect();
        if (!workspace) return null;
        return { x: workspace.left + workspace.width * (657 / 800), y: workspace.top + workspace.height * (372 / 600) };
    }, [workspaceRef]);

    const isTargetGlowing = (targetId: string) => {
        const glowing = apparatusRef.current.filter(a => a.isReceiving);
        // Only the target itself, or something it holds (a tube in a rack), counts.
        const related = glowing.find(a => a.id === targetId) || glowing.find(a => a.parentId === targetId);
        if (!related) return null;
        return related.receivingStatus === 'invalid' ? 'invalid' : 'valid';
    };

    /**
     * Where the lab's drop rules think a target is. Tubes in a rack are drawn 1.5x larger
     * (scaled from the rack's bottom centre) than the positions the lab computes for them,
     * so map the drawn box back into the lab's own coordinates.
     */
    const getLabRect = useCallback((targetId: string) => {
        const element = findElement(targetId);
        if (!element) return null;
        const drawn = element.getBoundingClientRect();
        const target = apparatusRef.current.find(a => a.id === targetId);
        const parent = target?.parentId ? apparatusRef.current.find(a => a.id === target.parentId) : undefined;
        const rackElement = parent?.type === 'test-tube-rack' && !parent.isStored ? findElement(parent.id) : null;
        if (!rackElement) return { left: drawn.left, top: drawn.top, width: drawn.width, height: drawn.height };
        const rack = rackElement.getBoundingClientRect();
        const originX = rack.left + rack.width / 2;
        const originY = rack.bottom;
        const scale = 1.5;
        return {
            left: originX + (drawn.left - originX) / scale,
            top: originY + (drawn.top - originY) / scale,
            width: drawn.width / scale,
            height: drawn.height / scale,
        };
    }, []);

    /** Move the held item so it sits over the target, searching until the lab shows a valid glow. */
    const hoverOverItem = useCallback(async (hand: VirtualHand, targetId: string) => {
        const t = getLabRect(targetId);
        const geometry = heldGeometryRef.current;
        if (!t || !hand.currentPosition || !geometry) return 'missing' as const;
        const offset = { x: geometry.offsetX, y: geometry.offsetY };
        const heldWidth = geometry.width || 30;
        const heldHeight = geometry.height || 60;
        const overlap = Math.min(heldHeight, t.height);
        const verticals = [0.3, 0.1, 0.5, 0.75, -0.1];
        const horizontals = [0, -0.25, 0.25, -0.45, 0.45];
        let firstInvalid: Point | null = null;
        let first: Point | null = null;
        let tries = 0;
        const rem = remPx();
        const heldItem = apparatusRef.current.find(a => a.id === heldItemIdRef.current);
        const targetItem = apparatusRef.current.find(a => a.id === targetId);
        // First try the spot the lab's drop rules expect (aligned on its model centres),
        // then fall back to a visual search around the target.
        const modelTopLeft = {
            x: t.left + (modelWidth(targetItem, true) / 2 - modelWidth(heldItem) / 2) * rem,
            y: t.top + modelTopOffset(heldItem, targetItem) * rem,
        };
        const placements: Point[] = [modelTopLeft, { x: modelTopLeft.x, y: modelTopLeft.y + rem }, { x: modelTopLeft.x, y: modelTopLeft.y - rem }];
        for (const v of verticals) {
            for (const h of horizontals) {
                placements.push({
                    x: t.left + t.width / 2 - heldWidth / 2 + h * t.width,
                    y: t.top - heldHeight + v * overlap,
                });
            }
        }
        for (const topLeft of placements) {
            if (tries > 18) break;
            tries += 1;
            const point = { x: topLeft.x + offset.x, y: topLeft.y + offset.y };
            if (!first) first = point;
            await hand.moveTo(point, tries === 1 ? 500 : 140);
            await wait(tries === 1 ? 140 : 90);
            const glow = isTargetGlowing(targetId);
            if (glow === 'valid') return 'valid' as const;
            if (glow === 'invalid' && !firstInvalid) firstInvalid = point;
        }
        const fallback = firstInvalid || first;
        if (fallback) await hand.moveTo(fallback, 200);
        return firstInvalid ? 'invalid' as const : 'unknown' as const;
    }, [getLabRect]);

    /** Put a dropper or litmus strip's tip right in the target's opening. */
    const aimProbeAt = useCallback(async (hand: VirtualHand, held: ApparatusItem, targetId: string) => {
        const t = getLabRect(targetId);
        const geometry = heldGeometryRef.current;
        const tipOffset = PROBE_TIP[held.type];
        if (!t || !geometry || !tipOffset) return false;
        const targetItem = apparatusRef.current.find(a => a.id === targetId);
        const rem = remPx();
        const tip = { x: t.left + t.width / 2, y: t.top + probeDepth(held.type, targetItem) * rem };
        const topLeft = { x: tip.x - tipOffset.x * rem, y: tip.y - tipOffset.y * rem };
        // Items lifted out of a holder are dropped centred on the pointer; others keep the grab offset.
        const parent = held.parentId ? apparatusRef.current.find(a => a.id === held.parentId) : undefined;
        const centred = POINTER_CENTRED_SIZE[held.type];
        const pointerCentred = !!parent && !!centred && (held.type !== 'dropper' || parent.type === 'reagent-bottle');
        const point = pointerCentred
            ? { x: topLeft.x + (centred.width / 2) * rem, y: topLeft.y + (centred.height / 2) * rem }
            : { x: topLeft.x + geometry.offsetX, y: topLeft.y + geometry.offsetY };
        await hand.moveTo(point, 650);
        await wait(160);
        if (isTargetGlowing(targetId) === 'valid') return true;
        // The lab never highlights a bottle for a dropper, so there is nothing to search for:
        // putting a dropper back in its bottle just needs the tip over the opening.
        if (targetItem?.type === 'reagent-bottle') return true;
        // The lab's idea of where a racked tube sits can differ slightly from where it is drawn,
        // so search a little around (mostly below) the aim point until the target glows.
        for (const dy of [1, 2, 3, 0, 4, -1]) {
            for (const dx of [0, 0.75, -0.75, 1.5, -1.5, 2.5, -2.5]) {
                await hand.moveTo({ x: point.x + dx * rem, y: point.y + dy * rem }, 60);
                await wait(110);
                if (isTargetGlowing(targetId) === 'valid') return true;
            }
        }
        await hand.moveTo(point, 200);
        return true;
    }, [getLabRect]);

    const moveHeldTo = useCallback(async (hand: VirtualHand, place: PlaceTarget, heldId: string): Promise<string | null> => {
        switch (place.kind) {
            case 'bench': {
                const point = findFreeBenchPoint(heldId);
                if (!point) return 'I cannot find the workbench.';
                await hand.moveTo(point, 600);
                return null;
            }
            case 'sink': {
                const point = sinkPoint();
                if (!point) return 'I cannot find the sink.';
                await hand.moveTo(point, 650);
                await wait(150);
                return null;
            }
            case 'cabinet': {
                const cabinet = cabinetRef.current?.getBoundingClientRect();
                if (!cabinet) return 'I cannot find the cabinet.';
                await hand.moveTo({ x: cabinet.left + cabinet.width / 2, y: cabinet.top + cabinet.height / 2 }, 650);
                return null;
            }
            case 'trash': {
                const trash = apparatusRef.current.find(a => a.type === 'trash-can');
                if (!trash) return 'There is no trash can in this activity.';
                await hoverOverItem(hand, trash.id);
                return null;
            }
            case 'item': {
                const resolved = resolveRef(place.ref);
                if (!resolved.ok) return resolved.message;
                if (resolved.candidate.id === heldId) return 'That is the item you are holding.';
                const held = apparatusRef.current.find(a => a.id === heldId);
                if (held && PROBE_TIP[held.type]) {
                    const aimed = await aimProbeAt(hand, held, resolved.candidate.id);
                    if (aimed) return null;
                }
                const status = await hoverOverItem(hand, resolved.candidate.id);
                if (status === 'invalid') return `The lab shows ${resolved.candidate.name} is not a valid place for this.`;
                return null;
            }
        }
    }, [aimProbeAt, cabinetRef, findFreeBenchPoint, hoverOverItem, resolveRef, sinkPoint]);

    /** Pick an item up, bringing it out of the cabinet first when needed. */
    const pickUp = useCallback(async (candidate: Candidate): Promise<{ element: HTMLElement } | { error: string }> => {
        const hand = handRef.current!;
        const element = await ensureReachable(candidate);
        if (!element) return { error: `I cannot reach ${candidate.name}.` };
        if (candidate.item?.type === 'litmus-booklet') return { error: `The booklet stays in place. Say "tear ${candidate.n}" to take a strip.` };
        const parentType = candidate.item?.parentId ? apparatusRef.current.find(a => a.id === candidate.item!.parentId)?.type : undefined;
        const isDropperInBottle = candidate.item?.type === 'dropper' && parentType === 'reagent-bottle';
        if (candidate.item?.isStored || isDropperInBottle) {
            // Bring it to the bench first so later placement uses real bench geometry.
            // Lifting a dropper out of its bottle is also what fills it with the sample.
            await hand.grab(element);
            const bench = findFreeBenchPoint(candidate.id);
            if (bench) await hand.moveTo(bench, 650);
            await hand.release();
            await wait(350);
        }
        const benchElement = findElement(candidate.id);
        if (!benchElement) return { error: `I lost track of ${candidate.name}.` };
        const start = getElementCenter(benchElement);
        const rect = benchElement.getBoundingClientRect();
        heldGeometryRef.current = { offsetX: start.x - rect.left, offsetY: start.y - rect.top, width: rect.width, height: rect.height };
        await hand.grab(benchElement, start);
        heldItemIdRef.current = candidate.id;
        heldStartRef.current = start;
        candidate.n = getNumber(candidate.id); // items taken out of a holder get their number now
        lastItemIdRef.current = candidate.id;
        return { element: benchElement };
    }, [ensureReachable, findFreeBenchPoint, getNumber]);

    const finishHold = useCallback(async () => {
        await handRef.current?.release();
        heldItemIdRef.current = null;
        heldStartRef.current = null;
        heldGeometryRef.current = null;
        await wait(250);
    }, []);

    /**
     * The wash bottle sprays at a fixed angle down and to the left, so stand it up and to
     * the right of the receiver (matching the lab's nozzle geometry), then squeeze.
     */
    const squirtWashBottleInto = useCallback(async (bottle: Candidate, receiver: Candidate): Promise<string> => {
        const hand = handRef.current!;
        const type = receiver.item?.type;
        if (type !== 'mortar' && type !== 'beaker') return 'The wash bottle can only squirt into the mortar or a beaker.';
        const before = receiver.item?.fullness || 0;
        const picked = await pickUp(bottle);
        if ('error' in picked) return picked.error;
        const geometry = heldGeometryRef.current;
        const receiverRect = findElement(receiver.id)?.getBoundingClientRect();
        if (!geometry || !receiverRect) {
            await finishHold();
            return 'I cannot line up the wash bottle.';
        }
        const rem = remPx();
        const opening = type === 'mortar' ? { x: 4.375, y: 2.1 } : { x: 3.75, y: 0.8 };
        const angle = (34 * Math.PI) / 180;
        const distance = 6; // rem along the stream from nozzle to opening
        const tip = { x: opening.x + Math.sin(angle) * distance, y: opening.y - Math.cos(angle) * distance };
        const bottleTopLeft = {
            x: receiverRect.left + (tip.x - 0.5) * rem,
            y: receiverRect.top + (tip.y - 3.31) * rem,
        };
        await hand.moveTo({ x: bottleTopLeft.x + geometry.offsetX, y: bottleTopLeft.y + geometry.offsetY }, 650);
        await finishHold();
        const placed = findElement(bottle.id);
        if (!placed) return 'I lost track of the wash bottle.';
        // The mortar needs about 10% water; a beaker gets a generous rinse.
        const wanted = type === 'mortar' ? Math.max(10, before + 5) : before + 10;
        for (let squeeze = 0; squeeze < 5; squeeze += 1) {
            placed.focus({ preventScroll: true });
            placed.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true, cancelable: true }));
            await wait(700);
            const now = apparatusRef.current.find(a => a.id === receiver.id)?.fullness || 0;
            if (now >= wanted || (squeeze >= 1 && now === before)) break;
        }
        const after = apparatusRef.current.find(a => a.id === receiver.id)?.fullness || 0;
        return after > before
            ? `Squirted distilled water into ${receiver.name}.`
            : `The water missed ${receiver.name}. Say "squeeze ${bottle.n}" to try again, or move the bottle a little.`;
    }, [finishHold, pickUp]);

    // ---------- Observation table helpers ----------

    const sampleLabels = useMemo(() => {
        const labels = new Set<string>();
        [...ACTIVITY_2_SAMPLES, ...HOUSEHOLD_SAMPLES, ...STANDARD_REFERENCE_SAMPLES].forEach(s => labels.add(s.label));
        apparatusList.forEach(a => {
            if (a.type === 'test-tube' && a.label) labels.add(a.label);
        });
        return Array.from(labels);
    }, [apparatusList]);

    const matchSample = useCallback((phrase: string) => {
        const words = tokenize(phrase).filter(w => !IGNORED_WORDS.has(w) && w !== 'solution');
        if (/\bsolution ([abc])\b/.test(phrase)) {
            const letter = phrase.match(/\bsolution ([abc])\b/)![1].toUpperCase();
            return sampleLabels.find(l => l === `Solution ${letter}`) || null;
        }
        let best: string | null = null;
        let bestScore = 0;
        for (const label of sampleLabels) {
            const labelWords = tokenize(label);
            const score = words.filter(w => labelWords.includes(w)).length;
            if (score > bestScore) {
                best = label;
                bestScore = score;
            }
        }
        return best;
    }, [sampleLabels]);

    const clickByLabel = useCallback((label: string): string | null => {
        const words = tokenize(label);
        const dialog = Array.from(document.querySelectorAll<HTMLElement>('[role="dialog"]')).pop();
        const scope: ParentNode = dialog || document;
        const synonyms: Record<string, string[]> = {
            ok: ['okay', 'ok', 'got', 'continue', 'close'],
            okay: ['okay', 'ok', 'got', 'continue', 'close'],
            yes: ['yes', 'reset', 'confirm', 'continue', 'proceed', 'okay', 'ok', 'dispose', 'add'],
            confirm: ['yes', 'reset', 'confirm', 'continue', 'proceed'],
            no: ['no', 'cancel', 'close', 'keep'],
            cancel: ['cancel', 'no', 'close'],
        };
        const expanded = words.flatMap(w => synonyms[w] || [w]);
        const buttons = Array.from(scope.querySelectorAll<HTMLElement>('button, [role="menuitem"], [role="button"]:not([data-apparatus-id])'))
            .filter(b => !(b as HTMLButtonElement).disabled && b.getBoundingClientRect().width > 0 && !b.closest('.voice-assistant-panel'));
        let best: HTMLElement | null = null;
        let bestScore = 0;
        for (const button of buttons) {
            const text = `${button.getAttribute('aria-label') || ''} ${button.getAttribute('title') || ''} ${button.textContent || ''}`;
            const tokens = tokenize(text);
            const score = expanded.filter(w => tokens.includes(w)).length + (text.toLowerCase().trim() === label ? 3 : 0);
            if (score > bestScore) {
                best = button;
                bestScore = score;
            }
        }
        if (!best) return null;
        best.click();
        return (best.getAttribute('aria-label') || best.textContent || label).trim();
    }, []);

    // ---------- Intent execution ----------

    const readStep = useCallback(() => {
        const step = activity.steps[activeStep - 1];
        if (!step) return 'All steps for this activity are complete. Say "next activity" to continue.';
        return `Step ${activeStep} of ${activity.steps.length}: ${step.txt}`;
    }, [activity, activeStep]);

    useEffect(() => {
        readStepRef.current = readStep;
    }, [readStep]);

    useEffect(() => () => clearWalkTimer(), [clearWalkTimer]);

    const rememberChoice = (intent: Intent, resolution: Resolution) => {
        if (!resolution.ok && resolution.choices) pendingRef.current = { intent, candidates: resolution.choices };
        return resolution.ok ? null : resolution.message;
    };

    const substituteRef = (intent: Intent, ref: ItemRef): Intent => {
        switch (intent.type) {
            case 'move':
                // Replace whichever side was ambiguous (the item, unless it already resolves).
                return resolveRef(intent.item).ok && intent.target.kind === 'item'
                    ? { ...intent, target: { kind: 'item', ref } }
                    : { ...intent, item: ref };
            case 'pickUp': return { ...intent, item: ref };
            case 'action': return { ...intent, item: ref };
            case 'shake': return { ...intent, item: ref };
            case 'stir': return { ...intent, target: ref };
            case 'describe': return { ...intent, ref };
            default: return intent;
        }
    };

    const runIntentRef = useRef<(intent: Intent) => Promise<string | null>>(async () => null);

    const runIntent = useCallback(async (intent: Intent): Promise<string | null> => {
        const hand = handRef.current!;
        switch (intent.type) {
            case 'help':
                setShowHelp(true);
                setExpanded(true);
                return 'I help you do the acids, bases and indicators experiment. You can say things like: take out 3. Move 3 onto 7. Squeeze 4. Pick up 3, then left, right, up or down, then drop. Record vinegar is acid. What next. Or ask, what is an indicator. The full list is on screen.';
            case 'sleep':
                setAsleep(true);
                return 'Going to sleep. Say "wake up" when you need me.';
            case 'stop':
                hand.abort();
                if (heldItemIdRef.current) await finishHold();
                speech.cancelSpeech();
                return 'Stopped.';
            case 'repeat':
                return lastReplyRef.current || 'I have not said anything yet.';
            case 'speechRate':
                speech.setRate(r => Math.max(0.6, Math.min(1.6, r + (intent.faster ? 0.15 : -0.15))));
                return intent.faster ? 'Speaking faster.' : 'Speaking more slowly.';
            case 'undo':
                onUndo();
                return 'Undone.';
            case 'redo':
                onRedo();
                return 'Redone.';
            case 'reset':
                onReset();
                return 'Do you want to reset this activity? Say "yes" to reset, or "cancel".';
            case 'nextActivity':
            case 'previousActivity':
            case 'goToActivity': {
                const order: ActivityId[] = ['Activity 1', 'Activity 2', 'Activity 3', 'Activity 4'];
                const index = order.indexOf(activeActivity);
                const target = intent.type === 'goToActivity' ? order[intent.n - 1]
                    : order[index + (intent.type === 'nextActivity' ? 1 : -1)];
                if (!target) return intent.type === 'goToActivity' ? 'There are activities 1 to 4.' : 'There is no activity in that direction.';
                onActivityChange(target);
                return `Opening ${target}.`;
            }
            case 'readStep':
                return readStep();
            case 'readHint': {
                const step = activity.steps[activeStep - 1];
                return step?.hint ? `Hint: ${step.hint}` : readStep();
            }
            case 'readAllSteps':
                // Read one step at a time and wait for "okay" / "yes" before the next.
                startWalkthrough();
                return null;
            case 'listItems': {
                const items = getCandidates();
                const bench = items.filter(c => !c.item?.isStored && !c.item?.parentId);
                const stored = items.filter(c => c.item?.isStored && !c.item?.parentId);
                const benchText = bench.length ? `On the bench: ${bench.map(c => `${c.n}, ${describeItem(c.item, c.name)}`).join('. ')}.` : 'The bench is empty.';
                const storedText = stored.length ? ` In the open cabinet: ${stored.map(c => `${c.n}, ${c.name}`).join('. ')}.` : ' Say "open the cabinet" to see stored apparatus.';
                return benchText + storedText;
            }
            case 'describe': {
                const resolved = resolveRef(intent.ref);
                if (!resolved.ok) {
                    // Not apparatus in this lab: keep the learner on the experiment.
                    if (intent.ref.kind === 'name' && !resolved.choices) return OFF_TOPIC_REPLY;
                    return rememberChoice(intent, resolved);
                }
                lastItemIdRef.current = resolved.candidate.id;
                return `Number ${resolved.candidate.n} is ${describeItem(resolved.candidate.item, resolved.candidate.name)}.`;
            }
            case 'showNumbers':
                setShowNumbers(intent.show);
                return intent.show ? 'Numbers shown.' : 'Numbers hidden.';
            case 'shelves': {
                const count = await setShelfDoors(intent.open, intent.shelf);
                if (count === 0) return intent.open ? 'Those doors are already open.' : 'Those doors are already closed.';
                return intent.open ? 'Cabinet opened. Say "what is on the bench" to hear the numbers.' : 'Cabinet closed.';
            }
            case 'table': {
                const clicked = clickByLabel('data table');
                return clicked ? 'Toggled the observation table.' : 'This activity has no observation table.';
            }
            case 'record': {
                if (activeActivity === 'Activity 1') return 'Activity 1 has no observation table.';
                const sample = matchSample(intent.sample);
                if (!sample) return 'Which sample? For example: record vinegar red litmus red.';
                let field = intent.field;
                if (!field && intent.value && intent.value !== 'Acid' && intent.value !== 'Base' && intent.value !== 'Neutral') {
                    field = activeActivity === 'Activity 4' ? undefined : 'hibiscusIndicator';
                }
                if (!field) return `For ${sample}, say which column: red litmus, blue litmus, indicator, or acid, base, neutral.`;
                if (!intent.value) return `What did you observe for ${sample}? For example red, blue, green, or no change.`;
                onTableChange(sample, field, intent.value);
                const fieldName = { redLitmus: 'red litmus', blueLitmus: 'blue litmus', classification: 'conclusion', hibiscusIndicator: 'indicator colour' }[field];
                return `Recorded ${sample}, ${fieldName}: ${intent.value}.`;
            }
            case 'verify': {
                const sample = matchSample(intent.sample);
                if (!sample) return 'Which sample should I verify?';
                const find = () => Array.from(document.querySelectorAll<HTMLButtonElement>('button[aria-label^="Verify "]')).find(b => b.getAttribute('aria-label') === `Verify ${sample} classification`);
                let button = find();
                if (!button) {
                    clickByLabel('data table');
                    await wait(350);
                    button = find();
                }
                if (!button) return `I cannot find the ${sample} row yet. Put the sample in a test tube first.`;
                button.click();
                await wait(150);
                return `Checked ${sample}. ${button.getAttribute('title') || ''}`.trim();
            }
            case 'choose': {
                const pending = pendingRef.current;
                if (!pending) return null; // treat as a plain number, handled below
                pendingRef.current = null;
                const byNumber = pending.candidates.find(c => c.n === intent.n) || pending.candidates[intent.n - 1];
                if (!byNumber) return 'That number is not one of the choices.';
                const ref: ItemRef = { kind: 'number', n: byNumber.n };
                const replaced = substituteRef(pending.intent, ref);
                return runIntentRef.current(replaced);
            }
            case 'pickUp': {
                const resolved = resolveRef(intent.item);
                if (!resolved.ok) return rememberChoice(intent, resolved);
                const picked = await pickUp(resolved.candidate);
                if ('error' in picked) return picked.error;
                return `Holding ${resolved.candidate.name}. Say left, right, up, down, or "over" a number, then "drop".`;
            }
            case 'nudge': {
                if (!hand.isHolding) return 'Pick something up first, for example "pick up 3".';
                const rem = remPx();
                await hand.moveBy((intent.dx / 24) * rem * 1.5, (intent.dy / 24) * rem * 1.5, 280);
                await wait(120);
                const glowing = apparatusRef.current.find(a => a.isReceiving);
                if (glowing) {
                    const n = numberMapRef.current.get(glowing.id);
                    return glowing.receivingStatus === 'invalid' ? `Over ${glowing.label || glowing.type.replace(/-/g, ' ')}, not allowed.` : `Over ${n ? `number ${n}` : glowing.label || glowing.type.replace(/-/g, ' ')}. Say "drop" to place it.`;
                }
                const direction = intent.dx < 0 ? 'left' : intent.dx > 0 ? 'right' : intent.dy < 0 ? 'up' : 'down';
                return `Moved ${direction}.`;
            }
            case 'hover': {
                if (!hand.isHolding || !heldItemIdRef.current) return 'Pick something up first, for example "pick up 3".';
                const problem = await moveHeldTo(hand, intent.target, heldItemIdRef.current);
                return problem || 'In position. Say "drop" to place it, or move it a little.';
            }
            case 'drop': {
                if (!hand.isHolding) return 'I am not holding anything.';
                await finishHold();
                return 'Placed.';
            }
            case 'putBack': {
                if (!hand.isHolding || !heldStartRef.current) {
                    const clicked = document.querySelector('[role="dialog"]') ? clickByLabel('cancel') : null;
                    return clicked ? `Pressed ${clicked}.` : 'I am not holding anything.';
                }
                await hand.moveTo(heldStartRef.current, 500);
                await finishHold();
                return 'Put it back.';
            }
            case 'move': {
                const resolved = resolveRef(intent.item, intent.target.kind === 'bench' ? 'stored' : 'bench');
                if (!resolved.ok) return rememberChoice(intent, resolved);
                let { candidate } = resolved;
                // "Put 7 (the vinegar bottle) into tube 2" means use the bottle's own dropper.
                if (candidate.item?.type === 'reagent-bottle' && intent.target.kind === 'item') {
                    const dropper = getCandidates(true, true).find(c => c.item?.type === 'dropper' && c.item.parentId === candidate.id);
                    if (dropper) candidate = dropper;
                }
                if (intent.target.kind === 'bench' && !candidate.item?.isStored && !candidate.item?.parentId) return `${candidate.name} is already on the bench.`;
                if (intent.target.kind === 'item') {
                    const targetCheck = resolveRef(intent.target.ref);
                    if (!targetCheck.ok) return rememberChoice(intent, targetCheck);
                }
                if (intent.target.kind === 'bench') {
                    const reachable = await ensureReachable(candidate);
                    if (!reachable) return `I cannot reach ${candidate.name}.`;
                    await hand.grab(reachable);
                    const bench = findFreeBenchPoint(candidate.id);
                    if (bench) await hand.moveTo(bench, 700);
                    await finishHold();
                    lastItemIdRef.current = candidate.id;
                    return `${candidate.name} is on the bench as number ${getNumber(candidate.id)}.`;
                }
                if (candidate.id === 'beaker-water' && intent.target.kind === 'item') {
                    const target = resolveRef(intent.target.ref);
                    if (target.ok) return squirtWashBottleInto(candidate, target.candidate);
                }
                const picked = await pickUp(candidate);
                if ('error' in picked) return picked.error;
                const problem = await moveHeldTo(hand, intent.target, candidate.id);
                await finishHold();
                if (problem) return problem;
                const placed = apparatusRef.current.find(a => a.id === candidate.id);
                const host = placed?.parentId ? apparatusRef.current.find(a => a.id === placed.parentId) : undefined;
                if (intent.target.kind === 'item' && placed?.type === 'dropper') {
                    const wanted = resolveRef(intent.target.ref);
                    if (host?.type === 'reagent-bottle' && wanted.ok && wanted.candidate.id === host.id) return `Put the dropper back in ${host.label || 'its bottle'}.`;
                    if (!host || host.type === 'reagent-bottle') return `The dropper did not reach the target. Say "pick up ${candidate.n}", then move it a little and say "drop".`;
                    // Putting a full dropper into a tube means "add some": squeeze once for the learner.
                    if (host.type === 'test-tube' && (placed.fullness || 0) > 0) {
                        const element = findElement(candidate.id);
                        element?.focus({ preventScroll: true });
                        element?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true, cancelable: true }));
                        await wait(700);
                        // If the lab raised a warning dialog, its own announcement explains what happened.
                        if (document.querySelector('[role="dialog"]')) return null;
                        const before = host.fullness || 0;
                        const tube = apparatusRef.current.find(a => a.id === host.id);
                        if ((tube?.fullness || 0) <= before) return `The dropper is in the test tube. Say "squeeze ${candidate.n}" to add drops.`;
                        return `Added ${placed.label || 'the solution'} to the test tube. It is now ${Math.round(tube?.fullness || 0)} percent full.`;
                    }
                }
                return 'Done.';
            }
            case 'action': {
                const resolved = resolveRef(intent.item);
                if (!resolved.ok) {
                    if (intent.action === 'press') {
                        const clicked = clickByLabel(intent.item.kind === 'name' ? intent.item.phrase : '');
                        if (clicked) return `Pressed ${clicked}.`;
                    }
                    return rememberChoice(intent, resolved);
                }
                const element = await ensureReachable(resolved.candidate);
                if (!element) return `I cannot reach ${resolved.candidate.name}.`;
                lastItemIdRef.current = resolved.candidate.id;
                element.focus({ preventScroll: true });
                element.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true, cancelable: true }));
                await wait(600);
                const updated = apparatusRef.current.find(a => a.id === resolved.candidate.id);
                const verb = { squeeze: 'Squeezed', dip: 'Dipped', tear: 'Tore a strip from', fold: 'Folded', press: 'Used' }[intent.action];
                return `${verb} number ${resolved.candidate.n}. ${updated ? describeItem(updated, resolved.candidate.name) : ''}`.trim();
            }
            case 'grind': {
                const pestle = apparatusRef.current.find(a => a.type === 'pestle');
                const mortar = apparatusRef.current.find(a => a.type === 'mortar' && !a.isStored);
                if (!mortar) return 'Bring the mortar to the bench first. Say "take out mortar".';
                if (!pestle) return 'There is no pestle in this activity.';
                if ((mortar.petalLevel || 0) <= 0) return 'There are no petals in the mortar yet. Move the hibiscus petals into the mortar first.';
                if ((mortar.grindLevel || 0) >= 100) return 'The petals are already fully ground.';
                if (pestle.parentId !== mortar.id) {
                    const pestleCandidate = getCandidates(true).find(c => c.id === pestle.id);
                    if (!pestleCandidate) return 'I cannot find the pestle.';
                    const picked = await pickUp(pestleCandidate);
                    if ('error' in picked) return picked.error;
                    await hoverOverItem(hand, mortar.id);
                    await finishHold();
                    await wait(300);
                }
                const pestleElement = findElement(pestle.id);
                if (!pestleElement) return 'I cannot find the pestle.';
                say('Grinding.');
                await hand.grab(pestleElement);
                heldItemIdRef.current = pestle.id;
                await hand.wiggle(12000, 7, () => (apparatusRef.current.find(a => a.id === mortar.id)?.grindLevel || 0) >= 100);
                await finishHold();
                const level = apparatusRef.current.find(a => a.id === mortar.id)?.grindLevel || 0;
                return level >= 100 ? 'The petals are fully ground.' : `Ground to ${Math.round(level)} percent. Say "grind" again to continue.`;
            }
            case 'stir': {
                const rod = getCandidates(true).find(c => c.item?.type === 'glass-rod');
                if (!rod) return 'There is no glass rod in this activity.';
                const target = resolveRef(intent.target);
                if (!target.ok) return rememberChoice(intent, target);
                const picked = await pickUp(rod);
                if ('error' in picked) return picked.error;
                const tube = findElement(target.candidate.id)?.getBoundingClientRect();
                const geometry = heldGeometryRef.current;
                if (tube && geometry) {
                    const offset = { x: geometry.offsetX, y: geometry.offsetY };
                    const rem = remPx();
                    await hand.moveTo({ x: tube.left + 2 * rem + offset.x, y: tube.top - 2 * rem + offset.y }, 600);
                    await hand.wiggle(1800, 5);
                }
                if (heldStartRef.current) await hand.moveTo(heldStartRef.current, 500);
                await finishHold();
                return `Stirred ${target.candidate.name}.`;
            }
            case 'shake': {
                const resolved = resolveRef(intent.item);
                if (!resolved.ok) return rememberChoice(intent, resolved);
                const picked = await pickUp(resolved.candidate);
                if ('error' in picked) return picked.error;
                await hand.wiggle(1600, 10);
                if (heldStartRef.current) await hand.moveTo(heldStartRef.current, 300);
                await finishHold();
                return `Shook ${resolved.candidate.name}.`;
            }
            case 'click': {
                const clicked = clickByLabel(intent.label);
                return clicked ? `Pressed ${clicked}.` : `I could not find a button called ${intent.label}.`;
            }
            case 'ask':
                return intent.answer;
            case 'unknown': {
                // "Vinegar is acid" without saying "record" still fills the table.
                if (activeActivity !== 'Activity 1') {
                    const observation = parseRecord(intent.text);
                    if (observation.value && matchSample(observation.sample)) return runIntentRef.current(observation);
                }
                return OFF_TOPIC_REPLY;
            }
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [activeActivity, activity, activeStep, startWalkthrough, clickByLabel, ensureReachable, finishHold, findFreeBenchPoint, getCandidates, hoverOverItem, matchSample, moveHeldTo, onActivityChange, onRedo, onReset, onTableChange, onUndo, pickUp, readStep, resolveRef, say, setShelfDoors, speech, squirtWashBottleInto]);

    useEffect(() => {
        runIntentRef.current = runIntent;
    }, [runIntent]);

    // ---------- Doing a procedure step for the learner ----------

    /**
     * What the assistant does for each step once the learner says "okay".
     * `run` returns null when it finished, or a short reason when it could not.
     * Steps that ask for the learner's own observations have `learner` instead:
     * the assistant prepares what it can and the learner gives the answer.
     */
    type StepPlan = {
        doing: string;
        run?: () => Promise<string | null>;
        learner?: string;
        /** Custom check for steps the lab does not tick off itself. */
        done?: () => boolean;
        /** Run once the learner has done their part of a `learner` step. */
        afterLearner?: () => Promise<unknown>;
        /** Always carry out the action, even if the lab already counts the step as done. */
        alwaysRun?: boolean;
    };

    const stepPlan = useCallback((activityId: ActivityId, index: number): StepPlan | null => {
        const items = () => apparatusRef.current;
        const get = (id?: string) => (id ? items().find(a => a.id === id) : undefined);
        const ref = (id: string): ItemRef => ({ kind: 'number', n: getNumber(id) });
        const onto = (id: string): PlaceTarget => ({ kind: 'item', ref: ref(id) });
        const act = (intent: Intent) => runIntentRef.current(intent);
        const move = (id: string, target: PlaceTarget) => act({ type: 'move', item: ref(id), target });
        const waitUntil = async (check: () => boolean, timeoutMs: number) => {
            const until = Date.now() + timeoutMs;
            while (!check() && Date.now() < until) await wait(100);
            return check();
        };
        const byNumber = (id: string) => Number(id.match(/(\d+)$/)?.[1] || 0);

        const mortar = () => items().find(a => a.type === 'mortar');
        const pestle = () => items().find(a => a.type === 'pestle');
        const extract = () => items().find(a => a.type === 'beaker' && a.label === 'Hibiscus Extract');
        const rackTubes = (rackId: string) => items()
            .filter(a => a.type === 'test-tube' && a.parentId === rackId)
            .sort((a, b) => byNumber(a.id) - byNumber(b.id));

        /** Bring an item out of the cabinet onto the bench (if it is not there already). */
        const toBench = async (id?: string) => {
            const item = get(id);
            if (!item) return 'I cannot find it in this activity.';
            if (!item.isStored) return null;
            await move(item.id, { kind: 'bench' });
            await wait(300);
            return get(id)?.isStored ? `I could not take ${item.label || item.type.replace(/-/g, ' ')} out of the cabinet.` : null;
        };
        const toCabinet = async (id?: string) => {
            const item = get(id);
            if (!item) return 'I cannot find it in this activity.';
            if (item.isStored) return null;
            await move(item.id, { kind: 'cabinet' });
            await wait(300);
            return get(id)?.isStored ? null : `I could not put ${item.label || item.type.replace(/-/g, ' ')} back on the shelf.`;
        };
        /** Take the pestle out of the mortar so the mortar can be poured. */
        const removePestle = async () => {
            const p = pestle();
            const m = mortar();
            if (p && m && p.parentId === m.id) await move(p.id, { kind: 'bench' });
        };
        /** Use each reagent bottle's own dropper to put its sample into the matching tube of a rack. */
        const addSamples = async (rackId: string) => {
            const rack = get(rackId);
            if (!rack) return 'I cannot find the test tube rack.';
            if (rack.isStored) {
                const problem = await toBench(rackId);
                if (problem) return problem;
            }
            const bottles = items().filter(a => a.type === 'reagent-bottle');
            const tubes = rackTubes(rackId);
            for (let i = 0; i < tubes.length && i < bottles.length; i += 1) {
                const tube = get(tubes[i].id);
                if (!tube || (tube.fullness || 0) > 0) continue;
                const bottle = get(bottles[i].id)!;
                // Bottles stay on their shelf: open it, lift the bottle's own dropper out (which fills it),
                // add the sample to the tube, then return the dropper to its bottle.
                if (bottle.isStored && bottle.storage) await setShelfDoors(true, bottle.storage.shelfIndex + 1);
                const dropper = items().find(a => a.type === 'dropper' && a.parentId === bottle.id);
                if (!dropper) return `The ${bottle.label} dropper is not in its bottle. Put it back first.`;
                await move(bottle.id, onto(tube.id));
                await wait(300);
                if ((get(tube.id)?.fullness || 0) <= 0) return `I could not add ${bottle.label} to test tube ${i + 1}.`;
                if (labDialogOpen()) return `The lab showed a warning while adding ${bottle.label}.`;
                await move(dropper.id, onto(bottle.id));
                await wait(250);
            }
            return null;
        };
        /** Fill a clean dropper with hibiscus extract and add drops to every tube of a rack. */
        const addIndicator = async (rackId: string) => {
            if (!extract()) return NO_EXTRACT;
            const problem = await toBench(extract()?.id);
            if (problem) return problem;
            const beaker = extract()!;
            const cleanDroppers = items().filter(a => a.type === 'dropper'
                && (!a.label || a.label === 'Hibiscus Extract')
                && !items().find(b => b.id === a.parentId && b.type === 'reagent-bottle'));
            const dropper = cleanDroppers.find(d => !d.isStored) || cleanDroppers[0];
            if (!dropper) return 'I cannot find a clean dropper.';
            const outProblem = await toBench(dropper.id);
            if (outProblem) return outProblem;
            for (const tube of rackTubes(rackId)) {
                if (get(tube.id)?.hasIndicator || !(get(tube.id)?.fullness)) continue;
                // Dip the empty dropper into the extract. Dropping it in usually fills it; squeezing
                // a full dropper would empty it back, so only squeeze if it is still empty.
                if (!(get(dropper.id)?.fullness)) {
                    // Lift it out of the last tube onto the bench first: things in a rack are drawn
                    // larger, which throws off the aim from there straight into the beaker.
                    if (items().find(a => a.id === get(dropper.id)?.parentId)?.type === 'test-tube') {
                        await move(dropper.id, { kind: 'bench' });
                        await wait(200);
                    }
                    await move(dropper.id, onto(beaker.id));
                    if (!(await waitUntil(() => (get(dropper.id)?.fullness || 0) > 0, 900))) {
                        await act({ type: 'action', action: 'squeeze', item: ref(dropper.id) });
                        await waitUntil(() => (get(dropper.id)?.fullness || 0) > 0, 1200);
                    }
                    if (!(get(dropper.id)?.fullness)) return 'I could not fill the dropper with hibiscus extract.';
                }
                await move(dropper.id, onto(tube.id));
                await waitUntil(() => !!get(tube.id)?.hasIndicator, 1200);
                if (!get(tube.id)?.hasIndicator) return 'I could not add the indicator to every test tube.';
            }
            return null;
        };
        /** Tear a litmus strip of one colour and dip it into each filled tube. */
        const dipLitmus = async (colour: 'red' | 'blue') => {
            const booklet = items().find(a => a.type === 'litmus-booklet' && a.id.includes(colour));
            if (!booklet) return `There is no ${colour} litmus booklet here.`;
            const tubes = items().filter(a => a.type === 'test-tube' && (a.fullness || 0) > 0)
                .sort((a, b) => byNumber(a.id) - byNumber(b.id));
            if (tubes.length === 0) return 'Add the sample solutions to the test tubes first.';
            for (const tube of tubes) {
                const isStrip = (a: ApparatusItem) => a.type === 'litmus-paper' && (a.originalLitmusColor === colour || a.label?.toLowerCase().startsWith(colour));
                const before = new Set(items().filter(a => isStrip(a) && a.parentId !== booklet.id).map(a => a.id));
                await act({ type: 'action', action: 'tear', item: ref(booklet.id) });
                await wait(300);
                const strip = items().find(a => isStrip(a) && a.parentId !== booklet.id && !before.has(a.id) && !a.isDipped);
                if (!strip) return `I could not tear a ${colour} litmus strip.`;
                await move(strip.id, onto(tube.id));
                await wait(400);
                if (!get(strip.id)?.isDipped) return `I could not dip the ${colour} litmus strip into the test tube.`;
            }
            return null;
        };
        const openTable = async () => {
            if (!document.querySelector('button[aria-label^="Verify "], [data-observation-table]')) await act({ type: 'table' });
        };
        const verifyAll = async () => {
            await openTable();
            await wait(300);
            const buttons = Array.from(document.querySelectorAll<HTMLButtonElement>('button[aria-label^="Verify "]')).filter(b => !b.disabled);
            for (const button of buttons) {
                button.click();
                await wait(200);
            }
            return buttons.length ? null : 'There is nothing to verify yet. Record your results first.';
        };
        const recordFor = (what: string, example: string) => ({
            doing: 'opening the observation table',
            run: async () => {
                await openTable();
                return null;
            },
            learner: `Now it is your turn. Look at each test tube and tell me ${what}. For example, say: ${example}. I will move on once your results are recorded.`,
        });

        const plans: Record<ActivityId, StepPlan[]> = {
            'Activity 1': [
                { doing: 'moving the mortar to the workbench', run: () => toBench(mortar()?.id) },
                {
                    doing: 'pouring the hibiscus petals into the mortar',
                    run: async () => {
                        const dish = items().find(a => a.type === 'petri-dish');
                        const m = mortar();
                        if (!dish || !m) return 'I cannot find the petri dish or the mortar.';
                        if (m.isStored) await toBench(m.id);
                        await toBench(dish.id);
                        await move(dish.id, onto(m.id));
                        await wait(1500);
                        if ((mortar()?.petalLevel || 0) <= 0) return 'The petals did not go into the mortar.';
                        await toCabinet(dish.id); // the empty dish goes back to the shelf
                        return null;
                    },
                },
                {
                    doing: 'grinding the petals with the pestle',
                    run: async () => {
                        await act({ type: 'grind' });
                        await removePestle();
                        return null;
                    },
                },
                {
                    doing: 'adding distilled water from the wash bottle, then grinding again',
                    run: async () => {
                        const m = mortar();
                        const bottle = get('beaker-water') || items().find(a => a.tooltip === 'Wash Bottle');
                        if (!m || !bottle) return 'I cannot find the wash bottle or the mortar.';
                        await removePestle();
                        await toBench(bottle.id);
                        await move(bottle.id, onto(m.id));
                        await wait(300);
                        if ((mortar()?.fullness || 0) < 10) return 'Not enough water went into the mortar.';
                        if ((mortar()?.grindLevel || 0) < 100) await act({ type: 'grind' });
                        await removePestle();
                        return null;
                    },
                },
                { doing: 'moving the empty beaker to the workbench', run: () => toBench(get('beaker-collection')?.id || items().find(a => a.label === 'Empty Beaker')?.id) },
                {
                    doing: 'decanting the mortar into the beaker',
                    run: async () => {
                        const beakerId = get('beaker-collection')?.id || items().find(a => a.type === 'beaker' && a.label === 'Empty Beaker' && !a.isStored)?.id;
                        const m = mortar();
                        if (!m || !beakerId) return 'I cannot find the mortar or the empty beaker.';
                        await removePestle();
                        await toBench(beakerId);
                        // Pour a few times if needed until the beaker holds the extract.
                        for (let attempt = 0; attempt < 3 && !completedStepsRef.current.includes(6); attempt += 1) {
                            await move(m.id, onto(beakerId));
                            await wait(1800);
                        }
                        return null;
                    },
                },
                {
                    doing: 'putting the beaker of extract back on the shelf',
                    run: () => toCabinet(extract()?.id),
                    done: () => !!extract()?.isStored,
                },
            ],
            'Activity 2': [
                { doing: 'moving the beaker of hibiscus extract to the workbench', run: async () => (extract() ? toBench(extract()?.id) : NO_EXTRACT) },
                { doing: 'moving the test tube rack to the workbench', run: () => toBench('test-tube-rack-act1') },
                { doing: 'adding the six sample solutions to the test tubes', run: () => addSamples('test-tube-rack-act1') },
                { doing: 'adding hibiscus extract to each test tube with a clean dropper', run: () => addIndicator('test-tube-rack-act1') },
                recordFor('the colour you see, for the Hibiscus Flower Indicator column', 'record vinegar red'),
                { doing: 'putting the test tube rack back on the shelf', run: () => toCabinet('test-tube-rack-act1') },
            ],
            'Activity 3': [
                { doing: 'moving the reference test tube rack to the workbench', run: () => toBench('test-tube-rack-reference') },
                { doing: 'adding hydrochloric acid, sodium hydroxide and distilled water to the reference tubes', run: () => addSamples('test-tube-rack-reference') },
                { doing: 'adding hibiscus extract to each reference tube', run: () => addIndicator('test-tube-rack-reference') },
                {
                    doing: 'moving the rack of tested solutions next to the reference rack',
                    run: async () => (get('test-tube-rack-act1')
                        ? toBench('test-tube-rack-act1')
                        : 'The rack of tested solutions comes from Activity 2. Finish Activity 2 and put the rack back on the shelf first'),
                },
                recordFor('the colour of each sample and whether it is an acid, a base or neutral, by comparing it with the reference tubes', 'record vinegar red, then record vinegar is acid'),
                { doing: 'pressing verify for each solution', run: verifyAll, alwaysRun: true, done: () => true },
            ],
            'Activity 4': [
                { doing: 'moving the test tube rack to the workbench', run: () => toBench('test-tube-rack-act4') },
                { doing: 'adding the six sample solutions to the test tubes', run: () => addSamples('test-tube-rack-act4') },
                { doing: 'tearing red litmus strips and dipping them into the test tubes', run: () => dipLitmus('red') },
                { doing: 'tearing blue litmus strips and dipping them into the test tubes', run: () => dipLitmus('blue') },
                recordFor('what happened to the red and the blue litmus paper', 'record vinegar red litmus red, then record vinegar blue litmus red'),
                {
                    ...recordFor('whether each solution is an acid, a base or neutral', 'record vinegar is acid'),
                    learner: 'Now classify each solution. For example, say: record vinegar is acid. I will press verify for each row once you have classified them.',
                    afterLearner: verifyAll,
                },
            ],
        };
        return plans[activityId]?.[index] ?? null;
    }, [getNumber, setShelfDoors]);

    /** Wait until the lab ticks off a step (its tracking runs just after the apparatus changes). */
    const waitForStep = useCallback(async (index: number, check?: () => boolean, timeoutMs = 3000) => {
        const isDone = () => (check ? check() : completedStepsRef.current.includes(index + 1));
        const until = Date.now() + timeoutMs;
        while (!isDone() && Date.now() < until) await wait(150);
        return isDone();
    }, []);

    const isStepDone = useCallback((index: number) => {
        const plan = stepPlan(activeActivity, index);
        if (plan?.alwaysRun) return false;
        return plan?.done ? plan.done() : completedStepsRef.current.includes(index + 1);
    }, [activeActivity, stepPlan]);

    useEffect(() => {
        stepDoneRef.current = isStepDone;
        learnerStepRef.current = index => !!stepPlan(activeActivity, index)?.learner;
    }, [isStepDone, stepPlan, activeActivity]);

    const performStep = useCallback(async (index: number) => {
        const plan = stepPlan(activeActivity, index);
        const stepNo = index + 1;
        if (!plan) {
            advanceWalk(index);
            return;
        }
        if (isStepDone(index)) {
            await plan.afterLearner?.();
            advanceWalk(index, plan.learner ? `Well done, step ${stepNo} is complete. ` : '');
            return;
        }
        // A step that needs the learner: prepare what we can, then they do their part.
        if (plan.learner) {
            if (plan.run) await plan.run();
            const token = ++walkTokenRef.current;
            say(plan.learner, () => armReprompt(token));
            return;
        }
        if (walkRef.current) walkRef.current.failed = false;
        say(`Okay, ${plan.doing}.`);
        const problem = plan.run ? await plan.run() : null;
        if (!walkRef.current || walkRef.current.index !== index) return; // stopped meanwhile
        const done = await waitForStep(index, plan.done);
        if (done && !problem) {
            advanceWalk(index, `Done. Step ${stepNo} is complete. `);
            return;
        }
        const earlierMissing = activityRef.current.steps.findIndex((_, i) => i < index && !isStepDone(i));
        const reason = problem ? endSentence(problem)
            : earlierMissing >= 0 ? `The lab ticks steps in order, so step ${earlierMissing + 1} needs to be done first.`
                : '';
        // If the lab already ticks this step (e.g. one of six tubes filled), do not auto-advance past it.
        if (walkRef.current) walkRef.current.failed = done;
        const token = ++walkTokenRef.current;
        say(`I could not finish step ${stepNo} by myself. ${reason} You can do it yourself and I will carry on when it is done, say okay to let me try again, or say skip.`, () => armReprompt(token));
    }, [activeActivity, advanceWalk, armReprompt, isStepDone, say, stepPlan, waitForStep]);

    useEffect(() => {
        performStepRef.current = performStep;
    }, [performStep]);

    // If the learner completes the step being read (by hand, or by recording results), carry on.
    useEffect(() => {
        const walk = walkRef.current;
        if (!walk || walk.performing || walk.failed || busy || !isStepDone(walk.index)) return;
        const index = walk.index;
        const timer = window.setTimeout(() => {
            const current = walkRef.current;
            if (!current || current.index !== index || current.performing || busyRef.current) return;
            const plan = stepPlan(activeActivity, index);
            void (async () => {
                current.performing = true;
                try {
                    await plan?.afterLearner?.();
                } finally {
                    current.performing = false;
                }
                advanceWalk(index, `Well done, step ${index + 1} is complete. `);
            })();
        }, 600);
        return () => window.clearTimeout(timer);
    }, [busy, completedSteps, apparatusList, activeActivity, advanceWalk, isStepDone, stepPlan]);

    const processQueue = useCallback(async () => {
        if (busyRef.current) return;
        busyRef.current = true;
        setBusy(true);
        try {
            while (queueRef.current.length > 0) {
                const alternatives = queueRef.current.shift()!;
                setHeard(alternatives[0]);
                setCaptureNote('');
                clearWalkTimer();
                if (walkRef.current && !labDialogOpen()) {
                    const walkReply = classifyWalkReply(alternatives);
                    if (walkReply) {
                        await handleWalkReply(walkReply);
                        continue;
                    }
                }
                const parsed = alternatives.map(parseCommand);
                const intent = parsed.find(p => p.type !== 'unknown') || parsed[0];
                if (walkRef.current && !labDialogOpen()) {
                    if (intent.type === 'unknown') {
                        // Probably a misheard "okay": ask again rather than leaving the walkthrough.
                        const token = walkTokenRef.current;
                        say('Sorry, I did not catch that. Say okay or yes for the next step, or say repeat.', () => armReprompt(token));
                        continue;
                    }
                    if (intent.type === 'ask') {
                        const token = walkTokenRef.current;
                        say(`${intent.answer} Say okay to continue with the steps.`, () => armReprompt(token));
                        continue;
                    }
                    // Most commands (recording results, moving things by hand, asking questions) keep the
                    // walkthrough going; it carries on once the step is done. Only these end it.
                    if (['sleep', 'reset', 'nextActivity', 'previousActivity', 'goToActivity'].includes(intent.type)) endWalkthrough();
                }
                if (intent.type !== 'choose') pendingRef.current = null;
                let message: string | null;
                if (intent.type === 'choose' && !pendingRef.current) {
                    message = await runIntent({ type: 'describe', ref: { kind: 'number', n: intent.n } });
                } else {
                    message = await runIntent(intent);
                }
                if (message) say(message);
            }
        } catch (error) {
            console.error('Voice command failed', error);
            say('Something went wrong with that command. Please try again.');
            await handRef.current?.release();
            heldItemIdRef.current = null;
        } finally {
            busyRef.current = false;
            setBusy(false);
        }
    }, [armReprompt, clearWalkTimer, endWalkthrough, handleWalkReply, runIntent, say]);

    const handleCommand = useCallback((alternatives: string[]) => {
        const first = alternatives[0]?.toLowerCase() || '';
        if (asleepRef.current) {
            if (/\b(wake up|start listening|listen|hello lab|hey lab|im back)\b/.test(first)) {
                setAsleep(false);
                setHeard(alternatives[0]);
                say('I am listening.');
            }
            return;
        }
        if (/^(stop|wait|halt)\b/.test(first.trim()) && busyRef.current) {
            queueRef.current = [];
            handRef.current?.abort();
        }
        queueRef.current.push(alternatives);
        void processQueue();
    }, [processQueue, say]);

    useEffect(() => {
        handleCommandRef.current = handleCommand;
    }, [handleCommand]);

    // ---------- Turning listening on and off ----------

    useEffect(() => {
        writeStorage(STORAGE_ENABLED, String(enabled));
        if (enabled) startListening();
        else {
            stopListening();
            endWalkthrough();
        }
    }, [enabled, startListening, stopListening, endWalkthrough]);

    useEffect(() => {
        writeStorage(STORAGE_LANG, lang);
    }, [lang]);

    useEffect(() => {
        writeStorage(STORAGE_NEAR_VOICE, String(nearVoiceOnly));
    }, [nearVoiceOnly]);

    const announcedEnableRef = useRef(false);
    useEffect(() => {
        if (status === 'listening' && !announcedEnableRef.current) {
            announcedEnableRef.current = true;
            // At the start of an activity, read the procedure one step at a time.
            const fresh = completedSteps.length === 0 && activeStep <= 1;
            window.setTimeout(() => {
                if (fresh) startWalkthrough('Voice assistant ready. ');
                else say(`Voice assistant ready. ${readStep()} Say "read procedure" to hear the steps one by one, or "help" at any time.`);
            }, 0);
        }
        if (status === 'off') announcedEnableRef.current = false;
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [status]);

    useEffect(() => {
        const onKey = (event: KeyboardEvent) => {
            if (event.altKey && (event.key === 'v' || event.key === 'V')) {
                event.preventDefault();
                setEnabled(current => !current);
            }
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, []);

    // ---------- Speaking what happens in the lab ----------

    useEffect(() => {
        if (!enabled || !labFeedback) return;
        const timer = window.setTimeout(() => say(labFeedback), 0);
        return () => window.clearTimeout(timer);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [labFeedback]);

    const previousStepRef = useRef({ activity: activeActivity, step: activeStep });
    useEffect(() => {
        const previous = previousStepRef.current;
        previousStepRef.current = { activity: activeActivity, step: activeStep };
        if (!enabled) return;
        if (previous.activity !== activeActivity) {
            const fresh = completedSteps.length === 0;
            const message = `${activity.label}. ${readStep()} Say "read procedure" to hear the steps one by one.`;
            window.setTimeout(() => {
                endWalkthrough();
                if (fresh) startWalkthrough();
                else say(message);
            }, 0);
        } else if (activeStep > previous.step && !walkRef.current) {
            const message = `Well done, step ${previous.step} is complete. ${readStep()}`;
            window.setTimeout(() => say(message), 0);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [activeActivity, activeStep]);

    useEffect(() => {
        if (!enabled) return;
        const spoken = new WeakSet<Element>();
        const observer = new MutationObserver(() => {
            document.querySelectorAll<HTMLElement>('[role="dialog"]').forEach(dialog => {
                if (spoken.has(dialog) || dialog.closest('.voice-assistant-panel')) return;
                spoken.add(dialog);
                const heading = dialog.querySelector('h2, h3')?.textContent?.trim() || '';
                const body = Array.from(dialog.querySelectorAll('p')).map(p => p.textContent?.trim()).filter(Boolean).join(' ');
                const choices = Array.from(dialog.querySelectorAll('button')).map(b => b.textContent?.trim()).filter(Boolean);
                say(`${heading}. ${body} Say ${choices.map(c => `"${c!.toLowerCase()}"`).join(' or ')}.`);
            });
        });
        observer.observe(document.body, { childList: true, subtree: true });
        return () => observer.disconnect();
    }, [enabled, say]);

    // ---------- UI ----------

    /** Buttons send the same words as voice, through the same queue. */
    const sendTyped = (text: string) => {
        queueRef.current.push([text]);
        void processQueue();
    };

    const submitTyped = (event: React.FormEvent) => {
        event.preventDefault();
        const text = typed.trim();
        if (!text) return;
        setTyped('');
        if (asleep) setAsleep(false);
        queueRef.current.push([text]);
        void processQueue();
    };

    const statusText = busy ? 'Working...'
        : !enabled ? 'Voice off'
        : status === 'unsupported' ? 'Speech not supported in this browser. Use Chrome or Edge, or type commands below.'
            : status === 'blocked' ? 'Microphone blocked. Allow microphone access in the browser address bar.'
                : status === 'error' ? 'Microphone problem. Retrying...'
                    : asleep ? 'Sleeping: say "wake up"'
                        : busy ? 'Working...'
                            : status === 'listening' ? 'Listening' : 'Starting microphone...';

    return (
        <>
            {showNumbers && badges.map(badge => (
                <div
                    key={badge.id}
                    className="voice-number-badge"
                    style={{ transform: `translate(${badge.x}px, ${badge.y}px)` }}
                    aria-hidden="true"
                >
                    {badge.n}
                </div>
            ))}

            <section
                className={`voice-assistant-panel ${expanded ? 'is-expanded' : ''}`}
                aria-label="Voice assistant"
            >
                <div className="flex items-center gap-2">
                    <button
                        type="button"
                        onClick={() => setEnabled(current => !current)}
                        className={`voice-mic-button ${enabled && status === 'listening' && !asleep ? 'is-live' : ''}`}
                        aria-pressed={enabled}
                        aria-label={enabled ? 'Turn voice assistant off' : 'Turn voice assistant on'}
                        title="Voice assistant (Alt+V)"
                    >
                        {enabled ? <Mic size={20} /> : <MicOff size={20} />}
                    </button>
                    <div className="min-w-0 flex-1">
                        <div className="text-[0.7rem] font-black uppercase tracking-wide text-slate-500">Voice assistant</div>
                        <div className="truncate text-sm font-bold text-slate-900" role="status" aria-live="polite">{statusText}</div>
                    </div>
                    <button
                        type="button"
                        onClick={() => setExpanded(current => !current)}
                        className="rounded-md p-1.5 text-slate-600 hover:bg-slate-100"
                        aria-label={expanded ? 'Collapse voice assistant' : 'Expand voice assistant'}
                        aria-expanded={expanded}
                    >
                        {expanded ? <ChevronDown size={18} /> : <ChevronUp size={18} />}
                    </button>
                </div>

                {expanded && (
                    <div className="mt-2 space-y-2">
                        {(speech.interim || heard) && (
                            <div className="truncate rounded-md bg-slate-100 px-2 py-1 text-sm text-slate-700">
                                <span className="font-bold">Heard: </span>
                                <span className={speech.interim ? 'italic text-slate-500' : ''}>{speech.interim || heard}</span>
                            </div>
                        )}
                        {captureNote && (
                            <div className="rounded-md border border-orange-300 bg-orange-50 px-2 py-1 text-xs font-semibold text-orange-900" role="status">
                                {captureNote}
                            </div>
                        )}
                        {walkStep !== null && (
                            <div className="rounded-md border border-blue-300 bg-blue-50 p-2" role="group" aria-label="Procedure reading">
                                <div className="mb-1.5 text-xs font-black uppercase tracking-wide text-blue-800">
                                    {busy ? `Doing step ${walkStep + 1} of ${activity.steps.length}…` : `Step ${walkStep + 1} of ${activity.steps.length}: say “okay” or “yes” and I will do it`}
                                </div>
                                <div className="flex flex-wrap gap-1.5">
                                    <button
                                        type="button"
                                        onClick={() => sendTyped('okay')}
                                        className="flex items-center gap-1 rounded-md bg-blue-700 px-2.5 py-1 text-xs font-bold text-white hover:bg-blue-800"
                                    >
                                        <Check size={14} /> Okay
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => sendTyped('repeat')}
                                        className="flex items-center gap-1 rounded-md border border-blue-300 bg-white px-2 py-1 text-xs font-bold text-blue-800 hover:bg-blue-100"
                                    >
                                        <RotateCcw size={14} /> Repeat
                                    </button>
                                    {walkStep > 0 && (
                                        <button
                                            type="button"
                                            onClick={() => sendTyped('back')}
                                            className="rounded-md border border-blue-300 bg-white px-2 py-1 text-xs font-bold text-blue-800 hover:bg-blue-100"
                                        >
                                            Back
                                        </button>
                                    )}
                                    <button
                                        type="button"
                                        onClick={() => sendTyped('skip')}
                                        className="rounded-md border border-blue-300 bg-white px-2 py-1 text-xs font-bold text-blue-800 hover:bg-blue-100"
                                    >
                                        Skip
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => sendTyped('stop reading')}
                                        className="rounded-md border border-slate-300 bg-white px-2 py-1 text-xs font-bold text-slate-700 hover:bg-slate-50"
                                    >
                                        Stop reading
                                    </button>
                                </div>
                            </div>
                        )}
                        {reply && (
                            <div className="flex max-h-[5.5rem] gap-1.5 overflow-y-auto rounded-md border border-amber-300 bg-amber-50 px-2 py-1.5 text-sm font-semibold text-slate-900">
                                <Volume2 size={16} className="mt-0.5 shrink-0 text-amber-700" aria-hidden="true" />
                                <span>{reply}</span>
                            </div>
                        )}

                        <form onSubmit={submitTyped} className="flex gap-1.5">
                            <label htmlFor="voice-typed-command" className="sr-only">Type a command</label>
                            <input
                                id="voice-typed-command"
                                value={typed}
                                onChange={event => setTyped(event.target.value)}
                                placeholder='Or type, e.g. "move 3 onto 7"'
                                className="min-w-0 flex-1 rounded-md border border-slate-300 bg-white px-2 py-1.5 text-sm text-slate-900 outline-none focus:border-amber-600"
                            />
                            <button type="submit" className="brand-button flex items-center rounded-md border px-2" aria-label="Run command">
                                <Send size={16} />
                            </button>
                        </form>

                        <div className="flex flex-wrap items-center gap-1.5">
                            <button
                                type="button"
                                onClick={() => {
                                    setShowNumbers(!showNumbers);
                                }}
                                className="flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2 py-1 text-xs font-bold text-slate-700 hover:bg-slate-50"
                                aria-pressed={showNumbers}
                            >
                                <Hash size={14} /> {showNumbers ? 'Hide numbers' : 'Show numbers'}
                            </button>
                            {walkStep === null && (
                                <button
                                    type="button"
                                    onClick={() => startWalkthrough()}
                                    className="flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2 py-1 text-xs font-bold text-slate-700 hover:bg-slate-50"
                                    title="Read the procedure aloud one step at a time"
                                >
                                    <ListOrdered size={14} /> Read procedure
                                </button>
                            )}
                            <button
                                type="button"
                                onClick={() => setShowHelp(current => !current)}
                                className="rounded-md border border-slate-300 bg-white px-2 py-1 text-xs font-bold text-slate-700 hover:bg-slate-50"
                                aria-expanded={showHelp}
                            >
                                {showHelp ? 'Hide commands' : 'Commands'}
                            </button>
                            <button
                                type="button"
                                onClick={() => setNearVoiceOnly(current => !current)}
                                className="rounded-md border border-slate-300 bg-white px-2 py-1 text-xs font-bold text-slate-700 hover:bg-slate-50"
                                aria-pressed={nearVoiceOnly}
                                title="When on, quieter voices further from the microphone are ignored"
                            >
                                {nearVoiceOnly ? 'Nearest voice only' : 'Hear all voices'}
                            </button>
                            <label className="sr-only" htmlFor="voice-language">Speech language</label>
                            <select
                                id="voice-language"
                                value={lang}
                                onChange={event => setLang(event.target.value)}
                                className="rounded-md border border-slate-300 bg-white px-1.5 py-1 text-xs font-bold text-slate-700"
                            >
                                {LANGUAGES.some(l => l.code === lang) ? null : <option value={lang}>{lang}</option>}
                                {LANGUAGES.map(l => <option key={l.code} value={l.code}>{l.label}</option>)}
                            </select>
                        </div>

                        {showHelp && (
                            <div className="max-h-[40vh] space-y-1.5 overflow-y-auto rounded-md border border-slate-200 bg-white p-2 text-xs text-slate-700">
                                <p className="font-semibold text-slate-900">Every item shows a yellow number. Use the number or the item's name.</p>
                                {HELP_GROUPS.map(group => (
                                    <div key={group.title}>
                                        <div className="font-black uppercase tracking-wide text-amber-800">{group.title}</div>
                                        <div>{group.examples.map(e => `“${e}”`).join(' · ')}</div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                )}
            </section>
        </>
    );
};

export default VoiceAssistant;
