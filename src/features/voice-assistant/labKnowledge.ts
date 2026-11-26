/**
 * What the assistant can explain. It is deliberately limited to this experiment:
 * acids, bases, neutral solutions and indicators (litmus and hibiscus extract).
 *
 * It never tells a learner whether a particular lab sample is an acid or a base;
 * finding that out is the point of the experiment, so it explains how to test instead.
 */

interface TopicAnswer {
    pattern: RegExp;
    answer: string;
}

const LAB_SAMPLES = /\b(solution [abc]|vinegar|baking soda|distilled water|water|lemon( juice)?|orange( juice)?|soap( solution)?|ash( solution)?|hydrochloric acid|sodium hydroxide)\b/;

const TOPICS: TopicAnswer[] = [
    {
        pattern: /\b(what (is|are) (an? )?acids?|define (an? )?acid|meaning of acid|acid mean)\b/,
        answer: 'An acid is a substance that turns blue litmus paper red. Acids taste sour, but you must never taste anything in a laboratory. Acids have a pH below 7.',
    },
    {
        pattern: /\b(what (is|are) (an? )?(bases?|alkalis?)|define (an? )?(base|alkali)|meaning of (base|alkali)|(base|alkali) mean)\b/,
        answer: 'A base is a substance that turns red litmus paper blue. Bases that dissolve in water are called alkalis. They often feel soapy. Bases have a pH above 7.',
    },
    {
        pattern: /\b(what (is|are) (an? )?neutral( solutions?| substances?)?|define neutral|meaning of neutral)\b/,
        answer: 'A neutral substance is neither an acid nor a base. It does not change the colour of red or blue litmus paper, and its pH is 7.',
    },
    {
        pattern: /\b(what (is|are) (an? )?indicators?|define (an? )?indicator|meaning of indicator|why (do we )?use (an? )?indicators?)\b/,
        answer: 'An indicator is a substance that changes colour depending on whether a solution is acidic, basic or neutral. In this lab you use litmus paper and an extract made from hibiscus flowers.',
    },
    {
        pattern: /\b(what (is|are) litmus|litmus paper (is|made)|how does litmus( paper)? work|what does litmus do)\b/,
        answer: 'Litmus is an indicator made from lichens. Blue litmus paper turns red in an acid. Red litmus paper turns blue in a base. In a neutral solution neither paper changes colour.',
    },
    {
        pattern: /\b(red litmus)\b.*\b(turn|change|become|colou?r|mean)|\b(what (happens|does) .*red litmus)/,
        answer: 'Red litmus paper turns blue in a base. In an acid or a neutral solution it stays red.',
    },
    {
        pattern: /\b(blue litmus)\b.*\b(turn|change|become|colou?r|mean)|\b(what (happens|does) .*blue litmus)/,
        answer: 'Blue litmus paper turns red in an acid. In a base or a neutral solution it stays blue.',
    },
    {
        pattern: /\b(hibiscus|plant extract|flower extract|natural indicator)\b.*\b(colou?r|turn|change|acid|base|work|show)|\b(colou?r).*\b(hibiscus|extract)\b/,
        answer: 'The hibiscus extract is a natural indicator. In an acid it turns red or pink. In a base it turns green. In a neutral solution there is no clear colour change.',
    },
    {
        pattern: /\b(why) .*(add )?(distilled )?water\b.*\b(mortar|petals|extract|grind)|\bwhy (add|use) (distilled )?water\b/,
        answer: 'Distilled water dissolves the pigment from the crushed petals to make the indicator solution. Distilled water is used because it is neutral and will not change the indicator.',
    },
    {
        pattern: /\b(why|how come) .*(grind|crush|pestle|mortar)\b/,
        answer: 'Grinding the petals breaks open the plant cells so the coloured pigment can come out. That pigment is the indicator.',
    },
    {
        pattern: /\b(why) .*(filter|funnel|filter paper|decant)\b/,
        answer: 'Filtering removes the solid pieces of petals, so you are left with a clear coloured extract that is easy to see colour changes in.',
    },
    {
        pattern: /\b(why) .*(clean|separate|different) dropper|\bwhy not mix\b|\b(contaminat)/,
        answer: 'Each solution has its own dropper so the solutions do not mix. Mixing an acid and a base changes them, which would give wrong results.',
    },
    {
        pattern: /\b(what (is|does) ph|ph scale|what does ph mean|define ph)\b/,
        answer: 'The pH scale measures how acidic or basic a solution is. It goes from 0 to 14. Below 7 is acidic, 7 is neutral, and above 7 is basic.',
    },
    {
        pattern: /\b(safety|safe|danger|dangerous|careful|precaution|taste|touch|wash (my )?hands)\b/,
        answer: 'Lab safety: never taste or smell chemicals directly, keep solutions off your skin and eyes, use a clean dropper for each solution, and wash your hands after the experiment.',
    },
    {
        pattern: /\b(how (do i|can i|to) (tell|know|test|find out|identify|classify)|how (do|can) (we|you) (tell|know|test|identify|classify))\b/,
        answer: 'Put a little of the solution in a test tube, then dip red and blue litmus paper or add hibiscus extract. If blue litmus turns red, or the extract turns red, it is an acid. If red litmus turns blue, or the extract turns green, it is a base. If nothing changes, it is neutral.',
    },
    {
        pattern: /\b(difference between|compare) .*(acid|base|alkali)/,
        answer: 'Acids turn blue litmus red and have a pH below 7. Bases turn red litmus blue and have a pH above 7. Neutral solutions change neither and have a pH of 7.',
    },
];

const isQuestion = (text: string) =>
    /^(what|whats|why|how|which|is|are|does|do|did|can|could|should|when|explain|tell me|define|describe|meaning|difference)\b/.test(text) ||
    /\b(mean|meaning)$/.test(text);

/** Answer a question about the experiment's science, or return null if it is not one. */
export const findTopicAnswer = (text: string): string | null => {
    if (!isQuestion(text)) return null;
    // "Is vinegar an acid?" — the learner should find out by testing it.
    if (LAB_SAMPLES.test(text) && /\b(acid|acidic|base|basic|alkali|alkaline|neutral)\b/.test(text)) {
        const sample = text.match(LAB_SAMPLES)![0];
        return `That is what this experiment will show you. Test ${sample} with red and blue litmus paper, or with the hibiscus extract, and look at the colour change. Then decide whether it is an acid, a base or neutral.`;
    }
    for (const topic of TOPICS) {
        if (topic.pattern.test(text)) return topic.answer;
    }
    return null;
};

export const OFF_TOPIC_REPLY =
    'I can only help with this acids, bases and indicators experiment. Say "what next" for the next step, "help" for commands, or ask something like "what is an indicator".';
