/**
 * A sign language video for one part of a lab (an introduction, a safety briefing,
 * one procedure step, a quiz...).
 *
 * Only clips reviewed by a qualified interpreter may be shown. A clip without a
 * complete `review` is treated as unavailable, exactly like a missing clip.
 */
export interface SignClip {
    /** Video URL, usually under /public (e.g. "/ksl/activity-1/step-1.mp4"). */
    src: string;
    /** Optional WebVTT captions with the English text of what is signed. */
    captionsSrc?: string;
    /** Optional still image shown before the video plays. */
    poster?: string;
    /**
     * The exact instruction text the interpreter signed. Used to detect clips that no
     * longer match their step after the step's wording was changed.
     */
    signedText: string;
    review: {
        /** Name of the qualified interpreter who reviewed the clip. */
        reviewedBy: string;
        /** ISO date of the review, e.g. "2026-11-28". */
        reviewedOn: string;
    };
}

/**
 * Clips for one lab, keyed by segment key. `null` marks a segment that is known to need
 * a clip but has none yet, so coverage stays visible in one place.
 */
export type SignClipManifest = Record<string, SignClip | null>;

/** One item the interpreter window can show, e.g. "Intro", "Safety", "Step 3". */
export interface SignSegment {
    /** Stable id, e.g. "intro" or "step". */
    id: string;
    /** Short label for the segment tab. */
    label: string;
    /** Text the clip should match: the step's instruction, shown for context. */
    description?: string;
    clip: SignClip | null | undefined;
    /** Shown when there is no usable clip. */
    unavailableMessage: string;
}

/** True when a clip exists and carries a complete interpreter review. */
export const isReviewedClip = (clip: SignClip | null | undefined): clip is SignClip =>
    !!clip && !!clip.src && !!clip.review?.reviewedBy?.trim() && !!clip.review?.reviewedOn?.trim();
