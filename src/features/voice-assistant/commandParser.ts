import { findTopicAnswer } from './labKnowledge';

/**
 * Turns a spoken (or typed) sentence into a structured lab intent.
 * Kept free of React and DOM code so it can be reasoned about and tested alone.
 */

export type ItemRef =
    | { kind: 'number'; n: number }
    | { kind: 'name'; phrase: string }
    | { kind: 'it' };

export type PlaceTarget =
    | { kind: 'item'; ref: ItemRef }
    | { kind: 'bench' }
    | { kind: 'sink' }
    | { kind: 'trash' }
    | { kind: 'cabinet' };

export type ObservationField = 'redLitmus' | 'blueLitmus' | 'classification' | 'hibiscusIndicator';

export type SimpleAction = 'squeeze' | 'dip' | 'tear' | 'fold' | 'press';

export type Intent =
    | { type: 'help' }
    | { type: 'sleep' }
    | { type: 'stop' }
    | { type: 'repeat' }
    | { type: 'undo' }
    | { type: 'redo' }
    | { type: 'reset' }
    | { type: 'nextActivity' }
    | { type: 'previousActivity' }
    | { type: 'goToActivity'; n: number }
    | { type: 'readStep' }
    | { type: 'readHint' }
    | { type: 'readAllSteps' }
    | { type: 'listItems' }
    | { type: 'describe'; ref: ItemRef }
    | { type: 'showNumbers'; show: boolean }
    | { type: 'shelves'; open: boolean; shelf?: number }
    | { type: 'move'; item: ItemRef; target: PlaceTarget }
    | { type: 'pickUp'; item: ItemRef }
    | { type: 'hover'; target: PlaceTarget }
    | { type: 'nudge'; dx: number; dy: number }
    | { type: 'drop' }
    | { type: 'putBack' }
    | { type: 'action'; action: SimpleAction; item: ItemRef }
    | { type: 'grind' }
    | { type: 'stir'; target: ItemRef }
    | { type: 'shake'; item: ItemRef }
    | { type: 'record'; sample: string; field?: ObservationField; value?: string }
    | { type: 'verify'; sample: string }
    | { type: 'table' }
    | { type: 'speechRate'; faster: boolean }
    | { type: 'choose'; n: number }
    | { type: 'click'; label: string }
    | { type: 'ask'; answer: string }
    | { type: 'unknown'; text: string };

const NUMBER_WORDS: Record<string, number> = {
    zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
    eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17,
    eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40,
    first: 1, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6, seventh: 7, eighth: 8, ninth: 9, tenth: 10,
};

/** Words speech engines commonly hear instead of a number after "number". */
const NUMBER_SOUNDALIKES: Record<string, string> = {
    won: '1', to: '2', too: '2', tu: '2', for: '4', fore: '4', tree: '3', free: '3', sex: '6', ate: '8', nein: '9', tin: '10',
};

