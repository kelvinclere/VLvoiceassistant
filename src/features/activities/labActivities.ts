import type { LabActivity } from '../types/activities';

export type LabActivityId = 'Activity 1' | 'Activity 2' | 'Activity 3' | 'Activity 4';

/**
 * The lab's procedure for each activity. Step `id`s are stable identifiers used by
 * other features (for example the KSL interpreter clips), so do not renumber them
 * when rewording a step.
 */
export const LAB_ACTIVITIES: Record<LabActivityId, LabActivity> = {
    'Activity 1': {
        id: 'activity-1',
        label: '1. PREPARATION OF INDICATOR USING PLANT EXTRACT',
        steps: [
            { id: 1, txt: 'Drag the Mortar into the Workbench.', hint: 'Click on door handles or slide sideways to open the shelf. Find the mortar on the apparatus shelf and move it to the workbench closer to you.' },
            { id: 2, txt: 'Drag the petridish containing Hibiscus Flower petals into the mortar.', hint: 'Find the petri dish containing petals and drag to the workbench, Hover over the Mortar to pour. Drag the empty petri dish back to the shelf and proceed' },
            { id: 3, txt: 'Drag the pestle and use it to grind the petals and extract the pigment then remove the pestle from the mortar', hint: 'Move the pestle sideways while it is attached to the mortar to grind until the mortar glows green.' },
            { id: 4, txt: 'Drag and add distilled water from bottle into the mortar then continue grinding with pestle.', hint: 'Position the wash bottle besides the mortar and press its back to pour .' },
            { id: 5, txt: 'Drag the empty beaker into the working bench.', hint: 'Find the empty beaker on the shelf and drag it to the workbench.' },
            { id: 6, txt: 'Carefully decant the mortar contents into the empty beaker to obtain the extract.', hint: 'Drag the empty beaker into the workbench, Position the mortar High and directly above the beaker and tilt.' },
            { id: 7, txt: 'Drag the beaker containing hibiscus plant extract back to the shelf.', hint: 'The stored extract shall be used in activity 2.' },
        ],
    },
    'Activity 2': {
        id: 'activity-2',
        label: '2. IDENTIFYING ACIDS AND BASES USING PLANT EXTRACT',
        steps: [
            { id: 1, txt: 'Drag the beaker containing the decanted hibiscus extract into the Workbench.', hint: 'Use the pink Hibiscus Extract prepared from Activity 1.' },
            { id: 2, txt: 'Drag the 6-slot test tube rack containing clean, empty test tubes into the workbench.', hint: 'Find the 6-slot test tube rack on the shelf and drag it onto the workbench.' },
            { id: 3, txt: 'Add the 6 sample solutions (Solution A, B, C, Vinegar, Baking Soda, and Distilled Water) into the test tubes using droppers from their respective bottles.', hint: 'Use the dropper in each reagent bottle to transfer sample solution into its corresponding test tube in the rack.' },
            { id: 4, txt: 'Drag and use a clean dropper to add drops of hibiscus extract to each test tube.', hint: 'Use a clean dropper from the top shelf to pick hibiscus extract from the beaker, drag to each test tube, and press to add drops.' },
            { id: 5, txt: 'Observe and record the colour changes in the Hibiscus Flower Indicator column of the data table.', hint: 'Open the Data Table and record the observed colour change for each of the 6 solutions.' },
            { id: 6, txt: 'Drag the test tube rack containing the tested solutions back to the shelf.', hint: 'Return the rack with tested solutions to the shelf.' },
        ],
    },
    'Activity 3': {
        id: 'activity-3',
        label: '3. CLASSIFICATION OF SOLUTIONS USING STANDARD REFERENCES',
        steps: [
            { id: 1, txt: 'Drag the standard reference test tube rack (3 clean test tubes) onto the workbench.', hint: 'Find the 3-slot reference rack on Shelf 1 and drag it to the workbench.' },
            { id: 2, txt: 'Add Hydrochloric Acid, Sodium Hydroxide, and Distilled Water to the test tubes using their respective droppers.', hint: 'Use the droppers from the reagent bottles on Shelf 2 to transfer each solution into a test tube.' },
            { id: 3, txt: 'Use a clean dropper to add drops of hibiscus extract indicator into each reference test tube.', hint: 'Pick extract from the beaker on Shelf 0 using a clean dropper and add drops to each reference tube to observe standard color changes.' },
            { id: 4, txt: 'Drag the test tube rack containing the tested solutions from Activity 2 onto the workbench next to the reference rack.', hint: 'Find the 6-slot tested solutions rack on Shelf 1 and place it alongside the standard reference rack.' },
            { id: 5, txt: 'Compare the colors of the sample solutions with the reference standards, then record your observations and classifications in the Observation Table.', hint: 'Compare: Red = Acid (like HCl), Green = Base (like NaOH), Pink/No change = Neutral (like Distilled Water). Open the Observation Table to record results.' },
            { id: 6, txt: 'Click the verify button for each solution to confirm your classifications.', hint: 'Click the check button on each row in the Observation Table to verify your answers.' },
        ],
    },
    'Activity 4': {
        id: 'activity-4',
        label: '4. IDENTIFYING ACIDS AND BASES USING LITMUS PAPER',
        steps: [
            { id: 1, txt: 'Drag the 6-slot test tube rack with clean test tubes onto the workbench.', hint: 'Find the test tube rack on Shelf 1 and drag it onto the workbench.' },
            { id: 2, txt: 'Add the 6 sample solutions (Solution A, B, C, Vinegar, Baking Soda, and Distilled Water) into the test tubes using droppers from their respective bottles.', hint: 'Use the dropper in each reagent bottle to transfer sample solution into its test tube in the rack.' },
            { id: 3, txt: 'Tear and dip Red Litmus paper into the sample solutions to observe colour changes.', hint: 'Tear red litmus strips from the booklet on Shelf 0 and dip them into the test tubes.' },
            { id: 4, txt: 'Tear and dip Blue Litmus paper into the sample solutions to observe colour changes.', hint: 'Tear blue litmus strips from the booklet on Shelf 0 and dip them into the test tubes.' },
            { id: 5, txt: 'Record your observations (Red Litmus and Blue Litmus colour changes) in the Observation Table.', hint: 'Open the Observation Table to record the color changes observed.' },
            { id: 6, txt: 'Classify each substance as Acid, Base, or Neutral and click the verify button to confirm your results.', hint: 'Select Acid, Base, or Neutral for each solution and click the check mark.' },
        ],
    },
};
