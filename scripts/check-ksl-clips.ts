/**
 * Checks that every KSL clip is mapped to the right part of the lab.
 * Run with: npm run check:ksl
 *
 * Fails (exit code 1) when:
 *   - a manifest key does not match a real step id (or intro / safety / quiz)
 *   - a step has no entry in the manifest at all
 *   - a clip's video or captions file is missing from public/
 *   - a clip has no completed interpreter review
 *   - the text a clip signed differs from the step's current wording
 * Steps that have no clip yet (null) are listed but do not fail the check.
 */
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { LAB_ACTIVITIES } from '../src/features/activities/labActivities.ts';
import { KSL_CLIPS } from '../src/features/activities/ksl/kslClips.ts';
import { KSL_INTRO_TEXT, KSL_QUIZ_TEXT, KSL_SAFETY_TEXT, LAB_HAS_QUIZ } from '../src/features/activities/ksl/kslContent.ts';

// npm runs scripts from the project folder (this file is bundled elsewhere before it runs).
const root = process.cwd();
const publicDir = join(root, 'public');
const normalise = (text: string) => text.replace(/\s+/g, ' ').trim().toLowerCase();

/** Every segment the lab needs, with the text its clip must sign. */
const expected = new Map<string, { label: string; text: string }>([
    ['intro', { label: 'Introduction', text: KSL_INTRO_TEXT }],
    ['safety', { label: 'Safety instructions', text: KSL_SAFETY_TEXT }],
]);
if (LAB_HAS_QUIZ) expected.set('quiz', { label: 'Quiz', text: KSL_QUIZ_TEXT });
for (const activity of Object.values(LAB_ACTIVITIES)) {
    activity.steps.forEach((step, index) => {
        expected.set(`${activity.id}/${step.id ?? index + 1}`, {
            label: `${activity.label}, step ${index + 1}`,
            text: step.txt,
        });
    });
}

const errors: string[] = [];
const missing: string[] = [];
const ok: string[] = [];

for (const key of Object.keys(KSL_CLIPS)) {
    if (!expected.has(key) && !(key === 'quiz' && !LAB_HAS_QUIZ)) {
        errors.push(`"${key}" is not a step in this lab. Check the activity and step id.`);
    }
}

for (const [key, { label, text }] of expected) {
    if (!(key in KSL_CLIPS)) {
        errors.push(`${key} (${label}) has no entry. Add "${key}": null until a clip is recorded.`);
        continue;
    }
    const clip = KSL_CLIPS[key];
    if (!clip) {
        missing.push(`${key}  ${label}`);
        continue;
    }
    const problems: string[] = [];
    if (!clip.review?.reviewedBy?.trim() || !clip.review?.reviewedOn?.trim()) problems.push('no completed interpreter review');
    for (const [what, src] of [['video', clip.src], ['captions', clip.captionsSrc]] as const) {
        if (!src) continue;
        if (/^https?:\/\//.test(src)) continue; // hosted elsewhere: cannot check here
        if (!existsSync(join(publicDir, src.replace(/^\//, '')))) problems.push(`${what} file not found: public${src}`);
    }
    if (normalise(clip.signedText || '') !== normalise(text)) {
        problems.push('signed text does not match the current instruction (the wording changed or the clip belongs to another step)');
    }
    if (problems.length) errors.push(`${key} (${label}): ${problems.join('; ')}`);
    else ok.push(`${key}  reviewed by ${clip.review.reviewedBy} on ${clip.review.reviewedOn}`);
}

console.log(`KSL clips: ${ok.length} ready, ${missing.length} not recorded yet, ${errors.length} problem(s), ${expected.size} needed.`);
if (ok.length) console.log(`\nReady:\n  ${ok.join('\n  ')}`);
if (missing.length) console.log(`\nNot recorded yet (learners see "KSL video unavailable"):\n  ${missing.join('\n  ')}`);
if (!LAB_HAS_QUIZ) console.log('\nNote: this lab has no quiz, so no quiz clip is needed yet.');
if (errors.length) {
    console.error(`\nProblems:\n  ${errors.join('\n  ')}`);
    process.exit(1);
}