export const normalizeTranscript = (raw: string) => {
    let text = raw
        .toLowerCase()
        .replace(/[’']/g, '')
        .replace(/[.,!?;:"]/g, ' ')
        .replace(/#\s*(\d+)/g, ' number $1 ')
        .replace(/\s+/g, ' ')
        .trim();

    text = text.replace(/\b(that|this|the same|same) one\b/g, 'it');
    // Sample names that speech engines often mishear.
    text = text
        .replace(/\bsolution (hey|eh|ay|eight)\b/g, 'solution a')
        .replace(/\bsolution (be|bee|bea)\b/g, 'solution b')
        .replace(/\bsolution (see|sea|si|she)\b/g, 'solution c')
        .replace(/\b(pestel|pistol|pestal)\b/g, 'pestle')
        .replace(/\b(more tar|mortal|motor)\b/g, 'mortar')
        .replace(/\b(litmus|let miss|lit miss|litmos)\b/g, 'litmus')
        .replace(/\b(beeker|bika|b car)\b/g, 'beaker')
        .replace(/\b(hibiscus|hi biscus|hibiscuss)\b/g, 'hibiscus');

    // "twenty one" -> 21
    text = text.replace(/\b(twenty|thirty|forty)[\s-](one|two|three|four|five|six|seven|eight|nine)\b/g,
        (_, tens: string, unit: string) => String(NUMBER_WORDS[tens] + NUMBER_WORDS[unit]));
    text = text.replace(/\b[a-z]+\b/g, word => (word in NUMBER_WORDS ? String(NUMBER_WORDS[word]) : word));
    text = text.replace(/\b(number|item|no)\s+(won|to|too|tu|for|fore|tree|free|sex|ate|nein|tin)\b/g,
        (_, cue: string, word: string) => `${cue} ${NUMBER_SOUNDALIKES[word]}`);
    // "3-5" or "3 - 5" after a move verb means "3 to 5"
    text = text.replace(/\b(\d+)\s*-\s*(\d+)\b/g, '$1 to $2');
    // Strip politeness and filler so "please could you move 3 to 5" still parses.
    text = text
        .replace(/^(hey |ok |okay )?(lab|assistant|computer)\b\s*/, '')
        .replace(/\b(please|kindly|can you|could you|would you|i want to|i would like to|i'd like to|lets|let us|now|then|just)\b/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
    return text;
};

const stripArticles = (phrase: string) =>
    phrase.replace(/(?<!solution )\b(the|a|an|some|of|with|my|this|that)\b/g, ' ').replace(/\s+/g, ' ').trim();

export const parseItemRef = (phraseRaw: string): ItemRef | null => {
    const phrase = stripArticles(phraseRaw);
    if (!phrase) return null;
    if (/^(it|them|that one|this one|one)$/.test(phrase)) return { kind: 'it' };
    const numbered = phrase.match(/^(?:number|item|no)?\s*(\d{1,3})$/);
    if (numbered) return { kind: 'number', n: Number(numbered[1]) };
    return { kind: 'name', phrase };
};

const parsePlace = (phraseRaw: string): PlaceTarget | null => {
    const phrase = stripArticles(phraseRaw);
    if (/^(bench|workbench|work bench|table|desk|counter|work ?space|lab bench)$/.test(phrase)) return { kind: 'bench' };
    if (/^(sink|tap|basin|water tap|running water)$/.test(phrase)) return { kind: 'sink' };
    if (/^(trash|trash can|bin|dustbin|dust bin|rubbish|rubbish bin|waste|waste bin|waste container|garbage)$/.test(phrase)) return { kind: 'trash' };
    if (/^(cabinet|cupboard|shelf|shelves|storage|store)$/.test(phrase)) return { kind: 'cabinet' };
    const ref = parseItemRef(phrase);
    return ref ? { kind: 'item', ref } : null;
};

const NUDGE_SIZES: Record<string, number> = { little: 0.5, bit: 0.5, slightly: 0.5, small: 0.5, more: 2, lot: 2, far: 2, much: 2 };

const parseNudge = (text: string): Intent | null => {
    const match = text.match(/^(?:move |go |nudge |shift )?(?:it |hand )?(?:a )?(little |bit |slightly |small |more |lot |far |much )?(?:bit |lot )?(left|right|up|down|higher|lower)(?: a)?( little| bit| more| lot)?$/);
    if (!match) return null;
    const sizeWord = (match[1] || match[3] || '').trim();
    const scale = NUDGE_SIZES[sizeWord] ?? 1;
    const step = 24 * scale;
    switch (match[2]) {
        case 'left': return { type: 'nudge', dx: -step, dy: 0 };
        case 'right': return { type: 'nudge', dx: step, dy: 0 };
        case 'up':
        case 'higher': return { type: 'nudge', dx: 0, dy: -step };
        default: return { type: 'nudge', dx: 0, dy: step };
    }
};

const OBSERVATION_COLOURS: Array<[RegExp, string]> = [
    [/\b(no (observable )?(colou?r )?change|no change|unchanged|nothing|same|did not change|didnt change|stayed the same|pink)\b/, 'No observable colour change'],
    [/\bred\b/, 'Red'],
    [/\bblue\b/, 'Blue'],
    [/\bgreen\b/, 'Green'],
];

export const parseRecord = (body: string): Extract<Intent, { type: 'record' }> => {
    let field: ObservationField | undefined;
    let rest = body;
    const takeField = (pattern: RegExp, value: ObservationField) => {
        if (field) return;
        const m = rest.match(pattern);
        if (m) {
            field = value;
            rest = (rest.slice(0, m.index) + ' ' + rest.slice((m.index || 0) + m[0].length)).trim();
        }
    };
    takeField(/\bred litmus( paper)?\b/, 'redLitmus');
    takeField(/\bblue litmus( paper)?\b/, 'blueLitmus');
    takeField(/\b(hibiscus|indicator|plant extract|extract|flower)( indicator)?\b/, 'hibiscusIndicator');
    takeField(/\b(classification|conclusion|class|type)\b/, 'classification');

    let value: string | undefined;
    const classMatch = rest.match(/\b(acid|acidic|base|basic|alkaline|alkali|neutral)\b/);
    if (classMatch && (!field || field === 'classification')) {
        field = 'classification';
        value = classMatch[1].startsWith('acid') ? 'Acid' : classMatch[1] === 'neutral' ? 'Neutral' : 'Base';
        rest = rest.replace(classMatch[0], ' ');
    } else {
        for (const [pattern, colour] of OBSERVATION_COLOURS) {
            const m = rest.match(pattern);
            if (m) {
                value = colour;
                rest = rest.replace(m[0], ' ');
                break;
            }
        }
    }

    const sample = stripArticles(rest.replace(/\b(is|was|as|turned|turns|turn|became|becomes|for|colou?r|it|changed to|changed|changes|change|to|went|goes|gives|shows|stayed|stays|remained|remains|paper|litmus|result|row|=)\b/g, ' '));
    return { type: 'record', sample, field, value };
};

const MOVE_VERBS = '(?:move|put|place|take|bring|carry|drag|pour|add|transfer|drop|set|insert|fill|empty|tip)';
const PREPOSITIONS = '(?:onto|on to|into|in to|inside|on top of|on|in|to|over|above|towards|toward|next to|beside|near)';

export const parseCommand = (raw: string): Intent => {
    const text = normalizeTranscript(raw);
    if (!text) return { type: 'unknown', text: raw };

    if (/^(help|commands|what can i say|what can you do|options|show commands)$/.test(text)) return { type: 'help' };
    if (/^(stop listening|go to sleep|sleep|mute( microphone)?|turn off (voice|microphone|mic)|voice off)$/.test(text)) return { type: 'sleep' };
    if (/^(stop|wait|halt|abort|freeze)$/.test(text)) return { type: 'stop' };
    if (/^(repeat|say (that|it) again|again|pardon|what did you say)$/.test(text)) return { type: 'repeat' };
    if (/^(undo|go back|undo (that|last( action)?))$/.test(text)) return { type: 'undo' };
    if (/^(redo|redo (that|last( action)?))$/.test(text)) return { type: 'redo' };
    if (/^(reset|reset (the )?(lab|laboratory|activity|experiment)|start (again|over))$/.test(text)) return { type: 'reset' };
    if (/^(next activity|go to next activity|next experiment)$/.test(text)) return { type: 'nextActivity' };
    if (/^(previous activity|last activity|go to previous activity|previous experiment)$/.test(text)) return { type: 'previousActivity' };
    const activityMatch = text.match(/^(?:go to |open |start |switch to )?activity (\d)$/);
    if (activityMatch) return { type: 'goToActivity', n: Number(activityMatch[1]) };

    if (/^(read( the)? (current )?step|what (is the )?(next|current) step|what next|whats next|what do i do( next| now)?|next step|current step|where am i)$/.test(text)) return { type: 'readStep' };
    if (/^(hint|give me a hint|help me|i am stuck|im stuck|how do i do (this|that)|read( the)? hint)$/.test(text)) return { type: 'readHint' };
    if (/^(read (all )?(the )?(steps|procedure|instructions)|read procedure|what are the steps)$/.test(text)) return { type: 'readAllSteps' };
    if (/^(what( is|s)? (on|in) (the )?(bench|workbench|table|lab|screen)|list( items| apparatus| everything)?|what (can|do) (i|you) see|whats (there|here)|describe (the )?(lab|bench|workbench|scene))$/.test(text)) return { type: 'listItems' };

    if (/^(show|display) (the )?(numbers|labels|tags)$|^numbers on$/.test(text)) return { type: 'showNumbers', show: true };
    if (/^hide (the )?(numbers|labels|tags)$|^numbers off$/.test(text)) return { type: 'showNumbers', show: false };

    if (/^(speak|talk) (faster|quicker)$/.test(text)) return { type: 'speechRate', faster: true };
    if (/^(speak|talk) (slower|more slowly)$/.test(text)) return { type: 'speechRate', faster: false };

    const shelf = text.match(/^(open|close|shut) (?:the )?(?:cabinet |cupboard )?(?:all )?(?:the )?(?:shelf|shelves|cabinet|cupboard|doors?)(?: number)?(?: (\d+))?(?: doors?)?$/);
    if (shelf) return { type: 'shelves', open: shelf[1] === 'open', shelf: shelf[2] ? Number(shelf[2]) : undefined };

    if (/^(open|close|show|hide) (the )?(observation |data |results )?table$/.test(text)) return { type: 'table' };

    const topicAnswer = findTopicAnswer(text);
    if (topicAnswer) return { type: 'ask', answer: topicAnswer };

    const describe = text.match(/^(?:what is|whats|describe|tell me about|which is|where is|wheres|find) (.+)$/);
    if (describe) {
        const ref = parseItemRef(describe[1]);
        if (ref) return { type: 'describe', ref };
    }

    const choose = text.match(/^(?:number |item )?(\d{1,3})$|^(?:the )?(\d{1,3})(?:st|nd|rd|th)? (?:one|1)$/);
    if (choose) return { type: 'choose', n: Number(choose[1] || choose[2]) };

    if (/^(drop( it)?|release( it)?|let go|let it go|put it down|place it|leave it( there)?|done)$/.test(text)) return { type: 'drop' };
    if (/^(put it back|cancel|never mind|nevermind|go back to start|return it)$/.test(text)) return { type: 'putBack' };

    const nudge = parseNudge(text);
    if (nudge) return nudge;

    if (/^(grind|crush|pound|mash)( (the )?(petals|flowers|hibiscus|leaves))?( (with|using) (the )?pestle)?$/.test(text)) return { type: 'grind' };

    const stir = text.match(/^(?:stir|mix)(?: (?:in |up )?(.+?))?(?: (?:with|using) (?:the )?(?:glass )?rod)?$/);
    if (stir) {
        const ref = stir[1] ? parseItemRef(stir[1]) : null;
        if (ref) return { type: 'stir', target: ref };
    }

    const shake = text.match(/^(?:shake|swirl|agitate) (.+)$/);
    if (shake) {
        const ref = parseItemRef(shake[1]);
        if (ref) return { type: 'shake', item: ref };
    }

    const verify = text.match(/^(?:verify|check|confirm|mark) (.+?)(?: (?:row|result|answer|classification))?$/);
    if (verify && !/^(it|that)$/.test(verify[1])) return { type: 'verify', sample: stripArticles(verify[1]) };

    const record = text.match(/^(?:record|write|enter|note|set|log|mark down|observation)\s+(.+)$/);
    if (record) return parseRecord(record[1]);

    const actionMatch = text.match(/^(squeeze|press|dip|tear|tear off|rip|fold|tap|use) (.+)$/);
    if (actionMatch) {
        const ref = parseItemRef(actionMatch[2].replace(/^(a strip from|strip from|from|out)\b/, ''));
        const verb = actionMatch[1];
        const action: SimpleAction = verb.startsWith('tear') || verb === 'rip' ? 'tear'
            : verb === 'squeeze' ? 'squeeze'
                : verb === 'dip' ? 'dip'
                    : verb === 'fold' ? 'fold'
                        : 'press';
        if (ref) return { type: 'action', action, item: ref };
    }

    const pick = text.match(/^(?:pick up|pick|grab|hold|lift|take hold of|select) (.+?)(?: up)?$/);
    if (pick) {
        const ref = parseItemRef(pick[1]);
        if (ref) return { type: 'pickUp', item: ref };
    }

    const moveMatch = text.match(new RegExp(`^${MOVE_VERBS} (.+?) ${PREPOSITIONS} (.+)$`));
    if (moveMatch) {
        const item = parseItemRef(moveMatch[1]);
        const target = parsePlace(moveMatch[2]);
        if (item && target) return { type: 'move', item, target };
    }
    const hover = text.match(new RegExp(`^(?:move |go |hover |carry |hold it |bring it |take it )?(?:it |them )?${PREPOSITIONS} (.+)$`));
    if (hover) {
        const target = parsePlace(hover[1]);
        if (target) return { type: 'hover', target };
    }

    const throwAway = text.match(/^(?:throw away|throw out|throw|dispose of|dispose|discard|bin|trash|dump) (.+?)(?: away)?$/);
    if (throwAway) {
        const ref = parseItemRef(throwAway[1]);
        if (ref) return { type: 'move', item: ref, target: { kind: 'trash' } };
    }

    const store = text.match(/^(?:put away|return|store|put back|tidy away) (.+?)(?: away| back)?$|^(?:put|place) (.+?) (?:away|back)$/);
    if (store) {
        const ref = parseItemRef(store[1] || store[2]);
        if (ref) return { type: 'move', item: ref, target: { kind: 'cabinet' } };
    }

    const wash = text.match(/^(?:wash|rinse|clean|empty|drain|pour out) (.+)$/);
    if (wash) {
        const ref = parseItemRef(wash[1].replace(/\b(in|into|at) (the )?(sink|tap)\b/, ''));
        if (ref) return { type: 'move', item: ref, target: { kind: 'sink' } };
    }

    const takeOut = text.match(/^(?:take out|get out|bring out|take|get|fetch|bring) (.+?)(?: out)?$/);
    if (takeOut) {
        const ref = parseItemRef(takeOut[1].replace(/\b(from|of) (the )?(cabinet|cupboard|shelf)\b/, ''));
        if (ref) return { type: 'move', item: ref, target: { kind: 'bench' } };
    }

    const click = text.match(/^(?:click|press|tap|choose|select|push) (?:the )?(.+?)(?: button)?$/);
    if (click) return { type: 'click', label: click[1] };

    // Short dialog answers are treated as button presses.
    if (/^(ok|okay|yes|no|cancel|confirm|close|continue|got it|return as is)$/.test(text)) return { type: 'click', label: text };

    return { type: 'unknown', text };
};
