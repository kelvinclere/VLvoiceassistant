import type { ApparatusItem, HouseholdSample } from '../types/lab';
import { getHoleX } from '../../features/apparatus/utils/testTubeRack';

export const HOUSEHOLD_SAMPLES: HouseholdSample[] = [
    { label: 'Lemon Juice', type: 'acid' },
    { label: 'Vinegar', type: 'acid' },
    { label: 'Orange Juice', type: 'acid' },
    { label: 'Baking Soda Sol.', type: 'base' },
    { label: 'Soap Solution', type: 'base' },
    { label: 'Ash Solution', type: 'base' },
    { label: 'Water', type: 'neutral' }
];

export const NATURAL_INDICATOR_SAMPLES: HouseholdSample[] = [
    { label: 'Solution A', type: 'acid' },
    { label: 'Solution B', type: 'base' },
    { label: 'Solution C', type: 'neutral' }
];

export const ACTIVITY_2_SAMPLES: HouseholdSample[] = [
    { label: 'Solution A', type: 'acid' },
    { label: 'Solution B', type: 'base' },
    { label: 'Solution C', type: 'neutral' },
    { label: 'Vinegar', type: 'acid' },
    { label: 'Baking Soda', type: 'base' },
    { label: 'Distilled Water', type: 'neutral' }
];

export const STANDARD_REFERENCE_SAMPLES: HouseholdSample[] = [
    { label: 'Hydrochloric Acid', type: 'acid' },
    { label: 'Sodium Hydroxide', type: 'base' },
    { label: 'Distilled Water', type: 'neutral' }
];

export const INITIAL_APPARATUS_ACTIVITY_2: ApparatusItem[] = [
    // SHELF 0: TEST TUBE RACK with 6 TUBES
    {
        id: 'test-tube-rack-act2',
        type: 'test-tube-rack' as const,
        initialPos: { x: 0, y: 0 },
        fullness: 0,
        isStored: true,
        holeCount: 6,
        storage: { shelfIndex: 0, slotOrder: 2 },
        tooltip: "Test Tube Rack (6 slots)"
    },
    ...NATURAL_INDICATOR_SAMPLES.map((sample, index) => {
        const center = getHoleX(index, false, 6);
        const tubeWidth = 27;
        const rackWidth = 134.5;
        return {
            id: `test-tube-act2-${index + 1}`,
            type: 'test-tube' as const,
            initialPos: { x: ((center - tubeWidth / 2) / rackWidth) * 100, y: -2 },
            fullness: 60,
            chemicalType: sample.type,
            label: sample.label,
            hasIndicator: true,
            isStored: true,
            parentId: 'test-tube-rack-act2',
            tooltip: `${sample.label} (${sample.type}) + Indicator`
        };
    }),
    // Reagent bottles and dropper for the six solutions
    ...NATURAL_INDICATOR_SAMPLES.map((sample, index) => {
        const bottleId = `bottle-act2-${sample.label.toLowerCase().replace(/ /g, '-')}`;
        const dropperId = `dropper-act2-${sample.label.toLowerCase().replace(/ /g, '-')}`;
        return [
            {
                id: bottleId,
                type: 'reagent-bottle' as const,
                initialPos: { x: 0, y: 0 },
                fullness: 100,
                chemicalType: sample.type,
                label: sample.label,
                isStored: true,
                storage: { shelfIndex: 2, slotOrder: index + 1 },
                tooltip: sample.label
            },
            {
                id: dropperId,
                type: 'dropper' as const,
                initialPos: { x: 30, y: -12 },
                fullness: 60,
                chemicalType: sample.type,
                label: sample.label,
                isStored: false,
                parentId: bottleId,
                tooltip: sample.label
            }
        ];
    }).flat(),

    // SHELF 3: 2 LITMUS BOOKLETS
    {
        id: 'litmus-booklet-red',
        type: 'litmus-booklet' as const,
        litmusColor: 'original-red' as const,
        initialPos: { x: 0, y: 0 },
        fullness: 7,
        isStored: true,
        storage: { shelfIndex: 1, slotOrder: 4 },
        tooltip: "Red Litmus"
    },
    ...Array.from({ length: 7 }).map((_, i) => ({
        id: `litmus-paper-red-${i}`,
        type: 'litmus-paper' as const,
        label: 'Red Litmus',
        litmusColor: 'original-red' as const,
        originalLitmusColor: 'red' as const,
        initialPos: { x: 38.7, y: 25 },
        rotation: -45 + (i * 15),
        fullness: 0,
        isStored: false,
        parentId: 'litmus-booklet-red',
        tooltip: "Red Litmus"
    })),
    {
        id: 'litmus-booklet-blue',
        type: 'litmus-booklet' as const,
        litmusColor: 'original-blue' as const,
        initialPos: { x: 0, y: 0 },
        fullness: 7,
        isStored: true,
        storage: { shelfIndex: 0, slotOrder: 4 },
        tooltip: "Blue Litmus"
    },
    ...Array.from({ length: 7 }).map((_, i) => ({
        id: `litmus-paper-blue-${i}`,
        type: 'litmus-paper' as const,
        label: 'Blue Litmus',
        litmusColor: 'original-blue' as const,
        originalLitmusColor: 'blue' as const,
        initialPos: { x: 38.7, y: 25 },
        rotation: -45 + (i * 15),
        fullness: 0,
        isStored: false,
        parentId: 'litmus-booklet-blue',
        tooltip: "Blue Litmus"
    })),

    {
        id: 'trash-can-1',
        type: 'trash-can',
        initialPos: { x: 0.15, y: 33 },
        fullness: 0,
        isStored: false,
        tooltip: "Trash Can"
    }
];

