import React, { useState, useCallback, useRef, useEffect } from 'react';
import {
    DndContext,
    PointerSensor,
    useSensor,
    useSensors,
    MeasuringStrategy,
    DragOverlay,
    type DragEndEvent,
    type DragStartEvent,
    type DragMoveEvent,
} from '@dnd-kit/core';
import { AlertTriangle, ChevronDown } from 'lucide-react';
import { RecursiveApparatus } from '../../features/lab-simulation/components/DraggableApparatus';
import ProcedurePanel from '../../features/activities/components/ProcedurePanel';
import ChemistryCanvas from '../../features/lab-simulation/components/ChemistryCanvas';
import Cabinet from '../../features/lab-simulation/components/Cabinet';
import WorkbenchControls from '../../features/lab-simulation/components/WorkbenchControls';
import TileWall from '../../features/apparatus/components/TileWall';
import { getHoleX } from '../../features/apparatus/utils/testTubeRack';
import { DECANTED_EXTRACT_BEAKER, INITIAL_APPARATUS_ACTIVITY_3, INITIAL_APPARATUS_ACTIVITY_4, INITIAL_APPARATUS_ACTIVITY_NATURAL, INITIAL_APPARATUS_ACTIVITY_PREPARATION, ACTIVITY_2_SAMPLES } from '../../shared/constants/lab';
import type { ApparatusItem, Position, HouseholdSample } from '../../shared/types/lab';
import type { LabActivity } from '../../features/types/activities.js';
import { useLabSimulation } from '../../features/lab-simulation/hooks/useLabSimulation';
import VoiceAssistant from '../../features/voice-assistant/components/VoiceAssistant';

type ActivityId = 'Activity 1' | 'Activity 2' | 'Activity 3' | 'Activity 4';
type PanelState = 'open' | 'collapsed' | 'hidden';
type ObservationRow = {
    redLitmus: string;
    blueLitmus: string;
    classification: string;
    hibiscusIndicator: string;
};
type TableData = Record<string, Record<string, ObservationRow>>;

const isCollectionStyleBeaker = (item: ApparatusItem) =>
    item.type === 'beaker' &&
    item.id !== 'beaker-water' &&
    (item.id === 'beaker-collection' || item.label === 'Empty Beaker' || item.label === 'Hibiscus Extract');

const isPreparedExtract = (item: ApparatusItem) =>
    isCollectionStyleBeaker(item) &&
    item.label === 'Hibiscus Extract' &&
    item.fullness > 0;

const canReceivePreparedExtract = (item: ApparatusItem) =>
    isCollectionStyleBeaker(item) &&
    !item.isStored &&
    (item.fullness || 0) <= 0 &&
    item.label !== 'Hibiscus Extract';

const isCleanDropper = (item: ApparatusItem) =>
    item.type === 'dropper' && item.id.startsWith('dropper-general');

const REAGENT_BOTTLE_SIZE_REM = { width: 6.25, height: 9.375 };
const REAGENT_DROPPER_BOTTLE_SNAP_POS: Position = { x: 30, y: -12 };

const canDisposeInTrash = (item: ApparatusItem) =>
    (item.type === 'filter-paper' && (item.fullness || 0) > 0) ||
    (item.type === 'litmus-paper' && !!item.isDipped);

const canPourResidueIntoTrash = (item: ApparatusItem) =>
    item.type === 'mortar' &&
    ((item.fullness || 0) > 0 || (item.petalLevel || 0) > 0 || (item.grindLevel || 0) > 0);

const canUseTrash = (item: ApparatusItem) =>
    canDisposeInTrash(item) || canPourResidueIntoTrash(item);

const getProbeContactTolerance = (item: ApparatusItem, target: ApparatusItem) => {
    if (item.type === 'litmus-paper') return 2.2;
    if (item.type !== 'dropper') return 0;
    if (target.type === 'test-tube') return 3.5;
    if (target.type === 'beaker') return 3.5;
    if (target.type === 'mortar') return 3.0;
    return 3.0;
};

const getApproxApparatusSize = (item: ApparatusItem) => {
    if (item.id === 'beaker-water') return { width: 6.9, height: 11.2 };
    if (item.id.includes('beaker-collection') || item.label === 'Empty Beaker' || item.label === 'Hibiscus Extract') return { width: 7.5, height: 7 };

    switch (item.type) {
        case 'mortar': return { width: 8.75, height: 8.75 };
        case 'beaker': return { width: 7.5, height: 7 };
        case 'petri-dish': return { width: 6.25, height: 2.5 };
        case 'funnel': return { width: 12.5, height: 12.5 };
        case 'dropper': return { width: 1.2, height: 3.5 };
        case 'pestle': return { width: 2.5, height: 6.875 };
        case 'reagent-bottle': return REAGENT_BOTTLE_SIZE_REM;
        case 'trash-can': return { width: 7, height: 8 };
        case 'test-tube-rack': return { width: ((item.holeCount || 8) * 2.0) + 2.5, height: 7.9 };
        case 'test-tube': return { width: 34.5 / 16, height: 7.2 };
        case 'litmus-paper': return { width: 0.5, height: 3.6 };
        case 'filter-paper': return { width: 4.5, height: 4.5 };
        case 'glass-rod': return { width: 0.6, height: 8 };
        default: return { width: 5, height: 5 };
    }
};

const clampToWorkbench = (
    item: ApparatusItem,
    pos: Position,
    containerSize: { width: number; height: number },
    remInPx: number
): Position => {
    const size = getApproxApparatusSize(item);
    const workbenchWidth = containerSize.width / remInPx;
    const workbenchHeight = containerSize.height / remInPx;

    return {
        x: Math.max(0, Math.min(Math.max(0, workbenchWidth - size.width), pos.x)),
        y: Math.max(0, Math.min(Math.max(0, workbenchHeight - size.height), pos.y))
    };
};

const isDirectlyAboveReceiver = (
    sourcePos: Position,
    sourceWidth: number,
    targetPos: Position,
    targetWidth: number,
    verticalMin: number,
    verticalMax: number
) => {
    const sourceCenterX = sourcePos.x + (sourceWidth / 2);
    const targetCenterX = targetPos.x + (targetWidth / 2);
    const verticalDist = sourcePos.y - targetPos.y;
    const horizontalTolerance = Math.max(1.1, targetWidth * 0.16);

    return Math.abs(sourceCenterX - targetCenterX) <= horizontalTolerance &&
        verticalDist < verticalMax &&
        verticalDist > verticalMin;
};

const WASH_BOTTLE_TIP_OFFSET = { x: 0.5, y: 3.31 };
const WASH_BOTTLE_VISUAL_SIZE = { width: 6.9, height: 11.2 };
const WASH_BOTTLE_SQUIRT_ANGLE = 34;

const getWashBottleTipPos = (bottlePos: Position, rotation = 0) => {
    const origin = {
        x: WASH_BOTTLE_VISUAL_SIZE.width / 2,
        y: WASH_BOTTLE_VISUAL_SIZE.height / 2
    };
    const angle = rotation * (Math.PI / 180);
    const dx = WASH_BOTTLE_TIP_OFFSET.x - origin.x;
    const dy = WASH_BOTTLE_TIP_OFFSET.y - origin.y;

    return {
        x: bottlePos.x + origin.x + (dx * Math.cos(angle) - dy * Math.sin(angle)),
        y: bottlePos.y + origin.y + (dx * Math.sin(angle) + dy * Math.cos(angle))
    };
};

const getStreamDistanceToPoint = (source: Position, target: Position) =>
    Math.max(14, Math.min(150, Math.hypot(target.x - source.x, target.y - source.y) * 15.2));

const isTargetInWashBottleSprayCone = (
    tipPos: Position,
    targetOpening: Position,
    bottleRotation = 0,
    maxDistance: number,
    openingWidth = 0
) => {
    const dx = targetOpening.x - tipPos.x;
    const dy = targetOpening.y - tipPos.y;
    const distance = Math.hypot(dx, dy);
    if (distance <= 0 || distance > maxDistance) return false;

    const nozzleAngle = (125 + bottleRotation) * (Math.PI / 180);
    const nozzleVector = {
        x: Math.cos(nozzleAngle),
        y: Math.sin(nozzleAngle)
    };
    const targetVector = {
        x: dx / distance,
        y: dy / distance
    };
    const alignment = nozzleVector.x * targetVector.x + nozzleVector.y * targetVector.y;
    const perpendicularMiss = Math.abs(nozzleVector.x * dy - nozzleVector.y * dx);
    const isUnderRaisedTip = dy > -0.45 && Math.abs(dx) <= Math.max(2.3, maxDistance * 0.42);
    const openingTolerance = openingWidth > 0 ? openingWidth / 2 + 0.8 : 0;

    return isUnderRaisedTip || (alignment > 0.42 && perpendicularMiss <= Math.max(1.65, openingTolerance, maxDistance * 0.3));
};

type MortarCollectionPourMatch = {
    rotation: number;
    point: Position;
    targetPoint: Position;
    perpendicularMiss: number;
};

const getMortarCollectionPourMatch = (
    mortarPos: Position,
    beakerPos: Position
): MortarCollectionPourMatch | null => {
    const mortarSize = 8.75;
    const mortarOrigin = { x: mortarSize / 2, y: mortarSize / 2 };
    const collectionBeakerWidth = 7.5;
    const beakerOpeningCenterX = beakerPos.x + (collectionBeakerWidth / 2);
    const beakerOpeningY = beakerPos.y + 0.8;
    const leftPourPoint = { x: mortarPos.x + 0.3125, y: mortarPos.y + 2.1875 };
    const rightPourPoint = { x: mortarPos.x + 8.4375, y: mortarPos.y + 2.1875 };
    const openingHalfWidth = 2.35;

    const candidates = [
        { rotation: 60, point: rightPourPoint },
        { rotation: -60, point: leftPourPoint }
    ].map(candidate => {
        const origin = {
            x: mortarPos.x + mortarOrigin.x,
            y: mortarPos.y + mortarOrigin.y
        };
        const angle = candidate.rotation * (Math.PI / 180);
        const dx = candidate.point.x - origin.x;
        const dy = candidate.point.y - origin.y;
        const rotatedPoint = {
            x: origin.x + (dx * Math.cos(angle) - dy * Math.sin(angle)),
            y: origin.y + (dx * Math.sin(angle) + dy * Math.cos(angle))
        };
        const verticalDrop = beakerOpeningY - rotatedPoint.y;
        const perpendicularMiss = Math.abs(rotatedPoint.x - beakerOpeningCenterX);

        return {
            ...candidate,
            point: rotatedPoint,
            targetPoint: { x: beakerOpeningCenterX, y: beakerOpeningY },
            perpendicularMiss,
            verticalDrop
        };
    });

    const validCandidates = candidates.filter(candidate =>
        candidate.verticalDrop > 0.35 &&
        candidate.verticalDrop < 15 &&
        candidate.perpendicularMiss <= openingHalfWidth
    );

    validCandidates.sort((a, b) => a.perpendicularMiss - b.perpendicularMiss);

    return validCandidates[0] || null;
};

const getEventClientPoint = (event: Event | null | undefined): Position | null => {
    if (!event) return null;
    if ('touches' in event) {
        const touches = (event as TouchEvent).touches;
        if (touches.length > 0) return { x: touches[0].clientX, y: touches[0].clientY };
    }
    if ('changedTouches' in event) {
        const changedTouches = (event as TouchEvent).changedTouches;
        if (changedTouches.length > 0) return { x: changedTouches[0].clientX, y: changedTouches[0].clientY };
    }
    if ('clientX' in event && 'clientY' in event) {
        const pointerEvent = event as MouseEvent | PointerEvent;
        return { x: pointerEvent.clientX, y: pointerEvent.clientY };
    }
    return null;
};

const transferTestTubeRack = (
    source: ApparatusItem[],
    destination: ApparatusItem[],
    sourceRackId: string,
    destinationRackId: string
) => {
    const sourceRack = source.find(item => item.id === sourceRackId && item.type === 'test-tube-rack');
    if (!sourceRack) return destination;

    const sourceTubes = source.filter(item => item.parentId === sourceRackId && item.type === 'test-tube');
    const hasDestRack = destination.some(item => item.id === destinationRackId && item.type === 'test-tube-rack');

    let transferredDestination: ApparatusItem[];

    if (!hasDestRack) {
        const transferredRack: ApparatusItem = {
            ...sourceRack,
            id: destinationRackId,
            isStored: true,
            storage: { shelfIndex: 1, slotOrder: 2 },
            initialPos: { x: 0, y: 0 }
        };
        const transferredTubes: ApparatusItem[] = sourceTubes.map(tube => ({
            ...tube,
            isStored: true,
            parentId: destinationRackId
        }));
        transferredDestination = [...destination, transferredRack, ...transferredTubes];
    } else {
        const destinationTubes = destination.filter(item => item.parentId === destinationRackId && item.type === 'test-tube');
        transferredDestination = destination.map(item => {
            if (item.id === destinationRackId && item.type === 'test-tube-rack') {
                return {
                    ...item,
                    isStored: true,
                    storage: item.storage || sourceRack.storage || { shelfIndex: 1, slotOrder: 2 },
                    initialPos: { x: 0, y: 0 }
                };
            }

            const tubeIndex = destinationTubes.findIndex(tube => tube.id === item.id);
            const sourceTube = tubeIndex >= 0 ? sourceTubes[tubeIndex] : undefined;
            if (!sourceTube || item.type !== 'test-tube') return item;

            return {
                ...item,
                fullness: sourceTube.fullness,
                chemicalType: sourceTube.chemicalType,
                label: sourceTube.label,
                hasIndicator: sourceTube.hasIndicator,
                isDirty: sourceTube.isDirty,
                isStored: true,
                parentId: destinationRackId,
                initialPos: item.initialPos
            };
        });
    }

    const sourceExtract = source.find(item =>
        item.id === 'beaker-collection' &&
        item.type === 'beaker' &&
        item.label === 'Hibiscus Extract'
    );
    if (sourceExtract && !transferredDestination.some(item => item.id === sourceExtract.id)) {
        transferredDestination.push({
            ...sourceExtract,
            isStored: true,
            storage: { shelfIndex: 0, slotOrder: 2 },
            initialPos: { x: 0, y: 0 }
        });
    }

    return transferredDestination;
};

