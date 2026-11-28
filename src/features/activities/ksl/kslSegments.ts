import type { LabActivity } from '../../types/activities';
import type { SignClipManifest, SignSegment } from '../../../shared/sign-language/types';
import { KSL_CLIPS } from './kslClips';
import { KSL_INTRO_TEXT, KSL_QUIZ_TEXT, KSL_SAFETY_TEXT, LAB_HAS_QUIZ } from './kslContent';

export const KSL_STEP_UNAVAILABLE = 'KSL video unavailable for this step.';
export const KSL_SECTION_UNAVAILABLE = 'KSL video unavailable for this section.';

/** Manifest key for one procedure step, e.g. "activity-2/5". */
export const kslStepKey = (activityId: string, stepId: string | number) => `${activityId}/${stepId}`;

/**
 * What the interpreter window offers for the step the learner is on:
 * the lab introduction, the safety briefing, the current step (and the quiz, when the lab has one).
 */
export const buildKslSegments = (
    activity: LabActivity,
    stepIndex: number,
    clips: SignClipManifest = KSL_CLIPS,
): SignSegment[] => {
    const index = Math.max(0, Math.min(activity.steps.length - 1, stepIndex));
    const step = activity.steps[index];
    const segments: SignSegment[] = [
        { id: 'intro', label: 'Intro', description: KSL_INTRO_TEXT, clip: clips.intro, unavailableMessage: KSL_SECTION_UNAVAILABLE },
        { id: 'safety', label: 'Safety', description: KSL_SAFETY_TEXT, clip: clips.safety, unavailableMessage: KSL_SECTION_UNAVAILABLE },
    ];
    if (step) {
        segments.push({
            id: 'step',
            label: `Step ${index + 1}`,
            clip: clips[kslStepKey(activity.id, step.id ?? index + 1)],
            unavailableMessage: KSL_STEP_UNAVAILABLE,
        });
    }
    if (LAB_HAS_QUIZ) {
        segments.push({ id: 'quiz', label: 'Quiz', description: KSL_QUIZ_TEXT, clip: clips.quiz, unavailableMessage: KSL_SECTION_UNAVAILABLE });
    }
    return segments;
};