export const INITIAL_APPARATUS_ACTIVITY_1: ApparatusItem[] = [
    // SHELF 0: EXTRACTION TOOLS
    {
        id: 'mortar-1',
        type: 'mortar' as const,
        initialPos: { x: 0, y: 0 },
        fullness: 0,
        grindLevel: 0,
        isStored: true,
        storage: { shelfIndex: 0, slotOrder: 1 },
        tooltip: "Mortar"
    },
    {
        id: 'pestle-1',
        type: 'pestle' as const,
        initialPos: { x: 0, y: 0 },
        fullness: 0,
        isStored: true,
        storage: { shelfIndex: 0, slotOrder: 2 },
        tooltip: "Pestle"
    },
    {
        id: 'beaker-collection',
        type: 'beaker' as const,
        label: 'Empty Beaker',
        initialPos: { x: 0, y: 0 },
        fullness: 0,
        isStored: true,
        storage: { shelfIndex: 0, slotOrder: 3 },
        tooltip: "Empty Beaker"
    },

    // SHELF 1: SUPPLIES
    {
        id: 'petri-dish-hibiscus',
        type: 'petri-dish' as const,
        initialPos: { x: 0, y: 0 },
        fullness: 100,
        petalLevel: 100,
        isStored: true,
        storage: { shelfIndex: 1, slotOrder: 1 },
        tooltip: "Petri Dish"
    },
    {
        id: 'funnel-1',
        type: 'funnel' as const,
        initialPos: { x: 0, y: 0 },
        fullness: 0,
        isStored: true,
        storage: { shelfIndex: 1, slotOrder: 4 },
        tooltip: "Funnel"
    },
    {
        id: 'filter-paper-1',
        type: 'filter-paper' as const,
        initialPos: { x: 0, y: 0 },
        fullness: 0,
        isStored: true,
        storage: { shelfIndex: 3, slotOrder: 3 },
        tooltip: "Filter Paper"
    },
    {
        id: 'filter-paper-2',
        type: 'filter-paper' as const,
        initialPos: { x: 0, y: 0 },
        fullness: 0,
        isStored: true,
        storage: { shelfIndex: 3, slotOrder: 4 },
        tooltip: "Filter Paper"
    },
    {
        id: 'filter-paper-3',
        type: 'filter-paper' as const,
        initialPos: { x: 0, y: 0 },
        fullness: 0,
        isStored: true,
        storage: { shelfIndex: 3, slotOrder: 5 },
        tooltip: "Filter Paper"
    },

    {
        id: 'beaker-water',
        type: 'beaker' as const,
        initialPos: { x: 0, y: 0 },
        fullness: 100,
        chemicalType: 'neutral' as const,
        label: 'Water',
        isStored: true,
        storage: { shelfIndex: 0, slotOrder: 4 },
        tooltip: "Wash Bottle"
    },


    // SHELF 3: ADDITIONAL TOOLS
    {
        id: 'test-tube-rack-act1',
        type: 'test-tube-rack' as const,
        initialPos: { x: 0, y: 0 },
        fullness: 0,
        isStored: true,
        holeCount: 3,
        storage: { shelfIndex: 3, slotOrder: 3 }, // Centered
        tooltip: "Test Tube Rack"
    },
    ...Array.from({ length: 3 }).map((_, index) => {
        const center = getHoleX(index, false, 3);
        const tubeWidth = 27; // 90 * 0.3
        const rackWidth = 134.5; // (252 / 8) * 3 + 40
        return {
            id: `test-tube-act1-${index + 1}`,
            type: 'test-tube' as const,
            initialPos: { x: ((center - tubeWidth / 2) / rackWidth) * 100, y: -2 },
            fullness: 0,
            isStored: true,
            parentId: 'test-tube-rack-act1',
        };
    }),
    {
        id: 'dropper-general',
        type: 'dropper' as const,
        initialPos: { x: 0, y: 0 },
        fullness: 0,
        isStored: true,
        storage: { shelfIndex: 0, slotOrder: 5 }, // Far right
        tooltip: "Clean Dropper"
    },
    {
        id: 'beaker-extra-act1-1',
        type: 'beaker' as const,
        label: 'Empty Beaker',
        initialPos: { x: 0, y: 0 },
        fullness: 0,
        isStored: true,
        storage: { shelfIndex: 2, slotOrder: 1 },
        tooltip: "Empty Beaker"
    },
    {
        id: 'beaker-extra-act1-2',
        type: 'beaker' as const,
        label: 'Empty Beaker',
        initialPos: { x: 0, y: 0 },
        fullness: 0,
        isStored: true,
        storage: { shelfIndex: 2, slotOrder: 5 },
        tooltip: "Empty Beaker"
    },
    {
        id: 'beaker-extra-act1-3',
        type: 'beaker' as const,
        label: 'Empty Beaker',
        initialPos: { x: 0, y: 0 },
        fullness: 0,
        isStored: true,
        storage: { shelfIndex: 3, slotOrder: 1 },
        tooltip: "Empty Beaker"
    },

    // SHELF 2 & 3: REAGENT BOTTLES for Activity 1
    ...NATURAL_INDICATOR_SAMPLES.map((sample, index) => {
        const bottleId = `bottle-act1-${sample.label.toLowerCase().replace(/ /g, '-')}`;
        const dropperId = `dropper-act1-${sample.label.toLowerCase().replace(/ /g, '-')}`;

        const shelfIdx = index < 5 ? 2 : 3;
        const slotOrder = index < 5 ? (index + 1) : (index - 4);

        return [
            {
                id: bottleId,
                type: 'reagent-bottle' as const,
                initialPos: { x: 0, y: 0 },
                fullness: 100,
                chemicalType: sample.type,
                label: sample.label,
                isStored: true,
                storage: { shelfIndex: shelfIdx, slotOrder: slotOrder },
                tooltip: sample.label
            },
            {
                id: dropperId,
                type: 'dropper' as const,
                initialPos: { x: 30, y: -12 },
                fullness: 60,
                chemicalType: sample.type,
                label: sample.label,
                isStored: false,
                parentId: bottleId,
                tooltip: sample.label
            }
        ];
    }).flat(),

    {
        id: 'trash-can-1',
        type: 'trash-can',
        initialPos: { x: 0.15, y: 33 },
        fullness: 0,
        isStored: false,
        tooltip: "Trash Can"
    }
];