const LAB_ACTIVITIES: Record<ActivityId, LabActivity> = {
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

const Layout: React.FC = () => {
    const [activeActivity, setActiveActivity] = useState<ActivityId>('Activity 1');
    const [activityMenuOpen, setActivityMenuOpen] = useState(false);
    const [resetConfirmOpen, setResetConfirmOpen] = useState(false);
    /** Procedure step (1-based) the voice assistant is reading aloud, or null. */
    const [voiceReadingStep, setVoiceReadingStep] = useState<number | null>(null);
    const [procedurePanelStates, setProcedurePanelStates] = useState<Record<ActivityId, PanelState>>({
        'Activity 1': 'open',
        'Activity 2': 'open',
        'Activity 3': 'open',
        'Activity 4': 'open'
    });
    const [dragOverlayOffset, setDragOverlayOffset] = useState<Position>({ x: 0, y: 0 });

    // Persistence: Store independent states for each activity
    // Deep clone initial constants to prevent reference sharing
    const [activityStates, setActivityStates] = useState<Record<string, ApparatusItem[]>>(() => ({
        'Activity 1': JSON.parse(JSON.stringify(INITIAL_APPARATUS_ACTIVITY_PREPARATION)),
        'Activity 2': JSON.parse(JSON.stringify(INITIAL_APPARATUS_ACTIVITY_NATURAL)),
        'Activity 3': JSON.parse(JSON.stringify(INITIAL_APPARATUS_ACTIVITY_3)),
        'Activity 4': JSON.parse(JSON.stringify(INITIAL_APPARATUS_ACTIVITY_4))
    }));

    const [activityHistory, setActivityHistory] = useState<Record<string, ApparatusItem[][]>>({
        'Activity 1': [],
        'Activity 2': [],
        'Activity 3': [],
        'Activity 4': []
    });

    const [activityFuture, setActivityFuture] = useState<Record<string, ApparatusItem[][]>>({
        'Activity 1': [],
        'Activity 2': [],
        'Activity 3': [],
        'Activity 4': []
    });

    const apparatusList = activityStates[activeActivity];
    const history = activityHistory[activeActivity];
    const future = activityFuture[activeActivity];
    const procedurePanelState = procedurePanelStates[activeActivity];

    const setActiveProcedurePanelState = useCallback((state: PanelState) => {
        setProcedurePanelStates(prev => ({ ...prev, [activeActivity]: state }));
    }, [activeActivity]);

    // Refactored to be activity-aware. If an activity is specified, it updates that specific state.
    // Otherwise, it defaults to the currently active activity.
    const setApparatusList = useCallback((
        update: ApparatusItem[] | ((prev: ApparatusItem[]) => ApparatusItem[]),
        targetActivityId?: string
    ) => {
        const targetActivity = targetActivityId || activeActivity;
        setActivityStates(prev => {
            const currentList = prev[targetActivity];
            const newList = typeof update === 'function' ? update(currentList) : update;
            return { ...prev, [targetActivity]: newList };
        });
    }, [activeActivity]);

    const setHistory = useCallback((update: ApparatusItem[][] | ((prev: ApparatusItem[][]) => ApparatusItem[][])) => {
        setActivityHistory(prev => {
            const currentHistory = prev[activeActivity];
            const newHistory = typeof update === 'function' ? update(currentHistory) : update;
            return { ...prev, [activeActivity]: newHistory };
        });
    }, [activeActivity]);

    const setFuture = useCallback((update: ApparatusItem[][] | ((prev: ApparatusItem[][]) => ApparatusItem[][])) => {
        setActivityFuture(prev => {
            const currentFuture = prev[activeActivity];
            const newFuture = typeof update === 'function' ? update(currentFuture) : update;
            return { ...prev, [activeActivity]: newFuture };
        });
    }, [activeActivity]);

    const [isContaminatedModalVisible, setIsContaminatedModalVisible] = useState(false);
    const [lastDroppedItem, setLastDroppedItem] = useState<ApparatusItem | null>(null);
    const [trashRefusalOpen, setTrashRefusalOpen] = useState(false);
    const [pendingMixDropperId, setPendingMixDropperId] = useState<string | null>(null);
    const [dirtyReturnWarning, setDirtyReturnWarning] = useState<{
        item: ApparatusItem;
        storage: ApparatusItem['storage'];
    } | null>(null);
    const [accessibilityMode, setAccessibilityMode] = useState(() =>
        window.localStorage.getItem('lab-accessibility-mode') === 'true'
    );
    const [labFeedback, setLabFeedback] = useState('');

    useEffect(() => {
        window.localStorage.setItem('lab-accessibility-mode', String(accessibilityMode));
    }, [accessibilityMode]);

    const [tableData, setTableData] = useState<TableData>(() => {
        const createData = (samples: HouseholdSample[]) => samples.reduce((acc, sample) => ({
            ...acc,
            [sample.label]: { redLitmus: '', blueLitmus: '', classification: '', hibiscusIndicator: '' }
        }), {});

        return {
            'Activity 1': {},
            'Activity 2': createData(ACTIVITY_2_SAMPLES),
            'Activity 3': createData(ACTIVITY_2_SAMPLES),
            'Activity 4': createData(ACTIVITY_2_SAMPLES)
        };
    });

    const [activeDraggingId, setActiveDraggingId] = useState<string | null>(null);
    const [activeDragRotation, setActiveDragRotation] = useState(0);
    const [activity2ExtractUnlocked, setActivity2ExtractUnlocked] = useState(false);
    const [activity3RackUnlocked, setActivity3RackUnlocked] = useState(false);

    const handleActivityChange = useCallback((activity: ActivityId) => {
        setActiveDraggingId(null);
        setActiveDragRotation(0);
        setActivityMenuOpen(false);

        if (activeActivity === 'Activity 2' && activity === 'Activity 3') {
            const act2Rack = activityStates['Activity 2'].find(item => item.id === 'test-tube-rack-act1' && item.isStored);
            const act2Tubes = activityStates['Activity 2'].filter(item => item.parentId === 'test-tube-rack-act1' && (item.fullness || 0) > 0 && item.hasIndicator);
            if (act2Rack && act2Tubes.length === 6) {
                setActivity3RackUnlocked(true);
                setActivityStates(prev => ({
                    ...prev,
                    'Activity 3': transferTestTubeRack(
                        prev['Activity 2'],
                        prev['Activity 3'],
                        'test-tube-rack-act1',
                        'test-tube-rack-act1'
                    )
                }));
            }
        }

        setActiveActivity(activity);
    }, [activeActivity, activityStates]);

    useEffect(() => {
        const storedDecant = activityStates['Activity 1'].find(item =>
            item.isStored &&
            isPreparedExtract(item) &&
            item.fullness >= 85
        );

        const timeoutId = window.setTimeout(() => {
            if (storedDecant && !activity2ExtractUnlocked) {
                setActivity2ExtractUnlocked(true);
                setActivityStates(prev => ({
                    ...prev,
                    'Activity 2': [
                        { ...structuredClone(DECANTED_EXTRACT_BEAKER), fullness: 85 },
                        ...prev['Activity 2'].filter(item => item.id !== 'beaker-collection')
                    ]
                }));
                return;
            }

            if (!activity2ExtractUnlocked && activityStates['Activity 2'].some(item => item.id === 'beaker-collection')) {
                setActivityStates(prev => ({
                    ...prev,
                    'Activity 2': prev['Activity 2'].filter(item => item.id !== 'beaker-collection')
                }));
            }
        }, 0);

        return () => window.clearTimeout(timeoutId);
    }, [activity2ExtractUnlocked, activityStates]);

    useEffect(() => {
        const act2Rack = activityStates['Activity 2'].find(item => item.id === 'test-tube-rack-act1' && item.isStored);
        const act2Tubes = activityStates['Activity 2'].filter(item => item.parentId === 'test-tube-rack-act1' && (item.fullness || 0) > 0 && item.hasIndicator);
        const isAct2Completed = !!act2Rack && act2Tubes.length === 6;

        const timeoutId = window.setTimeout(() => {
            if (isAct2Completed && !activity3RackUnlocked) {
                setActivity3RackUnlocked(true);
                setActivityStates(prev => ({
                    ...prev,
                    'Activity 3': transferTestTubeRack(
                        prev['Activity 2'],
                        prev['Activity 3'],
                        'test-tube-rack-act1',
                        'test-tube-rack-act1'
                    )
                }));
                return;
            }

            if (!isAct2Completed && !activity3RackUnlocked && activityStates['Activity 3'].some(item => item.id === 'test-tube-rack-act1')) {
                setActivityStates(prev => ({
                    ...prev,
                    'Activity 3': prev['Activity 3'].filter(item => item.id !== 'test-tube-rack-act1' && item.parentId !== 'test-tube-rack-act1')
                }));
            }
        }, 0);

        return () => window.clearTimeout(timeoutId);
    }, [activity3RackUnlocked, activityStates]);

    // Procedure Tracking State
    const [activitySteps, setActivitySteps] = useState<Record<string, { active: number, completed: number[] }>>({
        'Activity 1': { active: 1, completed: [] },
        'Activity 2': { active: 1, completed: [] },
        'Activity 3': { active: 1, completed: [] },
        'Activity 4': { active: 1, completed: [] }
    });

    const workspaceRef = useRef<HTMLDivElement>(null);
    const cabinetRef = useRef<HTMLDivElement>(null);
    const [containerSize, setContainerSize] = useState({ width: 800, height: 800 });
    const stirContactRef = useRef<{ id: string, timer: ReturnType<typeof setTimeout> } | null>(null);
    const pestleStallTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const lastDragDeltaRef = useRef<{ x: number, y: number } | null>(null);
    const dragStartPointerRef = useRef<Position | null>(null);
    const lastPointerRef = useRef<Position | null>(null);
    const dragPointerOffsetRef = useRef<Position | null>(null);
    const shelfDragWorkbenchPosRef = useRef<Position | null>(null);
    const receivingKeyRef = useRef<string>('none');
    const washBottleTopTiltRef = useRef(false);
    const apparatusListRef = useRef<ApparatusItem[]>([]);
    const washBottleSqueezeIntervalRef = useRef<number | null>(null);
    const washBottleMortarSqueezeCountRef = useRef(0);
    const grindOscillationRef = useRef<{ lastDelta: Position, accumDist: number } | null>(null);

    useEffect(() => {
        apparatusListRef.current = apparatusList;
    }, [apparatusList]);

    useEffect(() => () => {
        if (washBottleSqueezeIntervalRef.current !== null) {
            window.clearInterval(washBottleSqueezeIntervalRef.current);
        }
    }, []);

    // dnd-kit Sensors configuration
    const sensors = useSensors(
        useSensor(PointerSensor, {
            activationConstraint: {
                distance: 2,
            },
        })
    );

    // Dynamic resize detection
    useEffect(() => {
        if (!workspaceRef.current) return;
        const observer = new ResizeObserver((entries) => {
            for (const entry of entries) {
                const { width, height } = entry.contentRect;
                setContainerSize({ width, height });
            }
        });
        observer.observe(workspaceRef.current);
        return () => observer.disconnect();
    }, []);

    useEffect(() => {
        const updatePointer = (event: Event) => {
            const point = getEventClientPoint(event);
            if (point) lastPointerRef.current = point;
        };

        window.addEventListener('pointermove', updatePointer);
        window.addEventListener('mousemove', updatePointer);
        window.addEventListener('touchmove', updatePointer, { passive: true });
        return () => {
            window.removeEventListener('pointermove', updatePointer);
            window.removeEventListener('mousemove', updatePointer);
            window.removeEventListener('touchmove', updatePointer);
        };
    }, []);

    const getRemInPx = useCallback(() => {
        return parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    }, []);

    const setReceivingTarget = useCallback((targetId?: string, status?: 'valid' | 'invalid') => {
        const key = targetId ? `${targetId}:${status || 'valid'}` : 'none';
        if (receivingKeyRef.current === key) return;
        receivingKeyRef.current = key;
        setApparatusList(prev => prev.map(item => {
            if (targetId && item.id === targetId) {
                return { ...item, isReceiving: true, receivingStatus: status || 'valid' };
            }
            if (item.isReceiving || item.receivingStatus !== undefined) {
                return { ...item, isReceiving: false, receivingStatus: undefined };
            }
            return item;
        }));
    }, [setApparatusList]);

    const reportLabFeedback = useCallback((message: string) => {
        setLabFeedback(current => current === message ? current : message);
    }, []);

    const fromCoordinatedPos = useCallback((pos: Position, size?: { width: number, height: number }): Position => {
        void size;
        // Now pos.x and pos.y are in REM units
        const remInPx = getRemInPx();
        return {
            x: pos.x * remInPx,
            y: pos.y * remInPx
        };
    }, [getRemInPx]);

    const toCoordinatedPos = useCallback((pixelPos: Position, size?: { width: number, height: number }): Position => {
        void size;
        const remInPx = getRemInPx();
        return {
            x: pixelPos.x / remInPx,
            y: pixelPos.y / remInPx
        };
    }, [getRemInPx]);

    const saveToHistory = useCallback(() => {
        setHistory(prev => [...prev, JSON.parse(JSON.stringify(apparatusList))].slice(-20));
        setFuture([]);
    }, [apparatusList, setHistory, setFuture]);

    const handleUndo = useCallback(() => {
        if (history.length === 0) return;
        const last = history[history.length - 1];
        setFuture(prev => [...prev, JSON.parse(JSON.stringify(apparatusList))]);
        setHistory(prev => prev.slice(0, -1));
        setApparatusList(last);
    }, [history, apparatusList, setApparatusList, setHistory, setFuture]);

    // Procedure Tracking Logic
    useEffect(() => {
        const updateSteps = () => {
            const current = activitySteps[activeActivity];
            let newActive = current.active;
            const newCompleted: number[] = [];

            if (activeActivity === 'Activity 1') {
                const mortar = apparatusList.find(a => a.type === 'mortar');
                const beakers = apparatusList.filter(a => a.type === 'beaker');

                // 1. Mortar moved to workbench
                if (mortar && !mortar.isStored) newCompleted.push(1);
                // 2. Petals placed in mortar
                if (mortar && (mortar.petalLevel || 0) > 0) newCompleted.push(2);
                // 3. Extraction by grinding
                if (mortar && (mortar.grindLevel || 0) > 0) newCompleted.push(3);
                const decantedBeaker = beakers.find(b =>
                    isPreparedExtract(b)
                );
                const hasFiltered = !!decantedBeaker && decantedBeaker.fullness >= 85;

                // 4. Solvent: Water in mortar
                if ((mortar && (mortar.fullness || 0) >= 10) || hasFiltered) newCompleted.push(4);
                // 5. Empty collection beaker moved to the workbench.
                const collectionBeaker = beakers.find(b => b.id === 'beaker-collection');
                if (collectionBeaker && (!collectionBeaker.isStored || hasFiltered)) newCompleted.push(5);
                // 6. Decanting completes when the collection beaker reaches 85 ml.
                if (hasFiltered) newCompleted.push(6);
                for (let i = 1; i <= 6; i++) {
                    if (!newCompleted.includes(i)) {
                        newActive = i;
                        break;
                    }
                    if (i === 6) newActive = 7;
                }
            } else if (activeActivity === 'Activity 2') {
                const testTubes = apparatusList.filter(a => a.type === 'test-tube');
                const extractBeaker = apparatusList.find(a => a.type === 'beaker' && a.label === 'Hibiscus Extract');
                const cleanTubeRack = apparatusList.find(a => a.id === 'test-tube-rack-act1');
                const rackTubes = testTubes.filter(t => t.parentId === cleanTubeRack?.id);
                const hasExtractOnWorkbench = !!extractBeaker && !extractBeaker.isStored;
                const hasRackOnWorkbench = !!cleanTubeRack && !cleanTubeRack.isStored;
                const hasSamplesInAllTubes = rackTubes.length > 0 && rackTubes.every(t =>
                    t.fullness > 0 &&
                    !!t.label &&
                    t.label !== 'Hibiscus Extract'
                );
                const hasIndicatorInAllSamples = rackTubes.length > 0 && rackTubes.every(t =>
                    t.fullness > 0 &&
                    !!t.hasIndicator &&
                    !!t.label &&
                    t.label !== 'Hibiscus Extract'
                );
                const hasRecordedAllObservations = rackTubes.length > 0 && rackTubes.every(t =>
                    !!t.label &&
                    !!tableData['Activity 2'][t.label]?.hibiscusIndicator
                );
                const hasReturnedRackToShelf = !!cleanTubeRack && cleanTubeRack.isStored && hasIndicatorInAllSamples;

                const stepConditions = [
                    hasExtractOnWorkbench,
                    hasRackOnWorkbench,
                    hasSamplesInAllTubes,
                    hasIndicatorInAllSamples,
                    hasRecordedAllObservations,
                    hasReturnedRackToShelf
                ];

                for (let index = 0; index < stepConditions.length; index++) {
                    if (!stepConditions[index]) break;
                    newCompleted.push(index + 1);
                }
                newActive = newCompleted.length === stepConditions.length
                    ? stepConditions.length + 1
                    : newCompleted.length + 1;
            } else if (activeActivity === 'Activity 3') {
                const referenceRack = apparatusList.find(a => a.id === 'test-tube-rack-reference');
                const sampleTubeRack = apparatusList.find(a => a.id === 'test-tube-rack-act1');
                const refTubes = apparatusList.filter(a => a.type === 'test-tube' && a.parentId === referenceRack?.id);
                
                const hasReferenceRackOnWorkbench = !!referenceRack && !referenceRack.isStored;
                const hasFilledAllReferenceTubes = refTubes.length === 3 && refTubes.every(t => (t.fullness || 0) > 0 && !!t.label);
                const hasAddedIndicatorToAllRefTubes = hasFilledAllReferenceTubes && refTubes.every(t => !!t.hasIndicator);
                const hasSampleRackOnWorkbench = !!sampleTubeRack && !sampleTubeRack.isStored;
                const sampleRows = Object.values(tableData['Activity 3'] || {});
                const hasRecordedAllObservationsAndClassifications = sampleRows.length > 0 && sampleRows.every(r =>
                    !!r.hibiscusIndicator && !!r.classification
                );

                if (hasReferenceRackOnWorkbench) newCompleted.push(1);
                if (hasReferenceRackOnWorkbench && hasFilledAllReferenceTubes) newCompleted.push(2);
                if (hasReferenceRackOnWorkbench && hasAddedIndicatorToAllRefTubes) newCompleted.push(3);
                if (hasReferenceRackOnWorkbench && hasAddedIndicatorToAllRefTubes && hasSampleRackOnWorkbench) newCompleted.push(4);
                if (hasReferenceRackOnWorkbench && hasAddedIndicatorToAllRefTubes && hasSampleRackOnWorkbench && hasRecordedAllObservationsAndClassifications) {
                    newCompleted.push(5);
                    newCompleted.push(6);
                }

                for (let i = 1; i <= 6; i++) {
                    if (!newCompleted.includes(i)) {
                        newActive = i;
                        break;
                    }
                    if (i === 6) newActive = 7;
                }
            } else if (activeActivity === 'Activity 4') {
                // Litmus setup logic
                const testTubes = apparatusList.filter(a => a.type === 'test-tube');
                const rack = apparatusList.find(a => a.type === 'test-tube-rack');
                const litmusPapers = apparatusList.filter(a => a.type === 'litmus-paper');

                // 1. 6-slot rack placed on the workbench
                if (rack && !rack.isStored) newCompleted.push(1);
                // 2. Fill test tubes with the unknown samples
                if (testTubes.some(t => (t.fullness || 0) > 0)) newCompleted.push(2);
                // 3. Dip Red Litmus paper
                if (litmusPapers.some(p => p.originalLitmusColor === 'red' && p.isDipped)) newCompleted.push(3);
                // 4. Dip Blue Litmus paper
                if (litmusPapers.some(p => p.originalLitmusColor === 'blue' && p.isDipped)) newCompleted.push(4);
                // 5. Record observations in data table
                if (Object.values(tableData['Activity 4']).some(v => v.redLitmus !== '' || v.blueLitmus !== '')) newCompleted.push(5);
                // 6. Classify solutions
                if (Object.values(tableData['Activity 4']).some(v => v.classification !== '')) newCompleted.push(6);

                for (let i = 1; i <= 6; i++) {
                    if (!newCompleted.includes(i)) {
                        newActive = i;
                        break;
                    }
                    if (i === 6) newActive = 7;
                }
            }

            if (newActive !== current.active || JSON.stringify(newCompleted) !== JSON.stringify(current.completed)) {
                setActivitySteps(prev => ({
                    ...prev,
                    [activeActivity]: { active: newActive, completed: newCompleted }
                }));
            }
        };

        updateSteps();
    }, [apparatusList, tableData, activeActivity, activitySteps]);

    const handleRedo = useCallback(() => {
        if (future.length === 0) return;
        const next = future[future.length - 1];
        setHistory(prev => [...prev, JSON.parse(JSON.stringify(apparatusList))]);
        setFuture(prev => prev.slice(0, -1));
        setApparatusList(next);
    }, [future, apparatusList, setApparatusList, setFuture, setHistory]);

    const confirmReset = useCallback(() => {
        saveToHistory();
        const initialList = activeActivity === 'Activity 4'
            ? INITIAL_APPARATUS_ACTIVITY_4
            : activeActivity === 'Activity 3'
                ? (activity3RackUnlocked 
                    ? transferTestTubeRack(activityStates['Activity 2'], INITIAL_APPARATUS_ACTIVITY_3, 'test-tube-rack-act1', 'test-tube-rack-act1') 
                    : INITIAL_APPARATUS_ACTIVITY_3)
                : activeActivity === 'Activity 1'
                    ? INITIAL_APPARATUS_ACTIVITY_PREPARATION
                    : activity2ExtractUnlocked
                        ? [DECANTED_EXTRACT_BEAKER, ...INITIAL_APPARATUS_ACTIVITY_NATURAL]
                        : INITIAL_APPARATUS_ACTIVITY_NATURAL;
        const tableRows = activeActivity === 'Activity 2' || activeActivity === 'Activity 3' || activeActivity === 'Activity 4'
            ? ACTIVITY_2_SAMPLES
            : [];

        setApparatusList(structuredClone(initialList));
        setTableData(prev => ({
            ...prev,
            [activeActivity]: tableRows.reduce<Record<string, ObservationRow>>((acc, sample) => ({
                ...acc,
                [sample.label]: { redLitmus: '', blueLitmus: '', classification: '', hibiscusIndicator: '' }
            }), {})
        }));
        setResetConfirmOpen(false);
    }, [saveToHistory, activeActivity, activity2ExtractUnlocked, activity3RackUnlocked, activityStates, setApparatusList]);

    const handleReset = useCallback(() => {
        setResetConfirmOpen(true);
    }, []);

    const handleTableChange = useCallback((sample: string, field: 'redLitmus' | 'blueLitmus' | 'classification' | 'hibiscusIndicator', value: string) => {
        setTableData(prev => ({
            ...prev,
            [activeActivity]: {
                ...prev[activeActivity],
                [sample]: { ...prev[activeActivity][sample], [field]: value }
            }
        }));
    }, [activeActivity]);
    const handlePositionChange = useCallback((id: string, pos: Position, attachedId: string | null, isFinal: boolean, overrideIsStored?: boolean) => {
        // Guard against invalid/reset positions during remounts or resizing
        if (pos.x === 0 && pos.y === 0 && !overrideIsStored) return;

        setApparatusList(prev => prev.map(item => {
            if (item.id === id) {
                let newIsStored = overrideIsStored !== undefined ? overrideIsStored : item.isStored;
                let newPos = pos;

                // Only auto-derive isStored from pos if not overridden externally
                if (overrideIsStored === undefined) {
                    if (!item.isStored && isFinal && pos.x > 90) {
                        newIsStored = true;
                        newPos = { x: 0, y: 0 };
                    } else if (item.isStored && pos.x < 90) {
                        newIsStored = false;
                    }
                }

                return {
                    ...item,
                    initialPos: newPos,
                    isStored: newIsStored,
                    agitationLevel: attachedId === 'agitate' ? Math.min(100, (item.agitationLevel || 0) + 15) : item.agitationLevel,
                };
            }
            return item;
        }));
        if (isFinal) saveToHistory();
    }, [saveToHistory, setApparatusList]);



    const { triggerPouring, triggerSqueeze, triggerDropperSqueeze: performDropperSqueeze, triggerLitmusDip,
        triggerTearLitmus,
        triggerFoldFilterPaper,
        getAbsolutePos
    } = useLabSimulation(apparatusList, setApparatusList, containerSize);

    const isDropperInSinkPressZone = useCallback((dropper: ApparatusItem) => {
        if (dropper.type !== 'dropper' || (dropper.fullness || 0) <= 0) return false;

        const remInPx = getRemInPx();
        const pos = getAbsolutePos(dropper);
        const dropperBounds = {
            left: pos.x,
            right: pos.x + 2.1,
            top: pos.y,
            bottom: pos.y + 6.3
        };
        const sink = {
            xMin: (525 / 800) * containerSize.width / remInPx,
            xMax: (790 / 800) * containerSize.width / remInPx,
            yMin: (330 / 600) * containerSize.height / remInPx,
            yMax: (430 / 600) * containerSize.height / remInPx
        };

        return dropperBounds.right >= sink.xMin &&
            dropperBounds.left <= sink.xMax &&
            dropperBounds.bottom >= sink.yMin &&
            dropperBounds.top <= sink.yMax;
    }, [containerSize, getAbsolutePos, getRemInPx]);

    const getDropperMixTarget = useCallback((dropper: ApparatusItem) => {
        if (dropper.type !== 'dropper' || (dropper.fullness || 0) <= 0) return null;
        const isAddingIndicator = dropper.chemicalType === 'indicator' || dropper.label === 'Hibiscus Extract' || dropper.hasIndicator;
        if (isAddingIndicator) return null;

        const dropperPos = getAbsolutePos(dropper);
        const tipX = dropperPos.x + 1.05;
        const tipY = dropperPos.y + 6.05;
        const tubeWidth = 34.5 / 16;
        // The tube the dropper sits in wins; otherwise the nearest tube around the tip.
        // (Neighbouring tubes' hit areas overlap, so taking the first match could pick
        // the tube next door and raise a false mixing warning.)
        const parentTube = apparatusList.find(candidate =>
            candidate.id === dropper.parentId && candidate.type === 'test-tube' && !candidate.isStored);
        const nearbyTubes = apparatusList
            .filter(candidate => {
                if (candidate.isStored || candidate.type !== 'test-tube') return false;
                const tubePos = getAbsolutePos(candidate);
                return tipX >= tubePos.x - 1.2 &&
                    tipX <= tubePos.x + tubeWidth + 1.2 &&
                    tipY >= tubePos.y - 3.0 &&
                    tipY <= tubePos.y + 8.5;
            })
            .map(candidate => ({ candidate, gap: Math.abs(getAbsolutePos(candidate).x + tubeWidth / 2 - tipX) }))
            .sort((a, b) => a.gap - b.gap);
        const targetTube = parentTube ?? nearbyTubes[0]?.candidate;

        if (
            !targetTube ||
            (targetTube.fullness || 0) <= 0 ||
            !targetTube.label ||
            !dropper.label ||
            targetTube.label === dropper.label
        ) {
            return null;
        }

        return targetTube;
    }, [apparatusList, getAbsolutePos]);

    const triggerDropperSqueeze = useCallback((dropperId: string) => {
        const dropper = apparatusList.find(item => item.id === dropperId);
        if (dropper && isDropperInSinkPressZone(dropper)) {
            setApparatusList(prev => prev.map(item =>
                item.id === dropperId
                    ? {
                        ...item,
                        fullness: 0,
                        chemicalType: undefined,
                        label: undefined,
                        hasIndicator: false,
                        isSqueezed: true,
                        pouringProgress: 0,
                        rotation: 0,
                        targetDistance: undefined
                    }
                    : item
            ));
            window.setTimeout(() => {
                setApparatusList(prev => prev.map(item =>
                    item.id === dropperId ? { ...item, isSqueezed: false } : item
                ));
            }, 300);
            return;
        }

        if (dropper && getDropperMixTarget(dropper)) {
            setPendingMixDropperId(dropperId);
            setApparatusList(prev => prev.map(item =>
                item.id === dropperId ? { ...item, isSqueezed: false } : item
            ));
            return;
        }

        performDropperSqueeze(dropperId);
    }, [apparatusList, getDropperMixTarget, isDropperInSinkPressZone, performDropperSqueeze, setApparatusList]);

    const triggerWashBottleSqueeze = useCallback((washBottleId: string, shouldSqueeze = true) => {
        const stopSqueeze = () => {
            if (washBottleSqueezeIntervalRef.current !== null) {
                window.clearInterval(washBottleSqueezeIntervalRef.current);
                washBottleSqueezeIntervalRef.current = null;
            }
            setApparatusList(prev => prev.map(item =>
                item.id === washBottleId
                    ? { ...item, isSqueezed: false, pouringProgress: 0, streamAngle: 0 }
                    : item
            ));
        };

        if (!shouldSqueeze) {
            washBottleMortarSqueezeCountRef.current = 0;
            stopSqueeze();
            return;
        }

        if (washBottleSqueezeIntervalRef.current !== null) {
            window.clearInterval(washBottleSqueezeIntervalRef.current);
            washBottleSqueezeIntervalRef.current = null;
        }

        const getAbsolutePosFromList = (list: ApparatusItem[], item: ApparatusItem): Position => {
            if (!item.parentId) return item.initialPos;
            const parent = list.find(candidate => candidate.id === item.parentId);
            if (!parent) return item.initialPos;
            const parentPos = getAbsolutePosFromList(list, parent);
            return { x: parentPos.x + item.initialPos.x, y: parentPos.y + item.initialPos.y };
        };

        const getReceiverConfig = (item: ApparatusItem) => {
            if (item.type === 'mortar') {
                return {
                    width: 8.75,
                    openingYOffset: 2.1,
                    maxDrop: 24,
                    openingWidth: 6.9,
                    openingPadding: 0.85
                };
            }
            if (item.type === 'beaker' && item.id !== 'beaker-water') {
                return { width: 7.5, openingYOffset: 0.8, maxDrop: 24, openingPadding: 0.75 };
            }
            return null;
        };

        let isMortarInteraction = false;
        const squeezeTick = () => {
            const list = apparatusListRef.current;
            const washBottle = list.find(item => item.id === washBottleId);
            if (!washBottle || washBottle.id !== 'beaker-water' || washBottle.isStored || washBottle.fullness <= 0) {
                stopSqueeze();
                return;
            }

            const washBottlePos = getAbsolutePosFromList(list, washBottle);
            const bottleRotation = washBottle.rotation || 0;
            const tipPos = getWashBottleTipPos(washBottlePos, bottleRotation);
            const streamAngle = WASH_BOTTLE_SQUIRT_ANGLE + bottleRotation;
            const squirtAngle = streamAngle * (Math.PI / 180);
            const squirtDirection = {
                x: -Math.sin(squirtAngle),
                y: Math.cos(squirtAngle)
            };
            let bestTarget: { item: ApparatusItem; distance: number; targetDistance: number } | null = null;

            for (const candidate of list) {
                if (candidate.isStored || candidate.parentId || candidate.id === washBottle.id) continue;
                const config = getReceiverConfig(candidate);
                if (!config) continue;

                const targetPos = getAbsolutePosFromList(list, candidate);
                const openingCenter = {
                    x: targetPos.x + config.width / 2,
                    y: targetPos.y + config.openingYOffset
                };
                const openingY = targetPos.y + config.openingYOffset;
                const toOpening = {
                    x: openingCenter.x - tipPos.x,
                    y: openingCenter.y - tipPos.y
                };
                const alongStream = toOpening.x * squirtDirection.x + toOpening.y * squirtDirection.y;
                const perpendicularMiss = Math.abs(squirtDirection.x * toOpening.y - squirtDirection.y * toOpening.x);
                const tAtOpeningY = squirtDirection.y === 0 ? -1 : (openingY - tipPos.y) / squirtDirection.y;
                const impactX = tipPos.x + squirtDirection.x * tAtOpeningY;
                const openingWidth = config.openingWidth ?? config.width;
                const openingLeft = targetPos.x + (config.width - openingWidth) / 2;
                const openingRight = openingLeft + openingWidth;
                const openingPadding = config.openingPadding ?? Math.min(1.25, config.width * 0.2);
                const landsInOpening = impactX >= openingLeft - openingPadding && impactX <= openingRight + openingPadding;
                const rayCrossesOpening = perpendicularMiss <= openingWidth / 2 + openingPadding;
                const pointsTowardOpening = squirtDirection.x * (toOpening.x / Math.max(0.001, Math.hypot(toOpening.x, toOpening.y))) +
                    squirtDirection.y * (toOpening.y / Math.max(0.001, Math.hypot(toOpening.x, toOpening.y))) > 0.36;
                const isBelowNozzle = alongStream > 0.15 && alongStream <= config.maxDrop;
                const isInsideOpening = pointsTowardOpening && (landsInOpening || rayCrossesOpening);

                if (!isBelowNozzle || !isInsideOpening) continue;

                if (!bestTarget || alongStream < bestTarget.distance) {
                    bestTarget = {
                        item: candidate,
                        distance: alongStream,
                        targetDistance: Math.max(24, Math.min(150, alongStream * 15.2))
                    };
                }
            }

            const targetDistance = bestTarget?.targetDistance ?? 75;
            const isMortarTarget = bestTarget?.item.type === 'mortar';
            const transferAmount = bestTarget ? (isMortarTarget ? 5 : 0.9) : 0;

            if (isMortarTarget && (bestTarget?.item.fullness || 0) >= 10) {
                stopSqueeze();
                return;
            }

            if (isMortarTarget) {
                isMortarInteraction = true;
                washBottleMortarSqueezeCountRef.current += 1;
            }

            setApparatusList(prev => prev.map(item => {
                if (item.id === washBottleId) {
                    return {
                        ...item,
                        isSqueezed: true,
                        pouringProgress: bestTarget && item.fullness > 0 ? 1 : 0,
                        streamAngle,
                        targetDistance,
                        fullness: Math.max(0, item.fullness - transferAmount)
                    };
                }

                if (!bestTarget || item.id !== bestTarget.item.id || transferAmount <= 0) return item;

                const nextFullness = Math.min(100, (item.fullness || 0) + transferAmount);
                if (item.type === 'mortar') {
                    return { ...item, fullness: nextFullness };
                }

                const shouldShowAsWater = !item.label || item.label === 'Empty Beaker' || item.label === 'Water';
                return {
                    ...item,
                    fullness: nextFullness,
                    chemicalType: shouldShowAsWater ? 'neutral' : item.chemicalType,
                    label: shouldShowAsWater ? 'Water' : item.label
                };
            }));

            if (isMortarTarget && washBottleMortarSqueezeCountRef.current >= 2) {
                window.setTimeout(stopSqueeze, 0);
            }
        };

        squeezeTick();
        if (!isMortarInteraction) {
            washBottleSqueezeIntervalRef.current = window.setInterval(squeezeTick, 120);
        }
    }, [setApparatusList]);

    const triggerWashBottleTilt = useCallback((washBottleId: string, rotation?: number) => {
        setApparatusList(prev => prev.map(item => {
            if (item.id !== washBottleId || item.id !== 'beaker-water') return item;
            const nextRotation = typeof rotation === 'number'
                ? Math.max(-72, Math.min(72, rotation))
                : (item.rotation === -24 ? 0 : -24);
            return {
                ...item,
                rotation: nextRotation,
                isSqueezed: false,
                pouringProgress: 0,
                streamAngle: 0
            };
        }));
    }, [setApparatusList]);

    const ignoreBeakerTapFill = useCallback((_beakerId: string) => {
        // Workbench tap filling is handled in ChemistryCanvas, where sink geometry is available.
    }, []);

    const isBeakerInSinkPourZone = useCallback((item: ApparatusItem, pos: Position) => {
        if (
            item.type !== 'beaker' ||
            item.id === 'beaker-water' ||
            isPreparedExtract(item) ||
            (item.fullness || 0) <= 0
        ) return false;

        const remInPx = getRemInPx();
        const centerX = pos.x + (item.id.includes('beaker-collection') || item.label === 'Empty Beaker' || item.label === 'Hibiscus Extract' ? 2.875 : 3.75);
        const centerY = pos.y + (item.id.includes('beaker-collection') || item.label === 'Empty Beaker' || item.label === 'Hibiscus Extract' ? 2.7 : 3.5);
        const sink = {
            xMin: (525 / 800) * containerSize.width / remInPx,
            xMax: (790 / 800) * containerSize.width / remInPx,
            yMin: (330 / 600) * containerSize.height / remInPx,
            yMax: (420 / 600) * containerSize.height / remInPx
        };

        return centerX >= sink.xMin && centerX <= sink.xMax && centerY >= sink.yMin && centerY <= sink.yMax;
    }, [containerSize, getRemInPx]);

    const isMortarInSinkPourZone = useCallback((item: ApparatusItem, pos: Position) => {
        if (
            item.type !== 'mortar' ||
            ((item.fullness || 0) <= 0 && (item.petalLevel || 0) <= 0 && (item.grindLevel || 0) <= 0)
        ) return false;

        const remInPx = getRemInPx();
        const centerX = pos.x + 4.375;
        const centerY = pos.y + 3.2;
        const sink = {
            xMin: (640 / 800) * containerSize.width / remInPx,
            xMax: (805 / 800) * containerSize.width / remInPx,
            yMin: (325 / 600) * containerSize.height / remInPx,
            yMax: (430 / 600) * containerSize.height / remInPx
        };

        return centerX >= sink.xMin && centerX <= sink.xMax && centerY >= sink.yMin && centerY <= sink.yMax;
    }, [containerSize, getRemInPx]);

    const isTestTubeInSinkPourZone = useCallback((item: ApparatusItem, pos: Position) => {
        if (item.type !== 'test-tube' || (item.fullness || 0) <= 0) return false;

        const remInPx = getRemInPx();
        const tubeWidth = 34.5 / 16;
        const tubeHeight = 7.2;
        const centerX = pos.x + tubeWidth / 2;
        const centerY = pos.y + tubeHeight / 2;
        const sink = {
            xMin: (640 / 800) * containerSize.width / remInPx,
            xMax: (805 / 800) * containerSize.width / remInPx,
            yMin: (325 / 600) * containerSize.height / remInPx,
            yMax: (430 / 600) * containerSize.height / remInPx
        };

        return centerX >= sink.xMin && centerX <= sink.xMax && centerY >= sink.yMin && centerY <= sink.yMax;
    }, [containerSize, getRemInPx]);

    const isDirectlyAboveTrashCan = useCallback((item: ApparatusItem, pos: Position) => {
        if (item.type === 'trash-can') return false;
        const trashCan = apparatusList.find(a => a.type === 'trash-can' && !a.isStored);
        if (!trashCan) return false;

        const trashPos = getAbsolutePos(trashCan);
        const itemSize = getApproxApparatusSize(item);
        const itemBottomCenter = {
            x: pos.x + itemSize.width / 2,
            y: pos.y + itemSize.height
        };
        const trashOpeningCenterX = trashPos.x + 3.5;
        const trashRimY = trashPos.y + 0.8;
        const horizontalTolerance = 2.25;

        return Math.abs(itemBottomCenter.x - trashOpeningCenterX) <= horizontalTolerance &&
            itemBottomCenter.y >= trashRimY - 2.6 &&
            itemBottomCenter.y <= trashRimY + 1.6;
    }, [apparatusList, getAbsolutePos]);

    // Drag Handlers
    const handleDragStart = (event: DragStartEvent) => {
        const item = apparatusList.find(a => a.id === event.active.id);
        if (item) setActiveDraggingId(item.id);
        lastDragDeltaRef.current = { x: 0, y: 0 };
        grindOscillationRef.current = null;
        receivingKeyRef.current = 'none';
        shelfDragWorkbenchPosRef.current = null;
        const startPoint = getEventClientPoint(event.activatorEvent);
        dragStartPointerRef.current = startPoint;
        lastPointerRef.current = startPoint;
        dragPointerOffsetRef.current = null;
        washBottleTopTiltRef.current = false;
        setDragOverlayOffset({ x: 0, y: 0 });

        if (item?.id === 'beaker-water' && startPoint) {
            const initialRect = event.active.rect.current.initial;
            if (initialRect) {
                const localX = startPoint.x - initialRect.left;
                const localY = startPoint.y - initialRect.top;
                const svgX = (localX / initialRect.width) * 150;
                const svgY = (localY / initialRect.height) * 230;
                const isBlueNozzle = svgY <= 76 && svgX <= 92;
                const isBlueCap = svgX >= 44 && svgX <= 106 && svgY >= 58 && svgY <= 88;
                const isBlueNeck = svgX >= 70 && svgX <= 90 && svgY >= 18 && svgY <= 88;
                const isBlueTopDrag = isBlueNozzle || isBlueCap || isBlueNeck;
                if (isBlueTopDrag) {
                    washBottleTopTiltRef.current = true;
                    setActiveDragRotation(-24);
                }
            }
        }

        if (item && startPoint && workspaceRef.current) {
            const workspaceRect = workspaceRef.current.getBoundingClientRect();
            const initialRect = event.active.rect.current.initial;
            if (item.isStored && !item.parentId && initialRect) {
                const remInPx = getRemInPx();
                const itemSize = getApproxApparatusSize(item);
                const useSlotBounds = item.type === 'test-tube-rack';
                const visualWidthPx = useSlotBounds ? initialRect.width : itemSize.width * remInPx;
                const visualHeightPx = useSlotBounds ? initialRect.height : itemSize.height * remInPx;
                const overlayOffset = {
                    x: startPoint.x - initialRect.left - (visualWidthPx / 2),
                    y: startPoint.y - initialRect.top - (visualHeightPx / 2)
                };

                setDragOverlayOffset(overlayOffset);
                dragPointerOffsetRef.current = {
                    x: itemSize.width * remInPx / 2,
                    y: itemSize.height * remInPx / 2,
                };
            } else if (initialRect) {
                dragPointerOffsetRef.current = {
                    x: startPoint.x - initialRect.left,
                    y: startPoint.y - initialRect.top,
                };
            } else {
                const itemAbsPos = getAbsolutePos(item);
                const itemPixelPos = fromCoordinatedPos(itemAbsPos, containerSize);
                dragPointerOffsetRef.current = {
                    x: startPoint.x - workspaceRect.left - itemPixelPos.x,
                    y: startPoint.y - workspaceRect.top - itemPixelPos.y,
                };
            }
        }
    };

    const handleDragMove = (event: DragMoveEvent) => {
        const { active, over, delta } = event;
        const item = apparatusList.find(a => a.id === active.id);
        if (!item || !containerSize || containerSize.width <= 0) return;
        if (dragStartPointerRef.current) {
            lastPointerRef.current = {
                x: dragStartPointerRef.current.x + delta.x,
                y: dragStartPointerRef.current.y + delta.y
            };
        }

        // Calculate world coordinates for the drag interaction. Stored items start in
        // the cabinet, so use the actual drag overlay rectangle instead of a fake
        // shelf coordinate; this keeps hover glow aligned during direct shelf drags.
        let coordinatedPos: Position;
        const translatedRect = active.rect.current.translated;
        const workspaceRect = workspaceRef.current?.getBoundingClientRect();
        if (workspaceRect && lastPointerRef.current && dragPointerOffsetRef.current) {
            coordinatedPos = toCoordinatedPos({
                x: lastPointerRef.current.x - workspaceRect.left - dragPointerOffsetRef.current.x,
                y: lastPointerRef.current.y - workspaceRect.top - dragPointerOffsetRef.current.y
            }, containerSize);
        } else if (item.isStored && translatedRect && workspaceRect) {
            coordinatedPos = toCoordinatedPos({
                x: translatedRect.left - workspaceRect.left,
                y: translatedRect.top - workspaceRect.top
            }, containerSize);
        } else {
            const basePos = getAbsolutePos(item);
            const initialPix = fromCoordinatedPos(basePos, containerSize);
            const currentPix = { x: initialPix.x + delta.x, y: initialPix.y + delta.y };
            coordinatedPos = toCoordinatedPos(currentPix, containerSize);
        }
        if (item.isStored && workspaceRect) {
            shelfDragWorkbenchPosRef.current = clampToWorkbench(item, coordinatedPos, containerSize, getRemInPx());
        }

        if (item.id === 'beaker-water' && washBottleTopTiltRef.current && activeDragRotation !== -24) {
            setActiveDragRotation(-24);
        }

        if (item.isStored) {
            if (apparatusList.some(a => a.isReceiving)) setReceivingTarget();
            return;
        }

        if (item.type === 'glass-rod') {
            const target = apparatusList.find(a => {
                if (a.isStored || a.type !== 'test-tube') return false;
                return Math.hypot((coordinatedPos.x - a.initialPos.x) - 2, (coordinatedPos.y - a.initialPos.y) + 2) < 3.5;
            });

            if (target) {
                const isCurrentlyStirring = stirContactRef.current?.id === target.id;
                const matchesPreviousStir = item.stirredTubes?.includes(target.id);
                if (isCurrentlyStirring || matchesPreviousStir) {
                    if (!stirContactRef.current || stirContactRef.current.id !== target.id) {
                        if (stirContactRef.current?.timer) clearTimeout(stirContactRef.current.timer);
                        stirContactRef.current = {
                            id: target.id,
                            timer: setTimeout(() => {
                                handlePositionChange(target.id, target.initialPos, 'agitate', false);
                                stirContactRef.current = null;
                            }, 500)
                        };
                    }
                }
            } else if (stirContactRef.current) {
                clearTimeout(stirContactRef.current.timer);
                stirContactRef.current = null;
            }
        }

        // --- PESTLE GRINDING (OSCILLATION) LOGIC ---
        if (item.type === 'pestle') {
            const mortar = apparatusList.find(a => a.id === item.parentId);
            const isAttached = !!mortar && (mortar.petalLevel || 0) > 0;

            let shouldLock = isAttached;
            let snapTargetX = 0;
            let snapTargetY = 0;

            if (isAttached && mortar) {
                const mortarAbsPos = getAbsolutePos(mortar);
                snapTargetX = mortarAbsPos.x + 4.375;
                snapTargetY = mortarAbsPos.y + 2.1875;

                const isDone = (mortar.grindLevel || 0) >= 100;
                const distFromSnap = Math.hypot(coordinatedPos.x - snapTargetX, coordinatedPos.y - snapTargetY);

                // Once crushed, unlock immediately so the pestle can be removed freely.
                if (isDone || distFromSnap > 8) {
                    shouldLock = false;
                }
            }

            if (shouldLock && mortar) {
                // LOCK LOGIC: Constrain position within the bowl
                const currentGrind = mortar.grindLevel || 0;

                // Keep the pestle inside the bowl while allowing a natural grinding gesture.
                const horizontalRange = 0.45;
                coordinatedPos.x = Math.max(snapTargetX - horizontalRange, Math.min(snapTargetX + horizontalRange, coordinatedPos.x));
                coordinatedPos.y = snapTargetY - 1.5; // Locked height inside the bowl (higher offset)

                // Count total pointer travel so horizontal, vertical, and circular motions all crush petals.
                if (!grindOscillationRef.current) {
                    grindOscillationRef.current = {
                        lastDelta: { x: delta.x, y: delta.y },
                        accumDist: 0
                    };
                }

                const gRef = grindOscillationRef.current;
                const dx = delta.x - gRef.lastDelta.x;
                const dy = delta.y - gRef.lastDelta.y;
                const movement = Math.hypot(dx, dy);
                gRef.accumDist += movement;

                if (gRef.accumDist >= 8) {
                    setApparatusList(prev => prev.map(a => {
                        if (a.id === mortar.id) {
                            return { ...a, grindLevel: Math.min(100, (a.grindLevel || currentGrind) + 10) };
                        }
                        if (a.id === item.id && (mortar.grindLevel || currentGrind) >= 90) {
                            return { ...a, hasPetalResidue: true };
                        }
                        return a;
                    }));
                    gRef.accumDist %= 8;
                }
                gRef.lastDelta = { x: delta.x, y: delta.y };

                // Visual feedback (shaking/agitation)
                if (movement > 0.1) {
                    setApparatusList(prev => prev.map(a => a.id === item.id ? { ...a, agitationLevel: 100, isReceiving: true } : a));
                    if (pestleStallTimerRef.current) clearTimeout(pestleStallTimerRef.current);
                    pestleStallTimerRef.current = setTimeout(() => {
                        setApparatusList(prev => prev.map(a => a.id === item.id ? { ...a, agitationLevel: 0 } : a));
                    }, 150);
                }
            } else {
                // --- SNAP PREVIEW GLOW ---
                // If not attached (or broken away), check proximity to mortar to trigger a glow
                const targetMortar = apparatusList.find(a => a.type === 'mortar' && !a.isStored);
                if (targetMortar) {
                    const targetAbsPos = getAbsolutePos(targetMortar);
                    const itemWidth = 15; // Pestle approximate width for zone check
                    const targetWidth = 17.5; // Mortar width
                    const itemCenterX = coordinatedPos.x + (itemWidth / 2);

                    const isWithinWidth = itemCenterX >= targetAbsPos.x && itemCenterX <= targetAbsPos.x + targetWidth;
                    const verticalDist = coordinatedPos.y - targetAbsPos.y;
                    const isWithinHeight = verticalDist < 5 && verticalDist > -15; // Slightly more forgiving for pestle

                    if (isWithinWidth && isWithinHeight) {
                        if (!targetMortar.isReceiving) {
                            setApparatusList(prev => prev.map(a =>
                                a.id === targetMortar.id ? { ...a, isReceiving: true, receivingStatus: 'valid' } : a
                            ));
                        }
                    } else if (targetMortar.isReceiving) {
                        setApparatusList(prev => prev.map(a =>
                            a.id === targetMortar.id ? { ...a, isReceiving: false } : a
                        ));
                    }
                }
            }
        }
        lastDragDeltaRef.current = { x: delta.x, y: delta.y };

        // --- BOTTLE POUR TRIGGER ---
        if (item.type === 'reagent-bottle' && !item.isStored) {
            const target = apparatusList.find(a => {
                if (a.isStored || a.type !== 'test-tube') return false;
                const targetPos = getAbsolutePos(a);
                return isDirectlyAboveReceiver(coordinatedPos, 10, targetPos, 3, -12, -1);
            });

            if (target) {
                triggerSqueeze(item.id, target.id);
            }
        }

        // --- TEST TUBE RACK TARGETING GLOW ---
        if (item.type === 'test-tube') {
            let nearestRackId: string | null = null;
            let nearestSlotIndex: number | undefined = undefined;

            const racks = apparatusList.filter(a =>
                !a.isStored &&
                a.type === 'test-tube-rack'
            );
            for (const rack of racks) {
                const rackPos = getAbsolutePos(rack);
                const isScaled = !rack.isStored;
                const holeCount = rack.holeCount || 8;
                const rackWidthPx = ((isScaled ? 315 : 252) / 8) * holeCount + 40;
                const rackWidthRem = rackWidthPx / 16;
                const rackHeightRem = (isScaled ? 126 : 105) / 16;
                const tubeWidthRem = 34.5 / 16;
                const tubeCenterX = coordinatedPos.x + tubeWidthRem / 2;
                const tubeBottomY = coordinatedPos.y + 7.2;

                const isOverRack =
                    tubeCenterX >= rackPos.x - 1.4 &&
                    tubeCenterX <= rackPos.x + rackWidthRem + 1.4 &&
                    tubeBottomY >= rackPos.y - 1.2 &&
                    coordinatedPos.y <= rackPos.y + rackHeightRem + 1.2;

                if (isOverRack) {
                    const slotXPixels = Array.from({ length: holeCount }).map((_, i) =>
                        getHoleX(i, isScaled, holeCount)
                    );

                    const tubeWidth = isScaled ? 34.5 : 27;
                    const rackWidth = rackWidthPx;

                    const relCenter = (tubeCenterX - rackPos.x) * 16;

                    const tubesInRack = apparatusList.filter(a => a.parentId === rack.id && a.id !== item.id);
                    const occupiedSlotIndices = tubesInRack.map(t => {
                        const tPixelX = (t.initialPos.x / 100) * rackWidth;
                        const center = tPixelX + (tubeWidth / 2);
                        let sIdx = 0;
                        let sMinDist = Infinity;
                        slotXPixels.forEach((sx, idx) => {
                            const d = Math.abs(sx - center);
                            if (d < sMinDist) { sMinDist = d; sIdx = idx; }
                        });
                        return sIdx;
                    });

                    let slotIdx = -1;
                    let minDist = 42; // ~2.65rem threshold, matching drop snap
                    slotXPixels.forEach((sx, idx) => {
                        if (occupiedSlotIndices.includes(idx)) return;
                        const d = Math.abs(sx - relCenter);
                        if (d < minDist) { minDist = d; slotIdx = idx; }
                    });

                    if (slotIdx !== -1) {
                        nearestRackId = rack.id;
                        nearestSlotIndex = slotIdx;
                        break;
                    }
                }
            }

            const hasChanged = apparatusList.some(a =>
                (a.id === nearestRackId && a.receivingSlotIndex !== nearestSlotIndex) ||
                (a.id !== nearestRackId && a.receivingSlotIndex !== undefined)
            );

            if (hasChanged) {
                setApparatusList(prev => prev.map(a => {
                    if (a.id === nearestRackId) return { ...a, receivingSlotIndex: nearestSlotIndex };
                    if (a.receivingSlotIndex !== undefined) return { ...a, receivingSlotIndex: undefined };
                    return a;
                }));
            }
        }



        // --- TRASH CAN TARGETING GLOW ---
        const isOverTrash = isDirectlyAboveTrashCan(item, coordinatedPos);

        if (isOverTrash && item.type !== 'trash-can') {
            const trashCan = apparatusList.find(a => a.type === 'trash-can' && !a.isStored);
            const trashStatus = canUseTrash(item) ? 'valid' : 'invalid';
            if (trashCan) {
                setReceivingTarget(trashCan.id, trashStatus);
            }
        } else if (item.type !== 'trash-can' && item.type !== 'pestle') {
            if (apparatusList.some(a => a.isReceiving)) {
                setReceivingTarget();
            }
        }

        if (isBeakerInSinkPourZone(item, coordinatedPos)) {
            if (activeDragRotation !== -35) setActiveDragRotation(-35);
            if (apparatusList.some(a => a.isReceiving)) {
                setReceivingTarget();
            }
            return;
        }

        // --- UNIFIED INTERACTION LOGIC (Target Glow & Tilt) ---
        const getWidth = (type: string, id?: string) => {
            if (id === 'beaker-water') return 6.9;
            switch (type) {
                case 'mortar': return 17.5;
                case 'beaker': return 15;
                case 'petri-dish': return 12.5;
                case 'funnel': return 12.5;
                case 'dropper': return 2.1;
                case 'reagent-bottle': return 10;
                case 'test-tube': return 3; // Tightened hitbox width (rem)
                case 'litmus-paper': return 0.5;
                default: return 15;
            }
        };

        let bestTarget: ApparatusItem | null = null;
        let minTargetDist = Infinity;
        let bestTargetIsValid = true;

        for (const a of apparatusList) {
            if (a.isStored || a.id === item.id) continue;

            let isTypeMatch = false;
            if (item.type === 'mortar') {
                const hasAttachedFilterPaper = apparatusList.some(p => p.type === 'filter-paper' && p.parentId === a.id);
                isTypeMatch = (a.type === 'funnel' && (a.hasPaper || hasAttachedFilterPaper)) || canReceivePreparedExtract(a);
            }
            else if (item.type === 'funnel') isTypeMatch = a.type === 'beaker';
            else if (item.type === 'filter-paper') isTypeMatch = a.type === 'funnel';
            else if (item.type === 'pestle') isTypeMatch = a.type === 'mortar';
            else if (item.type === 'petri-dish') isTypeMatch = a.type === 'mortar';
            else if (item.type === 'beaker') isTypeMatch = a.type === 'mortar';
            else if (item.type === 'dropper') {
                if (isCleanDropper(item)) {
                    // General dropper only snaps to Empty Beaker and test tubes
                    isTypeMatch = canReceivePreparedExtract(a) || isPreparedExtract(a) || a.type === 'test-tube';
                } else {
                    isTypeMatch = a.type === 'test-tube';
                }
            }
            else if (item.type === 'litmus-paper') isTypeMatch = a.type === 'test-tube';

            if (isTypeMatch) {
                const targetAbsPos = getAbsolutePos(a);
                const itemWidth = getWidth(item.type, item.id);
                const hitboxWidth = getWidth(a.type, a.id);

                // Determine visual width for centering
                let visualWidth = hitboxWidth;
                if (a.type === 'test-tube') visualWidth = 34.5 / 16;
                else if (a.type === 'beaker') visualWidth = 15;
                else if (a.type === 'mortar') visualWidth = 17.5;
                else if (a.type === 'funnel') visualWidth = 12.5;

                const itemCenterX = coordinatedPos.x + (itemWidth / 2);
                let sourcePoint = item.id === 'beaker-water'
                    ? getWashBottleTipPos(coordinatedPos, activeDragRotation || item.rotation || 0)
                    : { x: itemCenterX, y: coordinatedPos.y };
                if (item.type === 'dropper') {
                    sourcePoint = { x: itemCenterX, y: coordinatedPos.y + 6.05 };
                }
                if (item.type === 'litmus-paper') {
                    sourcePoint = { x: itemCenterX, y: coordinatedPos.y + 3.6 };
                }
                const targetCenterX = targetAbsPos.x + (visualWidth / 2);

                let isWithinWidth = sourcePoint.x >= targetCenterX - hitboxWidth / 2 && sourcePoint.x <= targetCenterX + hitboxWidth / 2;
                const verticalDist = sourcePoint.y - targetAbsPos.y;

                let vMin = -15;
                let vMax = 0;
                if (item.type === 'mortar') { vMin = -22; vMax = 4; }
                if (item.type === 'dropper') { vMin = -12; vMax = 2; }
                if (item.type === 'litmus-paper') { vMin = -15; vMax = 5; }
                if (item.type === 'filter-paper') { vMin = -20; vMax = 8; }

                const isDirectHover = over?.id?.toString() === a.id;
                let isWithinHeight = isDirectHover || (verticalDist < vMax && verticalDist > vMin);

                if (item.type === 'dropper' || item.type === 'litmus-paper') {
                    const targetOpening = {
                        x: targetCenterX,
                        y: targetAbsPos.y + (a.type === 'test-tube' ? 0.4 : a.type === 'mortar' ? 2.1 : 0.8)
                    };
                    const touchTolerance = getProbeContactTolerance(item, a);
                    const closeEnough = Math.hypot(sourcePoint.x - targetOpening.x, sourcePoint.y - targetOpening.y) <=
                        touchTolerance;
                    isWithinWidth = closeEnough;
                    isWithinHeight = closeEnough;
                }

                if (item.id === 'beaker-water') {
                    const targetOpening = {
                        x: targetCenterX,
                        y: targetAbsPos.y + (a.type === 'mortar' ? 2.1 : 0.8)
                    };
                    const nozzleIsAimed = isTargetInWashBottleSprayCone(
                        sourcePoint,
                        targetOpening,
                        activeDragRotation || item.rotation || 0,
                        a.type === 'mortar' ? 18 : 16,
                        a.type === 'mortar' ? 6.9 : visualWidth
                    );
                    isWithinWidth = nozzleIsAimed;
                    isWithinHeight = nozzleIsAimed;
                }

                const mortarBeakerPourMatch = item.type === 'mortar' && canReceivePreparedExtract(a)
                    ? getMortarCollectionPourMatch(coordinatedPos, targetAbsPos)
                    : null;
                if (item.type === 'mortar' && canReceivePreparedExtract(a)) {
                    isWithinWidth = mortarBeakerPourMatch !== null;
                    isWithinHeight = mortarBeakerPourMatch !== null;
                }

                const isAllowedByPosition = item.type === 'mortar' && canReceivePreparedExtract(a)
                    ? mortarBeakerPourMatch !== null
                    : (isDirectHover || isWithinWidth);

                if (isAllowedByPosition && isWithinHeight) {
                    let isValid = true;
                    if (item.type === 'filter-paper') isValid = item.foldLevel === 2;
                    if (item.type === 'dropper') {
                        const isAddingIndicator = item.chemicalType === 'indicator' || item.label === 'Hibiscus Extract' || item.hasIndicator;
                        if (a.type === 'test-tube') {
                            isValid = isAddingIndicator || !a.label || a.fullness === 0 || a.label === item.label;
                        }
                    }
                    if (item.type === 'litmus-paper') {
                        isValid = !item.isDipped || a.id === item.lastDippedTubeId;
                    }
                    if (item.type === 'mortar') {
                        isValid = (item.grindLevel || 0) >= 100 && item.fullness > 0;
                    }

                    const dist = mortarBeakerPourMatch ? mortarBeakerPourMatch.perpendicularMiss : Math.abs(itemCenterX - targetCenterX);
                    if (dist < minTargetDist) {
                        minTargetDist = dist;
                        bestTarget = a;
                        bestTargetIsValid = isValid;
                    }
                }
            }
        }
        if (bestTarget) {
            const target = bestTarget;
            const itemWidth = getWidth(item.type, item.id);
            const itemCenterX = coordinatedPos.x + (itemWidth / 2);
            const targetAbsPos = getAbsolutePos(target);

            let visualWidth = getWidth(target.type, target.id);
            if (target.type === 'test-tube') visualWidth = 34.5 / 16;

            // Tilting logic
            if (
                item.id !== 'beaker-water' &&
                item.type !== 'dropper' &&
                item.type !== 'filter-paper' &&
                item.type !== 'funnel' &&
                item.type !== 'pestle' &&
                item.type !== 'litmus-paper'
            ) {
                const mortarBeakerPourMatch = item.type === 'mortar' && canReceivePreparedExtract(target)
                    ? getMortarCollectionPourMatch(coordinatedPos, targetAbsPos)
                    : null;
                const distFromCenter = itemCenterX - (targetAbsPos.x + visualWidth / 2);
                const tiltAmount = mortarBeakerPourMatch?.rotation ?? (distFromCenter < 0 ? 20 : -20);
                setActiveDragRotation(tiltAmount);
            }

            if (!target.isReceiving || target.receivingStatus !== (bestTargetIsValid ? 'valid' : 'invalid')) {
                setReceivingTarget(target.id, bestTargetIsValid ? 'valid' : 'invalid');
            }
            if (!bestTargetIsValid) {
                const reason = item.type === 'filter-paper'
                    ? 'This filter paper must be folded into a cone before it can be placed in the funnel.'
                    : item.type === 'dropper' && target.type === 'test-tube'
                        ? 'This test tube already contains a different solution. Use a clean dropper or choose the matching tube.'
                        : item.type === 'litmus-paper'
                            ? 'This litmus strip has already been used in another test tube.'
                            : item.type === 'mortar'
                                ? 'Grind the petals completely and add water before pouring from the mortar.'
                                : 'This apparatus cannot be used with that target at this stage.';
                reportLabFeedback(reason);
            }
        } else if (!isOverTrash) {
            // Reset all receiving states if no valid target found for the current item
            if (activeDragRotation !== 0 && !(item.id === 'beaker-water' && washBottleTopTiltRef.current)) setActiveDragRotation(0);
            if (apparatusList.some(a => a.isReceiving)) {
                setReceivingTarget();
            }
            if (!item.isStored) setLabFeedback('');
        }
    };


    const handleDragEnd = (event: DragEndEvent) => {
        const { active } = event;
        const item = apparatusList.find(a => a.id === active.id);
        const wasWashBottleTopTilt = item?.id === 'beaker-water' && washBottleTopTiltRef.current;
        setActiveDraggingId(null);
        setActiveDragRotation(0);
        if (stirContactRef.current) {
            clearTimeout(stirContactRef.current.timer);
            stirContactRef.current = null;
        }
        lastDragDeltaRef.current = null;
        grindOscillationRef.current = null;

        if (!item) {
            dragStartPointerRef.current = null;
            shelfDragWorkbenchPosRef.current = null;
            setDragOverlayOffset({ x: 0, y: 0 });
            washBottleTopTiltRef.current = false;
            return;
        }

        const translatedRect = active.rect.current.translated;
        const workspaceRect = workspaceRef.current?.getBoundingClientRect();
        const cabinetRect = cabinetRef.current?.getBoundingClientRect();
        const pointerPoint = lastPointerRef.current;
        const pointerOffset = dragPointerOffsetRef.current;
        const shelfDragWorkbenchPos = shelfDragWorkbenchPosRef.current;
        lastPointerRef.current = null;
        dragPointerOffsetRef.current = null;
        shelfDragWorkbenchPosRef.current = null;

        let finalPos = item.initialPos;
        let newIsStored = item.isStored;
        let finalParentId = item.parentId;
        let finalStorage = item.storage;
        let emptyIntoSink = false;
        let litmusCompanionSnap: { id: string; pos: Position } | null = null;
        let dirtyTubeInSink = false;
        let dirtyMortarInSink = false;
        let cleanMortarAfterRinse = false;
        let sinkPourAnimation = false;
        let autoPickBottle: ApparatusItem | undefined;

        if (translatedRect && workspaceRect) {
            const itemWasStoredOnShelf = item.isStored && !item.parentId;
            const remInPx = getRemInPx();
            const apparatusSize = getApproxApparatusSize(item);
            const usePointerDropPosition = !!(pointerPoint && pointerOffset);
            const pointerBenchDrop = pointerPoint
                ? {
                    x: (pointerPoint.x - workspaceRect.left) / remInPx - apparatusSize.width / 2,
                    y: (pointerPoint.y - workspaceRect.top) / remInPx - apparatusSize.height / 2
                }
                : null;
            const dropLeft = usePointerDropPosition
                ? pointerPoint.x - workspaceRect.left - pointerOffset.x
                : translatedRect.left - workspaceRect.left + (itemWasStoredOnShelf ? dragOverlayOffset.x : 0);
            const dropTop = usePointerDropPosition
                ? pointerPoint.y - workspaceRect.top - pointerOffset.y
                : translatedRect.top - workspaceRect.top + (itemWasStoredOnShelf ? dragOverlayOffset.y : 0);

            const isReagentDropperFromBottle = item.type === 'dropper' &&
                !!item.parentId &&
                apparatusList.some(a => a.id === item.parentId && a.type === 'reagent-bottle');
            if (isReagentDropperFromBottle && !item.hasAutoPickedFromBottle) {
                autoPickBottle = apparatusList.find(a => a.id === item.parentId && a.type === 'reagent-bottle');
            }
            const isProbeOrTubeFromParent = !!item.parentId &&
                (item.type === 'litmus-paper' || item.type === 'test-tube');
            const usePointerCenteredBenchDrop = !!pointerBenchDrop &&
                (itemWasStoredOnShelf || isReagentDropperFromBottle || isProbeOrTubeFromParent);

            finalPos = usePointerCenteredBenchDrop && pointerBenchDrop
                ? clampToWorkbench(item, pointerBenchDrop, containerSize, remInPx)
                : itemWasStoredOnShelf && shelfDragWorkbenchPos
                    ? shelfDragWorkbenchPos
                    : toCoordinatedPos({ x: dropLeft, y: dropTop }, containerSize);

            const itemCenterX = (translatedRect.left + translatedRect.right) / 2;
            const droppedInCabinet = !!(cabinetRect && (
                pointerPoint
                    ? pointerPoint.x >= cabinetRect.left &&
                    pointerPoint.x <= cabinetRect.right &&
                    pointerPoint.y >= cabinetRect.top &&
                    pointerPoint.y <= cabinetRect.bottom
                    : itemCenterX > cabinetRect.left &&
                    translatedRect.left < cabinetRect.right &&
                    translatedRect.bottom > cabinetRect.top &&
                    translatedRect.top < cabinetRect.bottom
            ));
            const getDroppedCabinetStorage = () => {
                if (!cabinetRect) return item.storage;

                const dropX = pointerPoint?.x ?? itemCenterX;
                const dropY = pointerPoint?.y ?? ((translatedRect.top + translatedRect.bottom) / 2);
                const preferredShelf = Math.max(0, Math.min(3, Math.floor(((dropY - cabinetRect.top) / cabinetRect.height) * 4)));
                const preferredSlot = Math.max(1, Math.min(5, Math.floor(((dropX - cabinetRect.left) / cabinetRect.width) * 5) + 1));
                const occupied = new Set(
                    apparatusList
                        .filter(a => a.id !== item.id && a.isStored && !a.parentId && a.storage)
                        .map(a => `${a.storage!.shelfIndex}:${a.storage!.slotOrder}`)
                );

                if (item.isStored && occupied.has(`${preferredShelf}:${preferredSlot}`)) {
                    return item.storage;
                }

                const sameShelfSlots = [preferredSlot, ...[1, 2, 3, 4, 5].filter(slot => slot !== preferredSlot)];

                for (const slot of sameShelfSlots) {
                    if (!occupied.has(`${preferredShelf}:${slot}`)) {
                        return { shelfIndex: preferredShelf, slotOrder: slot };
                    }
                }

                for (let shelfIndex = 0; shelfIndex < 4; shelfIndex++) {
                    for (let slotOrder = 1; slotOrder <= 5; slotOrder++) {
                        if (!occupied.has(`${shelfIndex}:${slotOrder}`)) {
                            return { shelfIndex, slotOrder };
                        }
                    }
                }

                return { shelfIndex: preferredShelf, slotOrder: preferredSlot };
            };

            if (!droppedInCabinet) {
                newIsStored = false;
                finalStorage = undefined;
                finalParentId = undefined;
                finalPos = clampToWorkbench(item, finalPos, containerSize, getRemInPx());
            }
            if (item.type === 'trash-can' && !droppedInCabinet) {
                newIsStored = false;
                finalStorage = undefined;
                finalParentId = undefined;
                finalPos = clampToWorkbench(item, finalPos, containerSize, getRemInPx());
            }

            const rawWorldPos = finalPos;
            const isPouringIntoSink = isBeakerInSinkPourZone(item, rawWorldPos);
            const isPouringTubeIntoSink = isTestTubeInSinkPourZone(item, rawWorldPos);
            const isPouringMortarIntoSink = isMortarInSinkPourZone(item, rawWorldPos);
            const isOverTrash = isDirectlyAboveTrashCan(item, rawWorldPos);

            if (isOverTrash && item.type !== 'trash-can') {
                if (!canUseTrash(item)) {
                    reportLabFeedback('This item is clean and should not be placed in the waste container.');
                    setTrashRefusalOpen(true);
                    setApparatusList(prev => prev.map(a => a.isReceiving ? { ...a, isReceiving: false, receivingStatus: undefined } : a));
                    dragStartPointerRef.current = null;
                    shelfDragWorkbenchPosRef.current = null;
                    setDragOverlayOffset({ x: 0, y: 0 });
                    washBottleTopTiltRef.current = false;
                    return;
                }

                saveToHistory();
                if (canPourResidueIntoTrash(item)) {
                    const trashCan = apparatusList.find(a => a.type === 'trash-can' && !a.isStored);
                    if (trashCan) {
                        triggerPouring(item.id, trashCan.id, -55, 32);
                    }
                    setApparatusList(prev => prev.map(a => {
                        if (a.id === item.id) {
                            return {
                                ...a,
                                initialPos: rawWorldPos,
                                isStored: false,
                                parentId: undefined,
                                storage: undefined,
                                isReceiving: false,
                                receivingStatus: undefined
                            };
                        }
                        return a.isReceiving ? { ...a, isReceiving: false, receivingStatus: undefined } : a;
                    }));
                    dragStartPointerRef.current = null;
                    shelfDragWorkbenchPosRef.current = null;
                    setDragOverlayOffset({ x: 0, y: 0 });
                    washBottleTopTiltRef.current = false;
                    return;
                }

                setApparatusList(prev => prev
                    .filter(a => a.id !== item.id)
                    .map(a => {
                        if (item.type === 'filter-paper' && a.type === 'funnel' && a.id === item.parentId) {
                            return { ...a, hasPaper: false, isReceiving: false, receivingStatus: undefined };
                        }
                        return { ...a, isReceiving: false, receivingStatus: undefined };
                    })
                );
                return;
            }

            if (isPouringIntoSink) {
                emptyIntoSink = true;
                sinkPourAnimation = true;
                newIsStored = false;
                finalParentId = undefined;
                finalPos = rawWorldPos;
            }

            if (isPouringTubeIntoSink) {
                emptyIntoSink = true;
                dirtyTubeInSink = true;
                sinkPourAnimation = true;
                newIsStored = false;
                finalParentId = undefined;
                finalStorage = undefined;
                finalPos = rawWorldPos;
            }

            if (isPouringMortarIntoSink) {
                const isRinseWater = !!item.isDirty && item.label === 'Water' && (item.fullness || 0) > 0;
                emptyIntoSink = true;
                dirtyMortarInSink = !isRinseWater;
                cleanMortarAfterRinse = isRinseWater;
                sinkPourAnimation = true;
                newIsStored = false;
                finalParentId = undefined;
                finalStorage = undefined;
                finalPos = rawWorldPos;
            }

            if (droppedInCabinet) {
                if ((item.type === 'test-tube' || item.type === 'mortar') && item.isDirty) {
                    setDirtyReturnWarning({ item, storage: getDroppedCabinetStorage() });
                    newIsStored = false;
                    finalParentId = undefined;
                    finalStorage = undefined;
                    finalPos = clampToWorkbench(item, rawWorldPos, containerSize, getRemInPx());
                } else if (item.type === 'litmus-paper' || item.type === 'filter-paper') {
                    const isContaminated = (item.type === 'litmus-paper' && item.isDipped) ||
                        (item.type === 'filter-paper' && item.fullness > 0);
                    if (isContaminated) {
                        reportLabFeedback('This material has been used and must be disposed of instead of returned to clean storage.');
                        setIsContaminatedModalVisible(true);
                        setLastDroppedItem(item);
                        newIsStored = false;
                        finalParentId = undefined;
                        finalStorage = undefined;
                        finalPos = clampToWorkbench(item, rawWorldPos, containerSize, getRemInPx());
                    } else {
                        newIsStored = true;
                        finalParentId = undefined;
                        finalStorage = getDroppedCabinetStorage();
                        finalPos = { x: 0, y: 0 };
                    }
                } else {
                    const blockStorage = item.id === 'test-tube-rack-empty-act1' &&
                        apparatusList.some(a => a.parentId === item.id);
                    if (blockStorage) {
                        newIsStored = false;
                        finalParentId = undefined;
                        finalStorage = undefined;
                        finalPos = clampToWorkbench(item, rawWorldPos, containerSize, getRemInPx());
                    } else {
                        newIsStored = true;
                        finalParentId = undefined;
                        finalStorage = getDroppedCabinetStorage();
                        finalPos = { x: 0, y: 0 };
                    }
                }
            } else {
                newIsStored = false;
                finalParentId = undefined;
                finalStorage = undefined;
                finalPos = clampToWorkbench(item, rawWorldPos, containerSize, getRemInPx());
            }

            if (!droppedInCabinet && item.type === 'test-tube') {
                const tubeWidthRem = 34.5 / 16;
                const tubeHeightRem = 7.2;
                const tubeCenterX = rawWorldPos.x + tubeWidthRem / 2;
                const tubeTipY = rawWorldPos.y + Math.min(tubeHeightRem, 1.6);
                const tubeBottomY = rawWorldPos.y + tubeHeightRem;
                let bestRackSnap: { rack: ApparatusItem; slotIndex: number; miss: number } | null = null;

                apparatusList
                    .filter(a =>
                        !a.isStored &&
                        a.type === 'test-tube-rack'
                    )
                    .forEach(rack => {
                        const rackPos = getAbsolutePos(rack);
                        const holeCount = rack.holeCount || 8;
                        const rackWidthPx = (315 / 8) * holeCount + 40;
                        const rackHeightRem = 126 / 16;
                        const rackWidthRem = rackWidthPx / 16;
                        const isOverRack =
                            tubeCenterX >= rackPos.x - 1.4 &&
                            tubeCenterX <= rackPos.x + rackWidthRem + 1.4 &&
                            tubeTipY <= rackPos.y + rackHeightRem + 1.8 &&
                            tubeBottomY >= rackPos.y - 1.2 &&
                            rawWorldPos.y <= rackPos.y + rackHeightRem + 1.2;

                        if (!isOverRack) return;

                        const occupied = new Set(
                            apparatusList
                                .filter(a => a.parentId === rack.id && a.type === 'test-tube' && a.id !== item.id)
                                .map(tube => {
                                    const tubeCenterPercent = tube.initialPos.x + (tubeWidthRem / rackWidthRem) * 50;
                                    let slot = 0;
                                    let minMiss = Infinity;
                                    Array.from({ length: holeCount }).forEach((_, index) => {
                                        const slotPercent = (getHoleX(index, true, holeCount) / rackWidthPx) * 100;
                                        const miss = Math.abs(tubeCenterPercent - slotPercent);
                                        if (miss < minMiss) {
                                            minMiss = miss;
                                            slot = index;
                                        }
                                    });
                                    return slot;
                                })
                        );

                        Array.from({ length: holeCount }).forEach((_, index) => {
                            if (occupied.has(index)) return;
                            const slotXRem = getHoleX(index, true, holeCount) / 16;
                            const miss = Math.abs(tubeCenterX - (rackPos.x + slotXRem));
                            if (miss <= 2.65 && (!bestRackSnap || miss < bestRackSnap.miss)) {
                                bestRackSnap = { rack, slotIndex: index, miss };
                            }
                        });
                    });

                if (bestRackSnap) {
                    const snap: { rack: ApparatusItem; slotIndex: number; miss: number } = bestRackSnap;
                    const rack = snap.rack;
                    const holeCount = rack.holeCount || 8;
                    const rackWidthPx = (315 / 8) * holeCount + 40;
                    const rackWidthRem = rackWidthPx / 16;
                    const slotXRem = getHoleX(snap.slotIndex, true, holeCount) / 16;
                    newIsStored = false;
                    finalStorage = undefined;
                    finalParentId = rack.id;
                    finalPos = {
                        x: ((slotXRem - tubeWidthRem / 2) / rackWidthRem) * 100,
                        y: -2
                    };
                }
            }

            if (!emptyIntoSink && item.type === 'dropper') {
                const originalBottleId = item.id.startsWith('dropper-') ? item.id.replace('dropper-', 'bottle-') : null;
                const originalBottle = originalBottleId
                    ? apparatusList.find(a => a.id === originalBottleId && a.type === 'reagent-bottle')
                    : undefined;

                if (droppedInCabinet && originalBottle) {
                    newIsStored = false;
                    finalStorage = undefined;
                    finalParentId = originalBottle.id;
                    finalPos = REAGENT_DROPPER_BOTTLE_SNAP_POS;
                } else if (!droppedInCabinet) {
                    const dropperTip = { x: rawWorldPos.x + 1.05, y: rawWorldPos.y + 6.05 };
                    const dropperRect = {
                        left: rawWorldPos.x,
                        right: rawWorldPos.x + 2.1,
                        top: rawWorldPos.y,
                        bottom: rawWorldPos.y + 6.3
                    };
                    const closeCandidate = apparatusList
                        .filter(a => {
                            if (a.isStored || a.id === item.id) return false;
                            if (isCleanDropper(item)) return canReceivePreparedExtract(a) || isPreparedExtract(a) || a.type === 'test-tube';
                            return a.type === 'test-tube' || (a.type === 'reagent-bottle' && a.id === originalBottleId);
                        })
                        .map(a => {
                            const targetAbsPos = getAbsolutePos(a);
                            const targetWidth = a.type === 'test-tube'
                                ? 34.5 / 16
                                : a.type === 'mortar'
                                    ? 8.75
                                    : a.type === 'beaker' && (a.id.includes('beaker-collection') || a.label === 'Empty Beaker' || a.label === 'Hibiscus Extract')
                                        ? 5.75
                                        : a.type === 'beaker'
                                            ? 7.5
                                            : REAGENT_BOTTLE_SIZE_REM.width;
                            const targetHeight = a.type === 'reagent-bottle' ? REAGENT_BOTTLE_SIZE_REM.height : 7.5;
                            const targetOpening = {
                                x: targetAbsPos.x + targetWidth / 2,
                                y: targetAbsPos.y + (a.type === 'test-tube' ? 0.4 : a.type === 'mortar' ? 2.1 : a.type === 'reagent-bottle' ? 0.2 : 0.8)
                            };
                            const touchesTubeMouth = a.type === 'test-tube' &&
                                dropperTip.x >= targetAbsPos.x - 1.2 &&
                                dropperTip.x <= targetAbsPos.x + targetWidth + 1.2 &&
                                dropperTip.y >= targetAbsPos.y - 3.0 &&
                                dropperTip.y <= targetAbsPos.y + 8.5;
                            const touchesBottleNeck = a.type === 'reagent-bottle' &&
                                dropperRect.right >= targetAbsPos.x + targetWidth * 0.15 &&
                                dropperRect.left <= targetAbsPos.x + targetWidth * 0.85 &&
                                dropperRect.bottom >= targetAbsPos.y - 0.8 &&
                                dropperRect.top <= targetAbsPos.y + targetHeight * 0.75;
                            const isSmallBeaker = a.type === 'beaker' && (a.id.includes('beaker-collection') || a.label === 'Empty Beaker' || a.label === 'Hibiscus Extract');
                            const beakerHeight = isSmallBeaker ? 5.35 : 7;
                            const liquidDepth = Math.max(0, beakerHeight - 1.2);
                            const liquidSurfaceOffset = a.type === 'beaker' && a.label === 'Hibiscus Extract'
                                ? beakerHeight - ((a.fullness || 0) / 100) * liquidDepth
                                : (isSmallBeaker ? 0.8 : 1);
                            const tipOffsetY = dropperTip.y - targetAbsPos.y;
                            const touchesBeakerLiquid = a.type === 'beaker' &&
                                isCleanDropper(item) &&
                                isPreparedExtract(a) &&
                                dropperTip.x >= targetAbsPos.x - 0.5 &&
                                dropperTip.x <= targetAbsPos.x + targetWidth + 0.5 &&
                                tipOffsetY >= liquidSurfaceOffset - 1.5 &&
                                tipOffsetY <= beakerHeight + 1.5;
                            return {
                                item: a,
                                distance: touchesTubeMouth || touchesBottleNeck || touchesBeakerLiquid ? 0 : Math.hypot(dropperTip.x - targetOpening.x, dropperTip.y - targetOpening.y),
                                touchesTubeMouth,
                                touchesBottleNeck,
                                touchesBeakerLiquid,
                                tipOffsetY
                            };
                        })
                        .filter(candidate => {
                            if (candidate.item.type === 'test-tube' && !candidate.touchesTubeMouth && candidate.distance > 3.5) return false;
                            if (candidate.item.type === 'reagent-bottle' && !candidate.touchesBottleNeck && candidate.distance > 3.0) return false;
                            if (candidate.item.type === 'beaker' && isCleanDropper(item) && isPreparedExtract(candidate.item) && !candidate.touchesBeakerLiquid && candidate.distance > 3.5) return false;
                            if (candidate.distance > 4.5) return false;
                            if (candidate.item.type !== 'test-tube') return true;
                            const isAddingIndicator = item.chemicalType === 'indicator' || item.label === 'Hibiscus Extract' || item.hasIndicator;
                            return isAddingIndicator || !candidate.item.label || candidate.item.fullness === 0 || candidate.item.label === item.label;
                        })
                        .sort((a, b) => a.distance - b.distance)[0];
                    const closeTarget = closeCandidate?.item;

                    if (closeTarget) {
                        newIsStored = false;
                        finalStorage = undefined;
                        finalParentId = closeTarget.id;
                        if (closeTarget.type === 'test-tube') {
                            finalPos = { x: -8, y: -72.5 };
                            // Auto-dispense liquid into the test tube if the dropper has liquid!
                            if ((item.fullness || 0) > 0) {
                                window.setTimeout(() => {
                                    triggerDropperSqueeze(item.id);
                                }, 60);
                            }
                        } else if (closeTarget.type === 'beaker') {
                            const smallBeaker = closeTarget.id.includes('beaker-collection') || closeTarget.label === 'Empty Beaker' || closeTarget.label === 'Hibiscus Extract';
                            const beakerWidth = smallBeaker ? 5.75 : 7.5;
                            const beakerHeight = smallBeaker ? 5.35 : 7;
                            const liquidDepth = Math.max(0, beakerHeight - 1.2);
                            const liquidSurfaceOffset = closeTarget.label === 'Hibiscus Extract'
                                ? beakerHeight - ((closeTarget.fullness || 0) / 100) * liquidDepth
                                : (smallBeaker ? 0.8 : 1);
                            const releaseTipOffset = closeCandidate?.tipOffsetY ?? liquidSurfaceOffset;
                            const targetTipOffset = Math.max(
                                Math.max(0.95, liquidSurfaceOffset),
                                Math.min(beakerHeight - 0.45, releaseTipOffset)
                            );
                            finalPos = {
                                x: (((smallBeaker ? 2.875 : 3.75) - 1.25) / beakerWidth) * 100,
                                y: ((targetTipOffset - 7.2) / beakerHeight) * 100
                            };
                            // Auto-fill clean dropper if empty and dropped into extract beaker
                            if (isCleanDropper(item) && isPreparedExtract(closeTarget) && (item.fullness || 0) === 0) {
                                window.setTimeout(() => {
                                    triggerDropperSqueeze(item.id);
                                }, 60);
                            }
                        } else if (closeTarget.type === 'mortar') {
                            finalPos = { x: ((4.375 - 1.25) / 8.75) * 100, y: ((2.1 - 7.2) / 8.75) * 100 };
                        } else {
                            finalPos = REAGENT_DROPPER_BOTTLE_SNAP_POS;
                        }
                    }
                }
            }

            if (!droppedInCabinet && item.type === 'litmus-paper') {
                const litmusWidth = 0.47625;
                const litmusHeight = 3.6;
                const litmusRect = {
                    left: rawWorldPos.x,
                    right: rawWorldPos.x + litmusWidth,
                    top: rawWorldPos.y,
                    bottom: rawWorldPos.y + litmusHeight
                };
                const closeTube = apparatusList
                    .filter(a => !a.isStored && a.type === 'test-tube')
                    .map(a => {
                        const tubePos = getAbsolutePos(a);
                        const tubeWidth = 34.5 / 16;
                        const tubeHeight = 7.2;
                        const tubeRect = {
                            left: tubePos.x - 0.12,
                            right: tubePos.x + tubeWidth + 0.12,
                            top: tubePos.y - 0.12,
                            bottom: tubePos.y + tubeHeight + 0.12
                        };
                        const touchesTube =
                            litmusRect.right >= tubeRect.left &&
                            litmusRect.left <= tubeRect.right &&
                            litmusRect.bottom >= tubeRect.top &&
                            litmusRect.top <= tubeRect.bottom;
                        const litmusCenter = {
                            x: rawWorldPos.x + litmusWidth / 2,
                            y: rawWorldPos.y + litmusHeight / 2
                        };
                        const tubeCenter = {
                            x: tubePos.x + tubeWidth / 2,
                            y: tubePos.y + tubeHeight / 2
                        };
                        return {
                            item: a,
                            distance: touchesTube ? 0 : Math.hypot(litmusCenter.x - tubeCenter.x, litmusCenter.y - tubeCenter.y),
                            touchesTube
                        };
                    })
                    .filter(candidate => candidate.touchesTube)
                    .sort((a, b) => a.distance - b.distance)[0]?.item;

                if (closeTube) {
                    const tubePos = getAbsolutePos(closeTube);
                    const tubeScaleX = (34.5 / 16) / 100;
                    const tubeScaleY = (150 / 16) / 100;
                    const tubeWidth = 34.5 / 16;
                    const snappedTopY = tubePos.y + 0.4 - litmusHeight / 2;
                    const existingLitmus = apparatusList.filter(a =>
                        a.id !== item.id &&
                        a.type === 'litmus-paper' &&
                        a.parentId === closeTube.id
                    );
                    const slotCenters = existingLitmus.length > 0
                        ? [tubePos.x + tubeWidth * 0.36, tubePos.x + tubeWidth * 0.64]
                        : [tubePos.x + tubeWidth * 0.5];
                    const draggedSlotCenter = slotCenters[Math.min(existingLitmus.length, slotCenters.length - 1)];
                    const snappedTopX = draggedSlotCenter - litmusWidth / 2;
                    if (existingLitmus.length === 1) {
                        litmusCompanionSnap = {
                            id: existingLitmus[0].id,
                            pos: {
                                x: ((slotCenters[0] - litmusWidth / 2) - tubePos.x) / tubeScaleX,
                                y: (snappedTopY - tubePos.y) / tubeScaleY
                            }
                        };
                    }
                    newIsStored = false;
                    finalStorage = undefined;
                    finalParentId = closeTube.id;
                    finalPos = {
                        x: (snappedTopX - tubePos.x) / tubeScaleX,
                        y: (snappedTopY - tubePos.y) / tubeScaleY
                    };
                }
            }

            if (!droppedInCabinet && item.type === 'pestle') {
                const targetMortar = apparatusList.find(a => {
                    if (a.isStored || a.type !== 'mortar') return false;
                    const mortarPos = getAbsolutePos(a);
                    const pestleSize = getApproxApparatusSize(item);
                    const pestleBottomCenter = {
                        x: rawWorldPos.x + pestleSize.width / 2,
                        y: rawWorldPos.y + pestleSize.height
                    };
                    const bowlCenter = {
                        x: mortarPos.x + 4.375,
                        y: mortarPos.y + 3.2
                    };
                    return Math.abs(pestleBottomCenter.x - bowlCenter.x) <= 5.1 &&
                        pestleBottomCenter.y >= mortarPos.y - 1.2 &&
                        pestleBottomCenter.y <= mortarPos.y + 8.2;
                });

                if (targetMortar) {
                    newIsStored = false;
                    finalStorage = undefined;
                    finalParentId = targetMortar.id;
                    finalPos = { x: 35.7, y: -12 };
                }
            }

            // --- PETRI DISH POURING INTO MORTAR (After Drop Snapping) ---
            if (item.type === 'petri-dish' && (item.petalLevel || 0) > 0) {
                const mortar = apparatusList.find(a => {
                    if (a.isStored || a.type !== 'mortar') return false;
                    const targetAbsPos = getAbsolutePos(a);
                    return isDirectlyAboveReceiver(rawWorldPos, 12.5, targetAbsPos, 17.5, -18, 4);
                });

                if (mortar) {
                    triggerPouring(item.id, mortar.id, -60);
                    finalParentId = undefined;
                    finalPos = rawWorldPos;
                    newIsStored = false;
                } else if (item.parentId) {
                    finalParentId = undefined;
                    newIsStored = false;
                    finalPos = rawWorldPos;
                }
            }

            // --- BEAKER POURING INTO MORTAR ---
            if (!emptyIntoSink && item.type === 'beaker' && item.fullness > 0 && !isPreparedExtract(item) && item.id !== 'beaker-water') {
                const mortar = apparatusList.find(a => {
                    if (a.isStored || a.type !== 'mortar') return false;
                    const targetAbsPos = getAbsolutePos(a);
                    return isDirectlyAboveReceiver(rawWorldPos, 15, targetAbsPos, 17.5, -22, 4);
                });

                if (mortar) {
                    triggerPouring(item.id, mortar.id, -45);
                    finalParentId = undefined;
                    finalPos = rawWorldPos;
                    newIsStored = false;
                } else if (item.parentId) {
                    finalParentId = undefined;
                    newIsStored = false;
                    finalPos = rawWorldPos;
                }
            }

            // --- MORTAR POURING INTO Empty Beaker ---
            if (!emptyIntoSink && item.type === 'mortar' && (item.grindLevel || 0) >= 100) {
                const glowingPreparedFunnel = apparatusList.find(a =>
                    a.type === 'funnel' &&
                    a.isReceiving &&
                    a.receivingStatus === 'valid' &&
                    (a.hasPaper || apparatusList.some(p => p.type === 'filter-paper' && p.parentId === a.id))
                );
                const preparedFunnel = glowingPreparedFunnel || apparatusList.find(a => {
                    if (a.isStored || a.type !== 'funnel') return false;
                    const hasAttachedFilterPaper = apparatusList.some(p => p.type === 'filter-paper' && p.parentId === a.id);
                    if (!a.hasPaper && !hasAttachedFilterPaper) return false;
                    const targetAbsPos = getAbsolutePos(a);
                    return isDirectlyAboveReceiver(rawWorldPos, 17.5, targetAbsPos, 12.5, -20, 5);
                });

                if (preparedFunnel) {
                    const targetAbsPos = getAbsolutePos(preparedFunnel);
                    const sourceCenterX = rawWorldPos.x + 8.75;
                    const targetCenterX = targetAbsPos.x + 6.25;
                    triggerPouring(item.id, preparedFunnel.id, sourceCenterX < targetCenterX ? 55 : -55, 30);
                    finalParentId = undefined;
                    finalPos = rawWorldPos;
                    newIsStored = false;
                } else {
                    let mortarPourMatch: MortarCollectionPourMatch | null = null;
                    let collectionBeaker: ApparatusItem | null = null;
                    for (const a of apparatusList) {
                        if (!canReceivePreparedExtract(a)) continue;
                        const targetAbsPos = getAbsolutePos(a);
                        const match = getMortarCollectionPourMatch(rawWorldPos, targetAbsPos);
                        if (match) {
                            mortarPourMatch = match;
                            collectionBeaker = a;
                            break;
                        }
                    }

                    if (collectionBeaker && mortarPourMatch !== null) {
                        triggerPouring(
                            item.id,
                            collectionBeaker.id,
                            mortarPourMatch.rotation,
                            getStreamDistanceToPoint(mortarPourMatch.point, mortarPourMatch.targetPoint)
                        );
                        finalParentId = undefined;
                        finalPos = rawWorldPos;
                        newIsStored = false;
                    } else if (item.parentId) {
                        finalParentId = undefined;
                        newIsStored = false;
                        finalPos = rawWorldPos;
                    }
                }
            }

            // Final Single Update
            setApparatusList(prev => {
                // Recursive helper to find all descendants of the dragged item
                const getDescendants = (parentId: string): string[] => {
                    const children = prev.filter(a => a.parentId === parentId);
                    return children.reduce((acc, child) => [...acc, child.id, ...getDescendants(child.id)], [] as string[]);
                };
                const descendantIds = getDescendants(item.id);

                return prev.map(a => {
                    const isDraggedItem = a.id === item.id;
                    const isDescendant = descendantIds.includes(a.id);
                    const isLitmusCompanion = litmusCompanionSnap?.id === a.id;
                    const shouldAutoPickDraggedDropper = isDraggedItem && !!autoPickBottle && !droppedInCabinet && !emptyIntoSink;
                    const autoPickSource = shouldAutoPickDraggedDropper ? autoPickBottle : undefined;

                    if (isDraggedItem || isDescendant) {
                        // Reset rotation when removed from booklet and placed in workspace (only for the dragged item)
                        const rotation = isDraggedItem && a.type === 'litmus-paper'
                            ? 0
                            : isDraggedItem && a.id === 'beaker-water' && newIsStored
                                ? 0
                                : isDraggedItem && a.id === 'beaker-water' && wasWashBottleTopTilt
                                    ? -24
                                    : a.rotation;
                        const sinkRotation = a.type === 'mortar' ? -45 : a.type === 'beaker' ? -35 : -38;
                        const sinkTargetDistance = a.type === 'beaker' ? 48 : 36;
                        const emptiedBeakerLabel = a.type === 'beaker' && (isCollectionStyleBeaker(a) || a.label === 'Water')
                            ? 'Empty Beaker'
                            : undefined;

                        return {
                            ...a,
                            initialPos: isDraggedItem ? finalPos : a.initialPos,
                            fullness: autoPickSource ? 60 : isDraggedItem && emptyIntoSink ? 0 : a.fullness,
                            chemicalType: autoPickSource ? autoPickSource.chemicalType : isDraggedItem && emptyIntoSink ? undefined : a.chemicalType,
                            label: autoPickSource ? autoPickSource.label : isDraggedItem && emptyIntoSink ? emptiedBeakerLabel : a.label,
                            hasAutoPickedFromBottle: autoPickSource ? true : a.hasAutoPickedFromBottle,
                            hasIndicator: isDraggedItem && emptyIntoSink && a.type === 'test-tube' ? false : a.hasIndicator,
                            hasPetalResidue: isDraggedItem && a.type === 'pestle' && newIsStored ? false : a.hasPetalResidue,
                            grindLevel: isDraggedItem && (dirtyMortarInSink || cleanMortarAfterRinse) ? 0 : a.grindLevel,
                            petalLevel: isDraggedItem && (dirtyMortarInSink || cleanMortarAfterRinse) ? 0 : a.petalLevel,
                            isDirty: isDraggedItem && dirtyTubeInSink ? true : isDraggedItem && dirtyMortarInSink ? true : isDraggedItem && cleanMortarAfterRinse ? false : a.isDirty,
                            isStored: newIsStored,
                            parentId: isDraggedItem ? finalParentId : a.parentId,
                            storage: isDraggedItem ? finalStorage : a.storage,
                            rotation: isDraggedItem && sinkPourAnimation ? sinkRotation : rotation,
                            pouringProgress: isDraggedItem && a.id === 'beaker-water' && newIsStored ? 0 : isDraggedItem && sinkPourAnimation ? 1 : a.pouringProgress,
                            targetDistance: isDraggedItem && a.id === 'beaker-water' && newIsStored ? undefined : isDraggedItem && sinkPourAnimation ? sinkTargetDistance : a.targetDistance,
                            streamAngle: isDraggedItem && a.id === 'beaker-water' && newIsStored ? 0 : a.streamAngle,
                            isSqueezed: isDraggedItem && a.id === 'beaker-water' && newIsStored ? false : isDraggedItem && sinkPourAnimation && a.type === 'dropper' ? true : a.isSqueezed,
                            isOverflowing: false,
                            isFillingFromFaucet: false,
                            isAggressiveOverflowing: false,
                            faucetFillElapsedMs: undefined,
                            isReceiving: false
                        };
                    }

                    if (isLitmusCompanion && litmusCompanionSnap) {
                        return {
                            ...a,
                            initialPos: litmusCompanionSnap.pos,
                            rotation: 0,
                            isReceiving: false
                        };
                    }

                    // Decrement booklet count if this strip was just removed from it
                    if (item.type === 'litmus-paper' && item.parentId && !finalParentId && a.id === item.parentId) {
                        return { ...a, fullness: Math.max(0, (a.fullness || 0) - 1) };
                    }

                    if (item.type === 'filter-paper' && a.type === 'funnel' && (a.id === item.parentId || a.id === finalParentId)) {
                        return { ...a, hasPaper: a.id === finalParentId, isReceiving: false };
                    }

                    return { ...a, isReceiving: false };
                });
            });
            saveToHistory();

            if (item.type === 'litmus-paper' && !newIsStored) {
                triggerLitmusDip(item.id);
            }
            if (sinkPourAnimation) {
                window.setTimeout(() => {
                    setApparatusList(prev => prev.map(a =>
                        a.id === item.id
                            ? { ...a, rotation: 0, pouringProgress: 0, targetDistance: undefined, isSqueezed: false }
                            : a
                    ));
                }, 700);
            }
            dragStartPointerRef.current = null;
            shelfDragWorkbenchPosRef.current = null;
            setDragOverlayOffset({ x: 0, y: 0 });
            washBottleTopTiltRef.current = false;
        }
        dragStartPointerRef.current = null;
        shelfDragWorkbenchPosRef.current = null;
        setDragOverlayOffset({ x: 0, y: 0 });
        washBottleTopTiltRef.current = false;
    };

    // Keyboard Shortcuts
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.ctrlKey && e.key === 'z') { e.preventDefault(); handleUndo(); }
            else if (e.ctrlKey && e.key === 'y') { e.preventDefault(); handleRedo(); }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [handleUndo, handleRedo]);

    const activeItem = activeDraggingId ? apparatusList.find(a => a.id === activeDraggingId) : null;
    const activeOverlayItem = activeItem?.isStored && !activeItem.parentId
        ? { ...activeItem, isStored: false, storage: undefined }
        : activeItem;
    const activeProcedure = LAB_ACTIVITIES[activeActivity];
    const stepsProgress = activeProcedure.steps.map((_, index) =>
        activitySteps[activeActivity].completed.includes(index + 1)
    );
    const handleNextActivity = activeActivity === 'Activity 1'
        ? () => handleActivityChange('Activity 2')
        : activeActivity === 'Activity 2'
            ? () => handleActivityChange('Activity 3')
            : activeActivity === 'Activity 3'
                ? () => handleActivityChange('Activity 4')
                : undefined;
    const handlePreviousActivity = activeActivity === 'Activity 2'
        ? () => handleActivityChange('Activity 1')
        : activeActivity === 'Activity 3'
            ? () => handleActivityChange('Activity 2')
            : activeActivity === 'Activity 4'
                ? () => handleActivityChange('Activity 3')
                : undefined;
    const activityOptions: Array<{ id: ActivityId, label: string }> = [
        { id: 'Activity 1', label: '1. PREPARATION OF PLANT EXTRACT AS AN INDICATOR' },
        { id: 'Activity 2', label: '2. USE OF PLANT EXTRACT AS AN INDICATOR' },
        { id: 'Activity 3', label: '3. CLASSIFICATION OF HOUSEHOLD SOLUTIONS USING PLANT EXTRACT' },
        { id: 'Activity 4', label: '4. USE OF LITMUS PAPER AS AN INDICATOR' },
    ];

    return (
        <DndContext
            sensors={sensors}
            onDragStart={handleDragStart}
            onDragMove={handleDragMove}
            onDragEnd={handleDragEnd}
            measuring={{ droppable: { strategy: MeasuringStrategy.Always } }}
            modifiers={[
                (args) => {
                    const { transform, active } = args;
                    if (!active) return transform;
                    const item = apparatusList.find(a => a.id === active.id);
                    if (item?.type === 'pestle' && item.parentId) {
                        const mortar = apparatusList.find(a => a.id === item.parentId);
                        if (mortar) {
                            const isGrinding = (mortar.petalLevel || 0) > 0 && (mortar.grindLevel || 0) < 100;
                            return {
                                ...transform,
                                x: isGrinding ? Math.max(-8, Math.min(8, transform.x)) : transform.x,
                                y: isGrinding ? Math.max(-4, Math.min(4, transform.y)) : transform.y,
                            };
                        }
                    }
                    return transform;
                }
            ]}
        >
            <div className={`lab-shell flex h-screen w-screen overflow-hidden bg-[#fdfaf0] text-slate-100 font-sans ${accessibilityMode ? 'accessibility-mode' : ''}`}>
                <ProcedurePanel
                    activity={activeProcedure}
                    stepsProgress={stepsProgress}
                    activeStep={activitySteps[activeActivity].active}
                    readingStep={voiceReadingStep}
                    panelState={procedurePanelState}
                    setPanelState={setActiveProcedurePanelState}
                    onNextActivity={handleNextActivity}
                    onPreviousActivity={handlePreviousActivity}
                />
                <div className="lab-main flex min-w-0 flex-1 flex-col overflow-hidden">
                    <nav className="lab-nav relative z-[4000] h-[4.75rem] flex-shrink-0 overflow-visible bg-[#fdfaf0] shadow-[inset_0_-0.35rem_0.8rem_rgba(120,113,108,0.08)]">
                        <div className="lab-nav-tiles absolute bottom-0 left-0 top-0 right-[clamp(18.75rem,30vw,28.125rem)] overflow-hidden border-b border-[#d8d2c8]">
                            <TileWall viewBoxHeight={76} />
                        </div>
                        <div className="lab-nav-inner relative z-10 flex h-full items-center justify-between">
                            <WorkbenchControls
                                activeActivity={activeActivity}
                                onUndo={handleUndo}
                                onRedo={handleRedo}
                                onReset={handleReset}
                                accessibilityMode={accessibilityMode}
                                onToggleAccessibilityMode={() => setAccessibilityMode(current => !current)}
                                canUndo={history.length > 0}
                                canRedo={future.length > 0}
                                apparatusList={apparatusList}
                                tableData={Object.fromEntries(
                                    Object.entries(tableData[activeActivity]).filter(([label, data]) => {
                                        const hasData = data.redLitmus || data.blueLitmus || data.classification || data.hibiscusIndicator;
                                        const isInTube = apparatusList.some(a =>
                                            a.type === 'test-tube' && a.label === label && a.fullness > 0
                                        );
                                        return hasData || isInTube;
                                    })
                                )}
                                onTableChange={handleTableChange}
                            />
                            {labFeedback && (
                                <div
                                    className="lab-feedback absolute left-2 top-[4.5rem] z-[200] max-w-[min(32rem,calc(100%-1rem))] rounded-md border-2 border-red-700 bg-white px-3 py-2 text-sm font-bold leading-tight text-red-800 shadow-lg"
                                    role="alert"
                                >
                                    {labFeedback}
                                </div>
                            )}
                            <div className="activity-select-panel ml-auto flex h-full w-[clamp(18.75rem,30vw,28.125rem)] items-center justify-end border-l border-[#8d5d17] bg-[#B6771D] px-4 shadow-[inset_0_-4px_8px_rgba(0,0,0,0.18)]">
                                <div className="relative w-[26rem] max-w-full">
                                    <button
                                        type="button"
                                        onClick={() => setActivityMenuOpen(open => !open)}
                                        className="flex min-h-14 w-full items-center justify-between gap-2 rounded-md border border-slate-300 bg-white px-4 text-left shadow-md transition-colors hover:bg-slate-50"
                                        aria-haspopup="menu"
                                        aria-expanded={activityMenuOpen}
                                    >
                                        <span className="min-w-0 text-sm font-black text-slate-800 uppercase tracking-tighter leading-tight">
                                            ACTIVITIES
                                        </span>
                                        <ChevronDown size={16} className={'shrink-0 text-slate-500 transition-transform ' + (activityMenuOpen ? 'rotate-180' : '')} />
                                    </button>
                                    {activityMenuOpen && (
                                        <div className="absolute right-0 top-[calc(100%+0.35rem)] z-[5000] w-full overflow-hidden rounded-lg border border-slate-200 bg-white py-2 text-slate-800 shadow-2xl" role="menu">
                                            {/* <div className="border-b border-slate-100 px-4 pb-2 text-xs font-black uppercase leading-tight tracking-wider text-slate-500">
                                                ACTIVITIES
                                            </div> */}
                                            {activityOptions.map(option => (
                                                <button
                                                    key={option.id}
                                                    type="button"
                                                    role="menuitem"
                                                    onClick={() => handleActivityChange(option.id)}
                                                    className={`block w-full px-4 py-3 text-left text-sm font-black uppercase tracking-tighter transition-colors hover:bg-orange-50 ${activeActivity === option.id ? 'bg-orange-50 text-orange-700' : 'text-slate-700'
                                                        }`}
                                                >
                                                    {option.label}
                                                </button>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    </nav>
                    <div className="lab-stage flex-1 flex overflow-hidden p-0 relative">
                        <div className="lab-workspace-row flex-1 flex overflow-hidden relative bg-white">

                            <>
                                <div className="lab-bench flex-1 relative bg-slate-950">
                                    <ChemistryCanvas
                                        activeActivity={activeActivity}
                                        workspaceRef={workspaceRef}
                                        apparatusList={apparatusList}
                                        containerSize={containerSize}
                                        fromCoordinatedPos={fromCoordinatedPos}
                                        toCoordinatedPos={toCoordinatedPos}
                                        onPositionChange={handlePositionChange}
                                        setApparatusList={setApparatusList}
                                        triggerDropperSqueeze={triggerDropperSqueeze}
                                        triggerLitmusDip={triggerLitmusDip}
                                        triggerTearLitmus={triggerTearLitmus}
                                        triggerFoldFilterPaper={triggerFoldFilterPaper}
                                        triggerWashBottleSqueeze={triggerWashBottleSqueeze}
                                        triggerWashBottleTilt={triggerWashBottleTilt}
                                        triggerBeakerTapFill={ignoreBeakerTapFill}

                                        activeDraggingId={activeDraggingId}
                                        activeDragRotation={activeDragRotation}
                                        setActiveDraggingId={setActiveDraggingId}
                                        getAbsolutePos={getAbsolutePos}
                                    />
                                </div>
                                <div ref={cabinetRef} className="lab-cabinet w-[clamp(18.75rem,30vw,28.125rem)] flex-none border-l border-white/5 bg-slate-950">
                                    <Cabinet
                                        key={activeActivity}
                                        apparatusList={apparatusList}
                                        activeActivity={activeActivity}
                                        fromCoordinatedPos={fromCoordinatedPos}
                                        toCoordinatedPos={toCoordinatedPos}
                                        onPositionChange={handlePositionChange}
                                        triggerDropperSqueeze={triggerDropperSqueeze}
                                        triggerLitmusDip={triggerLitmusDip}
                                        triggerTearLitmus={triggerTearLitmus}
                                        triggerFoldFilterPaper={triggerFoldFilterPaper}
                                        triggerWashBottleSqueeze={triggerWashBottleSqueeze}
                                        triggerWashBottleTilt={triggerWashBottleTilt}
                                        triggerBeakerTapFill={ignoreBeakerTapFill}

                                        activeDraggingId={activeDraggingId}
                                        setActiveDraggingId={setActiveDraggingId}
                                    />
                                </div>
                            </>
                        </div>
                    </div>
                </div>
            </div>
            <VoiceAssistant
                activeActivity={activeActivity}
                activity={activeProcedure}
                activeStep={activitySteps[activeActivity].active}
                completedSteps={activitySteps[activeActivity].completed}
                apparatusList={apparatusList}
                labFeedback={labFeedback}
                workspaceRef={workspaceRef}
                cabinetRef={cabinetRef}
                onUndo={handleUndo}
                onRedo={handleRedo}
                onReset={handleReset}
                onActivityChange={handleActivityChange}
                onTableChange={handleTableChange}
                onReadingStepChange={setVoiceReadingStep}
            />
            <DragOverlay dropAnimation={null}>
                {activeOverlayItem && (
                    <div style={{
                        transform: `translate(${dragOverlayOffset.x}px, ${dragOverlayOffset.y}px) rotate(${activeDragRotation}deg)`,
                        transformOrigin: 'center center'
                    }}>
                        <RecursiveApparatus
                            item={activeOverlayItem}
                            apparatusList={apparatusList}
                            activeActivity={activeActivity}
                            containerSize={
                                activeOverlayItem.type === 'test-tube-rack'
                                    ? { width: 315, height: 126 }
                                    : activeOverlayItem.type === 'ph-scale'
                                        ? { width: 420, height: 180 }
                                        : activeOverlayItem.type === 'petri-dish'
                                            ? { width: 100, height: 40 }
                                            : activeOverlayItem.type === 'beaker'
                                                ? { width: 120, height: 140 }
                                                : activeOverlayItem.type === 'reagent-bottle'
                                                    ? { width: 80, height: 120 }
                                                    : { width: 120, height: 120 }
                            }
                            fromCoordinatedPos={fromCoordinatedPos}
                            toCoordinatedPos={toCoordinatedPos}
                            onPositionChange={handlePositionChange}
                            triggerDropperSqueeze={triggerDropperSqueeze}
                            triggerLitmusDip={triggerLitmusDip}
                            triggerTearLitmus={triggerTearLitmus}
                            triggerFoldFilterPaper={triggerFoldFilterPaper}
                            triggerWashBottleSqueeze={triggerWashBottleSqueeze}
                            triggerWashBottleTilt={triggerWashBottleTilt}
                            triggerBeakerTapFill={ignoreBeakerTapFill}

                            activeDraggingId={activeOverlayItem.id}
                            setActiveDraggingId={setActiveDraggingId}
                            isOverlay={true}
                        />
                    </div>
                )}
            </DragOverlay>

            {resetConfirmOpen && (
                <div className="fixed inset-0 z-[5000] flex items-center justify-center bg-slate-950/55 p-4" role="dialog" aria-modal="true" aria-labelledby="reset-title">
                    <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-slate-800 shadow-2xl">
                        <div className="flex items-center gap-3 text-amber-600">
                            <AlertTriangle size={22} />
                            <h2 id="reset-title" className="text-lg font-black">Reset Laboratory</h2>
                        </div>
                        <p className="mt-4 text-sm leading-6 text-slate-600">
                            Are you sure you want to reset the entire lab? All currently placed apparatus will be returned to the cabinet.
                        </p>
                        <div className="mt-6 flex justify-end gap-3">
                            <button type="button" onClick={() => setResetConfirmOpen(false)} className="rounded-lg border border-slate-300 bg-white px-4 py-2 font-bold text-slate-700 hover:bg-slate-50">
                                Cancel
                            </button>
                            <button type="button" onClick={confirmReset} className="brand-button rounded-lg border px-4 py-2 font-bold">
                                Reset Lab
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {isContaminatedModalVisible && (
                <div className="fixed inset-0 z-[5000] flex items-center justify-center bg-slate-950/55 p-4" role="dialog" aria-modal="true" aria-labelledby="contaminated-title">
                    <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-slate-800 shadow-2xl">
                        <div className="flex items-center gap-3 text-red-600">
                            <AlertTriangle size={22} />
                            <h2 id="contaminated-title" className="text-lg font-black">Contaminated Material Warning</h2>
                        </div>
                        <p className="mt-4 text-sm leading-6 text-slate-600">
                            This item has been used and cannot be returned to clean storage.
                        </p>
                        <p className="mt-2 text-sm font-semibold text-slate-800">
                            Please dispose of contaminated materials in the biohazard trash can.
                        </p>
                        <div className="mt-6 flex justify-end gap-3">
                            <button type="button" onClick={() => setIsContaminatedModalVisible(false)} className="rounded-lg border border-slate-300 bg-white px-4 py-2 font-bold text-slate-700 hover:bg-slate-50">
                                Keep on Workbench
                            </button>
                            <button
                                type="button"
                                className="brand-button rounded-lg border px-4 py-2 font-bold"
                                onClick={() => {
                                    if (lastDroppedItem) {
                                        setApparatusList(prev => prev.filter(a => a.id !== lastDroppedItem.id));
                                        saveToHistory();
                                    }
                                    setIsContaminatedModalVisible(false);
                                }}
                            >
                                Dispose in Trash
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {pendingMixDropperId && (
                <div className="fixed inset-0 z-[5000] flex items-center justify-center bg-slate-950/55 p-4" role="dialog" aria-modal="true" aria-labelledby="mix-warning-title">
                    <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-slate-800 shadow-2xl">
                        <div className="flex items-center gap-3 text-amber-600">
                            <AlertTriangle size={22} />
                            <h2 id="mix-warning-title" className="text-lg font-black">Mixing Warning</h2>
                        </div>
                        <p className="mt-4 text-sm font-semibold leading-6 text-slate-700">
                            You are trying to mix different household solutions, this might alter the expected results.
                        </p>
                        <div className="mt-6 flex justify-end gap-3">
                            <button
                                type="button"
                                onClick={() => setPendingMixDropperId(null)}
                                className="rounded-lg border border-slate-300 bg-white px-4 py-2 font-bold text-slate-700 hover:bg-slate-50"
                            >
                                CANCEL
                            </button>
                            <button
                                type="button"
                                className="brand-button rounded-lg border px-4 py-2 font-bold"
                                onClick={() => {
                                    const dropperId = pendingMixDropperId;
                                    setPendingMixDropperId(null);
                                    performDropperSqueeze(dropperId);
                                }}
                            >
                                MIX
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {dirtyReturnWarning && (
                <div className="fixed inset-0 z-[5000] flex items-center justify-center bg-slate-950/55 p-4" role="dialog" aria-modal="true" aria-labelledby="dirty-return-title">
                    <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-slate-800 shadow-2xl">
                        <div className="flex items-center gap-3 text-amber-600">
                            <AlertTriangle size={22} />
                            <h2 id="dirty-return-title" className="text-lg font-black">Cleaning Required</h2>
                        </div>
                        <p className="mt-4 text-sm font-semibold leading-6 text-slate-700">
                            This item is not clean kindly run throught the tap water to clean and return.
                        </p>
                        <div className="mt-6 flex justify-end gap-3">
                            <button
                                type="button"
                                onClick={() => setDirtyReturnWarning(null)}
                                className="rounded-lg border border-slate-300 bg-white px-4 py-2 font-bold text-slate-700 hover:bg-slate-50"
                            >
                                OKAY
                            </button>
                            <button
                                type="button"
                                className="brand-button rounded-lg border px-4 py-2 font-bold"
                                onClick={() => {
                                    const pending = dirtyReturnWarning;
                                    setApparatusList(prev => prev.map(a =>
                                        a.id === pending.item.id
                                            ? {
                                                ...a,
                                                isStored: true,
                                                parentId: undefined,
                                                storage: pending.storage,
                                                initialPos: { x: 0, y: 0 },
                                                isReceiving: false,
                                                receivingStatus: undefined
                                            }
                                            : a
                                    ));
                                    saveToHistory();
                                    setDirtyReturnWarning(null);
                                }}
                            >
                                RETURN AS IS
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {trashRefusalOpen && (
                <div className="fixed inset-0 z-[5000] flex items-center justify-center bg-slate-950/55 p-4" role="dialog" aria-modal="true" aria-labelledby="trash-refusal-title">
                    <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-slate-800 shadow-2xl">
                        <div className="flex items-center gap-3 text-amber-600">
                            <AlertTriangle size={22} />
                            <h2 id="trash-refusal-title" className="text-lg font-black">Warning</h2>
                        </div>
                        <p className="mt-4 text-sm font-semibold leading-6 text-slate-700">
                            This item is still in good shape and should NOT be dumped into the trash can.
                        </p>
                        <div className="mt-6 flex justify-end">
                            <button type="button" onClick={() => setTrashRefusalOpen(false)} className="brand-button rounded-lg border px-4 py-2 font-bold">
                                OK
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </DndContext>
    );
};

export default Layout;
