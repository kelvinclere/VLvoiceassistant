export interface Position {
    x: number; // Measurement in 'rem' units (0 to 50 for workspace)
    y: number; // Measurement in 'rem' units (0 to 50 for workspace)
}

export type ApparatusType =
    | "reagent-bottle"
    | "glass-rod"
    | "cabinet"
    | "test-tube"
    | "test-tube-rack"
    | "litmus-paper"
    | "dropper"
    | "litmus-booklet"
    | "trash-can"
    | "mortar"
    | "pestle"
    | "hibiscus-petals"
    | "petri-dish"
    | "funnel"
    | "filter-paper"
    | "beaker"
    | "ph-meter"
    | "ph-scale"
    | "glassware"; // Added for safety goggles/accessories

export interface ApparatusItem {
    id: string;
    type: ApparatusType;
    initialPos: Position;
    fullness: number; // 0 to 100
    grindLevel?: number; // For mortar/pestle extraction
    label?: string;
    isStored: boolean;
    storage?: {
        shelfIndex: number;
        slotOrder: number;
    };
    rotation?: number;
    isReceiving?: boolean;
    pouringProgress?: number;
    targetDistance?: number;
    streamAngle?: number;
    streamPath?: Position[] | null;
    clippingPath?: Position[] | null;
    // Specific properties for new apparatus
    isSqueezed?: boolean;
    contentLabel?: string;
    stirredTubes?: string[];
    isInfinity?: boolean;
    parentId?: string; // If set, this item is a child of another (e.g. soap in beaker)
    hasDropper?: boolean; // For reagent bottles
    // Acid-Base Lab Properties
    ph?: number;
    chemicalType?: 'acid' | 'base' | 'neutral' | 'indicator';
    litmusColor?: 'red' | 'blue' | 'original-red' | 'original-blue';
    originalLitmusColor?: 'red' | 'blue';
    isDipped?: boolean;
    receivingStatus?: 'valid' | 'invalid';
    lastDippedTubeId?: string;
    petalLevel?: number; // 0 to 100
    hasPetalResidue?: boolean;
    hasPaper?: boolean; // For funnel
    holeCount?: number; // For test tube rack
    tooltip?: string;
    receivingSlotIndex?: number; // For glowing hole indicator
    hasIndicator?: boolean;
    foldLevel?: number; // 0: Flat, 1: Semi-folded, 2: Cone
    agitationLevel?: number; // 0 to 100
    isOverflowing?: boolean;
    isFillingFromFaucet?: boolean;
    isAggressiveOverflowing?: boolean;
    faucetFillElapsedMs?: number;
    isDirty?: boolean;
    hasAutoPickedFromBottle?: boolean;
}

export interface HouseholdSample {
    label: string;
    type: 'acid' | 'base' | 'neutral' | 'indicator';
}

export interface WorkbenchMetrics {
    bWidth: number;
    bHeight: number;
    sh: number;
    iw: number;
    ih: number;
}