export const INITIAL_APPARATUS_ACTIVITY_PREPARATION: ApparatusItem[] = INITIAL_APPARATUS_ACTIVITY_1.filter(item =>
    !item.id.startsWith('test-tube-act1-') &&
    item.id !== 'test-tube-rack-act1' &&
    item.id !== 'dropper-general' &&
    !item.id.startsWith('bottle-act1-') &&
    !item.id.startsWith('dropper-act1-')
);

export const DECANTED_EXTRACT_BEAKER: ApparatusItem = {
    id: 'beaker-collection',
    type: 'beaker' as const,
    label: 'Hibiscus Extract',
    initialPos: { x: 0, y: 0 },
    fullness: 85,
    chemicalType: 'indicator' as const,
    hasIndicator: true,
    isStored: true,
    storage: { shelfIndex: 0, slotOrder: 1 },
    tooltip: "Decanted Hibiscus Extract"
};

export const INITIAL_APPARATUS_ACTIVITY_NATURAL: ApparatusItem[] = [
    // SHELF 0: EXTRACT BEAKER & CLEAN DROPPERS (All droppers on shelf 0)
    {
        ...DECANTED_EXTRACT_BEAKER,
        storage: { shelfIndex: 0, slotOrder: 1 },
    },
    {
        id: 'dropper-general',
        type: 'dropper' as const,
        initialPos: { x: 0, y: 0 },
        fullness: 0,
        isStored: true,
        storage: { shelfIndex: 0, slotOrder: 3 },
        tooltip: "Clean Dropper"
    },
    {
        id: 'dropper-general-2',
        type: 'dropper' as const,
        initialPos: { x: 0, y: 0 },
        fullness: 0,
        isStored: true,
        storage: { shelfIndex: 0, slotOrder: 4 },
        tooltip: "Clean Dropper"
    },
    {
        id: 'dropper-general-3',
        type: 'dropper' as const,
        initialPos: { x: 0, y: 0 },
        fullness: 0,
        isStored: true,
        storage: { shelfIndex: 0, slotOrder: 5 },
        tooltip: "Clean Dropper"
    },

    // SHELF 1: 6-SLOT TEST TUBE RACK WITH 6 TEST TUBES (No droppers on shelf 1)
    {
        id: 'test-tube-rack-act1',
        type: 'test-tube-rack' as const,
        initialPos: { x: 0, y: 0 },
        fullness: 0,
        isStored: true,
        holeCount: 6,
        storage: { shelfIndex: 1, slotOrder: 3 },
        tooltip: "Test Tube Rack"
    },
    ...Array.from({ length: 6 }).map((_, index) => {
        const center = getHoleX(index, false, 6);
        const tubeWidth = 27; // 90 * 0.3
        const rackWidth = 229; // (252 / 8) * 6 + 40
        return {
            id: `test-tube-act1-${index + 1}`,
            type: 'test-tube' as const,
            initialPos: { x: ((center - tubeWidth / 2) / rackWidth) * 100, y: -2 },
            fullness: 0,
            isStored: true,
            parentId: 'test-tube-rack-act1',
        };
    }),

    // SHELF 2 & 3: 6 REAGENT BOTTLES WITH DROPPERS
    // Shelf 2: Solution A (slot 1), Solution B (slot 2), Solution C (slot 3), Vinegar (slot 4)
    // Shelf 3: Baking Soda (slot 2), Distilled Water (slot 4)
    ...ACTIVITY_2_SAMPLES.map((sample, index) => {
        const bottleId = `bottle-act1-${sample.label.toLowerCase().replace(/ /g, '-')}`;
        const dropperId = `dropper-act1-${sample.label.toLowerCase().replace(/ /g, '-')}`;

        const shelfIdx = index < 4 ? 2 : 3;
        const slotOrder = index < 4 ? (index + 1) : index === 4 ? 2 : 4;

        return [
            {
                id: bottleId,
                type: 'reagent-bottle' as const,
                initialPos: { x: 0, y: 0 },
                fullness: 100,
                chemicalType: sample.type,
                label: sample.label,
                isStored: true,
                storage: { shelfIndex: shelfIdx, slotOrder: slotOrder },
                tooltip: sample.label
            },
            {
                id: dropperId,
                type: 'dropper' as const,
                initialPos: { x: 30, y: -12 },
                fullness: 60,
                chemicalType: sample.type,
                label: sample.label,
                isStored: false,
                parentId: bottleId,
                tooltip: sample.label
            }
        ];
    }).flat(),

    // FLOOR: TRASH CAN
    {
        id: 'trash-can-1',
        type: 'trash-can',
        initialPos: { x: 1.35, y: 23.2 },
        fullness: 0,
        isStored: false,
        tooltip: "Trash Can"
    }
];

