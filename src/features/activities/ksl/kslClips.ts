import type { SignClipManifest } from '../../../shared/sign-language/types';

/**
 * Kenyan Sign Language (KSL) clips for this lab.
 *
 * Keys:
 *   "intro", "safety", "quiz"         lab-wide sections
 *   "<activity id>/<step id>"         one procedure step, e.g. "activity-2/5"
 *                                     (ids come from LAB_ACTIVITIES in ../labActivities.ts)
 *
 * `null` means the clip has not been recorded yet; the lab then shows
 * "KSL video unavailable for this step."
 *
 * To add a clip:
 *   1. Put the video in public/ksl/, e.g. public/ksl/activity-2/step-5.mp4
 *      (MP4 / H.264 plays everywhere; keep it short and the signer well lit).
 *   2. Replace the `null` with:
 *        {
 *          src: '/ksl/activity-2/step-5.mp4',
 *          captionsSrc: '/ksl/activity-2/step-5.vtt',   // optional
 *          signedText: '<the exact step text the interpreter signed>',
 *          review: { reviewedBy: '<qualified KSL interpreter>', reviewedOn: '2026-12-01' },
 *        }
 *      Only clips with a completed review are ever shown.
 *   3. Run `npm run check:ksl`. It fails if a key does not match a real step, a file is
 *      missing, a review is incomplete, or the step's wording has changed since the clip
 *      was signed (so the clip may no longer match the step).
 */
export const KSL_CLIPS: SignClipManifest = {
    intro: null,
    safety: null,
    quiz: null,

    // 1. Preparation of indicator using plant extract
    'activity-1/1': null,
    'activity-1/2': null,
    'activity-1/3': null,
    'activity-1/4': null,
    'activity-1/5': null,
    'activity-1/6': null,
    'activity-1/7': null,

    // 2. Identifying acids and bases using plant extract
    'activity-2/1': null,
    'activity-2/2': null,
    'activity-2/3': null,
    'activity-2/4': null,
    'activity-2/5': null,
    'activity-2/6': null,

    // 3. Classification of solutions using standard references
    'activity-3/1': null,
    'activity-3/2': null,
    'activity-3/3': null,
    'activity-3/4': null,
    'activity-3/5': null,
    'activity-3/6': null,

    // 4. Identifying acids and bases using litmus paper
    'activity-4/1': null,
    'activity-4/2': null,
    'activity-4/3': null,
    'activity-4/4': null,
    'activity-4/5': null,
    'activity-4/6': null,
};