export const INITIAL_APPARATUS_ACTIVITY_3: ApparatusItem[] = [
    // SHELF 0: EXTRACT & CLEAN DROPPER
    {
        ...DECANTED_EXTRACT_BEAKER,
        storage: { shelfIndex: 0, slotOrder: 2 },
    },
    {
        id: 'dropper-general',
        type: 'dropper' as const,
        initialPos: { x: 0, y: 0 },
        fullness: 0,
        isStored: true,
        storage: { shelfIndex: 0, slotOrder: 4 },
        tooltip: "Clean Dropper"
    },

    // SHELF 1: STANDARD REFERENCE RACK (3 empty test tubes to be tested)
    {
        id: 'test-tube-rack-reference',
        type: 'test-tube-rack' as const,
        initialPos: { x: 0, y: 0 },
        fullness: 0,
        isStored: true,
        holeCount: 3,
        storage: { shelfIndex: 1, slotOrder: 4 },
        tooltip: "Standard Reference Rack (3 slots)"
    },
    ...Array.from({ length: 3 }).map((_, index) => {
        const center = getHoleX(index, false, 3);
        const tubeWidth = 27;
        const rackWidth = 134.5;
        return {
            id: `test-tube-ref-${index + 1}`,
            type: 'test-tube' as const,
            initialPos: { x: ((center - tubeWidth / 2) / rackWidth) * 100, y: -2 },
            fullness: 0,
            isStored: true,
            parentId: 'test-tube-rack-reference',
            tooltip: "Clean Test Tube"
        };
    }),

    // SHELF 2: 3 REAGENT BOTTLES (HCl, NaOH, Distilled Water)
    ...STANDARD_REFERENCE_SAMPLES.map((sample, index) => {
        const key = sample.label === 'Hydrochloric Acid' ? 'hcl' : sample.label === 'Sodium Hydroxide' ? 'naoh' : 'water';
        const bottleId = `bottle-${key}`;
        const dropperId = `dropper-${key}`;
        return [
            {
                id: bottleId,
                type: 'reagent-bottle' as const,
                initialPos: { x: 0, y: 0 },
                fullness: 100,
                chemicalType: sample.type,
                label: sample.label,
                isStored: true,
                storage: { shelfIndex: 2, slotOrder: index + 2 },
                tooltip: sample.label
            },
            {
                id: dropperId,
                type: 'dropper' as const,
                initialPos: { x: 30, y: -12 },
                fullness: 60,
                chemicalType: sample.type,
                label: sample.label,
                isStored: false,
                parentId: bottleId,
                tooltip: sample.label
            }
        ];
    }).flat(),

    // FLOOR: TRASH CAN
    {
        id: 'trash-can-1',
        type: 'trash-can',
        initialPos: { x: 0.15, y: 33 },
        fullness: 0,
        isStored: false,
        tooltip: "Trash Can"
    }
];

export const INITIAL_APPARATUS_ACTIVITY_4: ApparatusItem[] = [
    // SHELF 0: 2 LITMUS BOOKLETS
    {
        id: 'litmus-booklet-red',
        type: 'litmus-booklet' as const,
        litmusColor: 'original-red' as const,
        initialPos: { x: 0, y: 0 },
        fullness: 12,
        isStored: true,
        storage: { shelfIndex: 0, slotOrder: 2 },
        tooltip: "Red Litmus Booklet"
    },
    ...Array.from({ length: 12 }).map((_, i) => ({
        id: `litmus-paper-red-${i}`,
        type: 'litmus-paper' as const,
        label: 'Red Litmus',
        litmusColor: 'original-red' as const,
        originalLitmusColor: 'red' as const,
        initialPos: { x: 38.7, y: 25 },
        rotation: -45 + (i * 8),
        fullness: 0,
        isStored: false,
        parentId: 'litmus-booklet-red',
        tooltip: "Red Litmus"
    })),
    {
        id: 'litmus-booklet-blue',
        type: 'litmus-booklet' as const,
        litmusColor: 'original-blue' as const,
        initialPos: { x: 0, y: 0 },
        fullness: 12,
        isStored: true,
        storage: { shelfIndex: 0, slotOrder: 4 },
        tooltip: "Blue Litmus Booklet"
    },
    ...Array.from({ length: 12 }).map((_, i) => ({
        id: `litmus-paper-blue-${i}`,
        type: 'litmus-paper' as const,
        label: 'Blue Litmus',
        litmusColor: 'original-blue' as const,
        originalLitmusColor: 'blue' as const,
        initialPos: { x: 38.7, y: 25 },
        rotation: -45 + (i * 8),
        fullness: 0,
        isStored: false,
        parentId: 'litmus-booklet-blue',
        tooltip: "Blue Litmus"
    })),

    // SHELF 1: 6-SLOT TEST TUBE RACK WITH 6 EMPTY TEST TUBES
    {
        id: 'test-tube-rack-act4',
        type: 'test-tube-rack' as const,
        initialPos: { x: 0, y: 0 },
        fullness: 0,
        isStored: true,
        holeCount: 6,
        storage: { shelfIndex: 1, slotOrder: 3 },
        tooltip: "Test Tube Rack (6 slots)"
    },
    ...Array.from({ length: 6 }).map((_, index) => {
        const center = getHoleX(index, false, 6);
        const tubeWidth = 27; // 90 * 0.3
        const rackWidth = 229; // (252 / 8) * 6 + 40
        return {
            id: `test-tube-act4-${index + 1}`,
            type: 'test-tube' as const,
            initialPos: { x: ((center - tubeWidth / 2) / rackWidth) * 100, y: -2 },
            fullness: 0,
            isStored: true,
            parentId: 'test-tube-rack-act4',
            tooltip: "Clean Test Tube"
        };
    }),

    // SHELF 2 & 3: 6 REAGENT BOTTLES WITH DROPPERS FOR THE 6 SAMPLES
    ...ACTIVITY_2_SAMPLES.map((sample, index) => {
        const bottleId = `bottle-act4-${sample.label.toLowerCase().replace(/ /g, '-')}`;
        const dropperId = `dropper-act4-${sample.label.toLowerCase().replace(/ /g, '-')}`;

        const shelfIdx = index < 4 ? 2 : 3;
        const slotOrder = index < 4 ? (index + 1) : index === 4 ? 2 : 4;

        return [
            {
                id: bottleId,
                type: 'reagent-bottle' as const,
                initialPos: { x: 0, y: 0 },
                fullness: 100,
                chemicalType: sample.type,
                label: sample.label,
                isStored: true,
                storage: { shelfIndex: shelfIdx, slotOrder: slotOrder },
                tooltip: sample.label
            },
            {
                id: dropperId,
                type: 'dropper' as const,
                initialPos: { x: 30, y: -12 },
                fullness: 60,
                chemicalType: sample.type,
                label: sample.label,
                isStored: false,
                parentId: bottleId,
                tooltip: sample.label
            }
        ];
    }).flat(),

    // FLOOR: TRASH CAN
    {
        id: 'trash-can-1',
        type: 'trash-can',
        initialPos: { x: 1.35, y: 23.2 },
        fullness: 0,
        isStored: false,
        tooltip: "Trash Can"
    }
];


