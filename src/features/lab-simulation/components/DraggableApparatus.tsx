import React, { useMemo, useRef } from 'react';

import type { ApparatusItem, Position } from '../../../shared/types/lab';
import ReagentBottle from '../../apparatus/components/ReagentBottle';
import Dropper from '../../apparatus/components/Dropper';
import LitmusBooklet from '../../apparatus/components/LitmusBooklet';
import GlassRod from '../../apparatus/components/GlassRod';
import TestTube from '../../apparatus/components/TestTube';
import TestTubeRack from '../../apparatus/components/TestTubeRack';
import LitmusPaper from '../../apparatus/components/LitmusPaper';
import TrashCan from '../../apparatus/components/TrashCan';

// Activity 1 Components
import Mortar from '../../apparatus/components/Mortar';
import Pestle from '../../apparatus/components/Pestle';
import Beaker from '../../apparatus/components/Beaker';
import WashBottle from '../../apparatus/components/WashBottle';
import HibiscusPetals from '../../apparatus/components/Hibiscus';
import PetriDish from '../../apparatus/components/PetriDish';
import Funnel from '../../apparatus/components/Funnel';
import FilterPaper from '../../apparatus/components/FilterPaper';
import PHMeter from '../../apparatus/components/PHMeter';
import PHScale from '../../apparatus/components/PHScale';
import { useDraggable, useDroppable } from '@dnd-kit/core';
import { CSS } from '@dnd-kit/utilities';

interface DraggableApparatusProps {
    item: ApparatusItem;
    apparatusList: ApparatusItem[];
    activeActivity?: 'Activity 1' | 'Activity 2' | 'Activity 3' | 'Activity 4';
    containerSize: { width: number, height: number };
    fromCoordinatedPos: (pos: Position, size: { width: number, height: number }) => Position;
    toCoordinatedPos: (pos: Position, size: { width: number, height: number }) => Position;
    onPositionChange: (id: string, pos: Position, attachedId: string | null, isFinal: boolean) => void;
    triggerDropperSqueeze: (dropperId: string) => void;
    triggerLitmusDip: (litmusId: string) => void;
    triggerTearLitmus: (bookletId: string) => void;
    triggerFoldFilterPaper: (paperId: string) => void;
    triggerWashBottleSqueeze: (washBottleId: string, shouldSqueeze?: boolean) => void;
    triggerWashBottleTilt: (washBottleId: string, rotation?: number) => void;
    triggerBeakerTapFill: (beakerId: string) => void;

    isDraggingActive: boolean;
    isParentDragging?: boolean;
    activeDragRotation?: number;
    setActiveDraggingId?: (id: string | null) => void;

    isCabinetPlacement?: boolean;
    displayLabel?: string;
    isOverlay?: boolean;
    isReceiving?: boolean;
    receivingStatus?: 'valid' | 'invalid';
    pouringProgress?: number;
    children?: React.ReactNode;
    mortarPart?: 'back' | 'front' | 'both';
}
export interface ApparatusVisualsProps {
    item: ApparatusItem;
    apparatusList: ApparatusItem[];
    triggerDropperSqueeze: (dropperId: string) => void;
    triggerLitmusDip: (litmusId: string) => void;
    triggerTearLitmus: (bookletId: string) => void;
    triggerFoldFilterPaper: (paperId: string) => void;
    triggerWashBottleSqueeze: (washBottleId: string, shouldSqueeze?: boolean) => void;
    triggerWashBottleTilt: (washBottleId: string, rotation?: number) => void;
    triggerBeakerTapFill: (beakerId: string) => void;
    isDragging: boolean;
    isReceiving?: boolean;
    receivingStatus?: 'valid' | 'invalid';
    activeDragRotation?: number;
    rotation?: number;
    pouringProgress?: number;
    targetDistance?: number;
    streamAngle?: number;
    children?: React.ReactNode;
    mortarPart?: 'back' | 'front' | 'both';
}

export const ApparatusVisuals: React.FC<ApparatusVisualsProps> = ({
    item,
    apparatusList,
    triggerDropperSqueeze,
    triggerLitmusDip,
    triggerTearLitmus,
    triggerFoldFilterPaper,
    triggerWashBottleSqueeze,
    triggerWashBottleTilt,
    triggerBeakerTapFill,
    isDragging,
    isReceiving = false,
    receivingStatus,
    activeDragRotation = 0,
    rotation = 0,
    pouringProgress = 0,
    targetDistance = 150,
    streamAngle = 0,
    children,
    mortarPart
}) => {
    const washBottlePressStartRef = useRef<number | null>(null);
    const washBottleHeadDragRef = useRef<{ x: number; y: number; startRotation: number; lastRotation: number; didTilt: boolean } | null>(null);

    const handleDropperClick = () => {
        triggerDropperSqueeze(item.id);
    };

    const handleLitmusClick = () => {
        triggerLitmusDip(item.id);
    };

    const handleBookletClick = () => {
        triggerTearLitmus(item.id);
    };

    const isWashBottleBodyPress = (event: React.MouseEvent | React.PointerEvent) => {
        if (isDragging) return false;
        const rect = event.currentTarget.getBoundingClientRect();
        const svgX = ((event.clientX - rect.left) / rect.width) * 150;
        const svgY = ((event.clientY - rect.top) / rect.height) * 230;
        const isBlueNozzle = svgY <= 76 && svgX <= 92;
        const isBlueCap = svgX >= 44 && svgX <= 106 && svgY >= 58 && svgY <= 88;
        const isBlueNeck = svgX >= 70 && svgX <= 90 && svgY >= 18 && svgY <= 88;
        return !(isBlueNozzle || isBlueCap || isBlueNeck);
    };

    const isWashBottleHeadPress = (event: React.MouseEvent | React.PointerEvent) =>
        item.id === 'beaker-water' && !isWashBottleBodyPress(event);

    const handleWashBottlePointerDown = (event: React.PointerEvent) => {
        if (isWashBottleHeadPress(event)) {
            event.preventDefault();
            event.stopPropagation();
            washBottleHeadDragRef.current = {
                x: event.clientX,
                y: event.clientY,
                startRotation: item.rotation || 0,
                lastRotation: item.rotation || 0,
                didTilt: false
            };
            event.currentTarget.setPointerCapture?.(event.pointerId);
            return;
        }
        if (!isWashBottleBodyPress(event)) return;
        washBottlePressStartRef.current = performance.now();
    };

    const handleWashBottlePointerMove = (event: React.PointerEvent) => {
        if (!washBottleHeadDragRef.current) return;
        event.preventDefault();
        event.stopPropagation();
        const dx = event.clientX - washBottleHeadDragRef.current.x;
        const dy = event.clientY - washBottleHeadDragRef.current.y;
        if (Math.hypot(dx, dy) < 4) return;

        const nextRotation = Math.max(-72, Math.min(72, washBottleHeadDragRef.current.startRotation + dx * 0.65));
        if (Math.abs(nextRotation - washBottleHeadDragRef.current.lastRotation) < 1) return;

        washBottleHeadDragRef.current.didTilt = true;
        washBottleHeadDragRef.current.lastRotation = nextRotation;
        triggerWashBottleTilt(item.id, nextRotation);
    };

    const handleWashBottlePointerUp = (event?: React.PointerEvent) => {
        if (washBottleHeadDragRef.current) {
            event?.preventDefault();
            event?.stopPropagation();
            washBottleHeadDragRef.current = null;
        }
        triggerWashBottleSqueeze(item.id, false);
    };

    const handleWashBottleClick = (event: React.MouseEvent) => {
        if (isWashBottleHeadPress(event)) {
            event.preventDefault();
            event.stopPropagation();
            return;
        }
        if (!isWashBottleBodyPress(event)) return;
        event.stopPropagation();
        const pressDuration = washBottlePressStartRef.current === null ? 0 : performance.now() - washBottlePressStartRef.current;
        washBottlePressStartRef.current = null;
        if (pressDuration > 220) return;
        triggerWashBottleSqueeze(item.id, true);
        window.setTimeout(() => triggerWashBottleSqueeze(item.id, false), 520);
    };

    const handleBeakerDoubleClick = (event: React.MouseEvent) => {
        if (isDragging) return;
        event.stopPropagation();
        triggerBeakerTapFill(item.id);
    };

    const visualId = item.id; // Stable ID, sub-components now use useId for internal unique parts

    switch (item.type) {
        case 'reagent-bottle':
            return (
                <div className="relative">
                    <ReagentBottle 
                        id={visualId}
                        label={item.label}
                        fullness={item.fullness}
                        isSqueezed={item.isSqueezed}
                        pouringProgress={pouringProgress}
                    />
                    {/* Visual-only dropper removed to prevent hitbox conflicts - individual draggable dropper is used instead */}
                </div>
            );
        case 'glass-rod':
            return <GlassRod />;
        case 'test-tube': {
            const tubeSize = item.isStored ? 90 : 115;
            return (
                <TestTube 
                    {...item} 
                    id={visualId}
                    size={tubeSize} 
                    isReceiving={isReceiving} 
                    receivingStatus={receivingStatus || item.receivingStatus}
                    hasIndicator={item.hasIndicator}
                    chemicalType={item.chemicalType}
                >
                    {children}
                </TestTube>
            );
        }
        case 'test-tube-rack':
            return (
                <TestTubeRack 
                    id={item.id} 
                    isScaled={!item.isStored}
                    holeCount={item.holeCount}
                    onMouseDown={(e) => e.stopPropagation()}
                    receivingSlotIndex={item.receivingSlotIndex}
                >
                    {children}
                </TestTubeRack>
            );
        case 'dropper': {
            const parent = item.parentId ? apparatusList.find(a => a.id === item.parentId) : null;
            const isAttachedToBottle = parent?.type === 'reagent-bottle';
            return (
                <div>
                    <Dropper 
                        id={item.id}
                        label={item.label}
                        fullness={item.fullness}
                        isSqueezed={item.isSqueezed}
                        hideStem={isAttachedToBottle && !isDragging}
                        isReceiving={isReceiving || item.isReceiving}
                        onClick={handleDropperClick}
                    />
                </div>
            );
        }
        case 'litmus-paper':
            return (
                <LitmusPaper 
                    id={item.id}
                    litmusColor={item.litmusColor} 
                    originalLitmusColor={item.originalLitmusColor}
                    isDipped={item.isDipped} 
                    isScaled={!item.isStored}
                    rotation={isDragging ? 0 : item.rotation}
                    onClick={handleLitmusClick}
                />
            );
        case 'litmus-booklet':
            return (
                <LitmusBooklet 
                    fullness={item.fullness}
                    onClick={handleBookletClick}
                >
                    {/* Individual draggable papers are rendered separately to enable plucking */}
                </LitmusBooklet>
            );
        case 'trash-can':
            return <TrashCan isReceiving={isReceiving} receivingStatus={receivingStatus || item.receivingStatus} />;
        
        // Activity 1 Logic
        case 'mortar':
            return (
                <div className="relative w-[8.75rem] h-[8.75rem]">
                    {/* Back Layer: Bowl interior and petals */}
                    <Mortar 
                        id={visualId} 
                        fullness={item.fullness} 
                        petalLevel={item.petalLevel}
                        grindLevel={item.grindLevel || 0} 
                        isReceiving={isReceiving} 
                        receivingStatus={receivingStatus} 
                        showPart={mortarPart || "back"}
                        pouringProgress={pouringProgress}
                        rotation={rotation}
                        targetDistance={targetDistance}
                    />
                    
                    {/* Middle Layer: Attached Children (Pestle) */}
                    {!mortarPart && (
                        <div className="absolute inset-0 flex items-center justify-center" style={{ zIndex: 10, pointerEvents: 'auto' }}>
                            <div className="relative w-full h-full">
                                {children}
                            </div>
                        </div>
                    )}

                    {/* Front Layer: Rim and Front Face */}
                    <div className="absolute inset-0 pointer-events-none" style={{ zIndex: 20 }}>
                        <Mortar 
                            id={visualId} 
                            fullness={item.fullness} 
                            petalLevel={item.petalLevel}
                            grindLevel={item.grindLevel || 0} 
                            isReceiving={isReceiving} 
                            receivingStatus={receivingStatus} 
                            showPart={mortarPart || "front"}
                            pouringProgress={pouringProgress}
                            rotation={rotation}
                            targetDistance={targetDistance}
                        />
                    </div>
                </div>
            );
        case 'pestle':
            return <Pestle id={visualId} isDragging={isDragging} hasPetalResidue={item.hasPetalResidue} />;
        case 'beaker':
            if (item.id === 'beaker-water') {
                return (
                    <WashBottle
                        fullness={item.fullness}
                        label={item.label}
                        isReceiving={isReceiving}
                        receivingStatus={receivingStatus}
                        pouringProgress={pouringProgress}
                        rotation={isDragging ? activeDragRotation : (item.rotation || 0)}
                        targetDistance={targetDistance}
                        streamAngle={streamAngle}
                        isSqueezed={item.isSqueezed}
                        onClick={handleWashBottleClick}
                        onPointerDown={handleWashBottlePointerDown}
                        onPointerMove={handleWashBottlePointerMove}
                        onPointerUp={handleWashBottlePointerUp}
                        onPointerLeave={handleWashBottlePointerUp}
                    />
                );
            }
            return (
                <Beaker 
                    id={visualId} 
                    fullness={item.fullness} 
                    label={item.label} 
                    isReceiving={isReceiving} 
                    receivingStatus={receivingStatus} 
                    hasIndicator={item.hasIndicator}
                    chemicalType={item.chemicalType}
                    pouringProgress={pouringProgress}
                    rotation={isDragging ? activeDragRotation : (item.rotation || 0)}
                    targetDistance={targetDistance}
                    isOverflowing={item.isOverflowing}
                    isFillingFromFaucet={item.isFillingFromFaucet}
                    isAggressiveOverflowing={item.isAggressiveOverflowing}
                    onDoubleClick={handleBeakerDoubleClick}
                />
            );
        case 'hibiscus-petals':
            return <HibiscusPetals fullness={item.fullness} />;
        case 'petri-dish':
            return (
                <PetriDish 
                    id={visualId}
                    hasPetals={((item.petalLevel ?? 0) > 0)} 
                    petalLevel={item.petalLevel ?? 0} 
                    rotation={isDragging ? activeDragRotation : (item.rotation || 0)} 
                />
            );
        case 'funnel':
            return <Funnel id={visualId} hasPaper={item.hasPaper ?? false} isReceiving={isReceiving} receivingStatus={receivingStatus}>{children}</Funnel>;
        case 'filter-paper': {
            const isAttachedToFunnel = !!item.parentId && apparatusList.find(a => a.id === item.parentId)?.type === 'funnel';
            return (
                <FilterPaper 
                    isWet={item.fullness > 0} 
                    residueLevel={item.fullness}
                    isInFunnel={isAttachedToFunnel} 
                    foldLevel={item.foldLevel || 0}
                    onFold={() => triggerFoldFilterPaper(item.id)}
                />
            );
        }

        case 'ph-meter':
            return <PHMeter ph={item.ph ?? 7} isDipped={item.isDipped ?? false} />;
        
        case 'ph-scale':
            return <PHScale />;
            
        default:
            return null;
    }
};


const DraggableApparatus: React.FC<DraggableApparatusProps> = ({
    item,
    apparatusList,
    activeActivity,
    containerSize,
    fromCoordinatedPos,
    triggerDropperSqueeze,
    triggerLitmusDip,
    triggerTearLitmus,
    triggerFoldFilterPaper,
    triggerWashBottleSqueeze,
    triggerWashBottleTilt,
    triggerBeakerTapFill,
    isDraggingActive,
    isParentDragging = false,
    activeDragRotation = 0,
    isCabinetPlacement = false,
    displayLabel,
    isOverlay = false,
    isReceiving = false,
    receivingStatus,
    children,
    mortarPart
}) => {
    const parentItem = item.parentId ? apparatusList.find(a => a.id === item.parentId) : undefined;
    const isLockedRackTube =
        (activeActivity === 'Activity 1' || activeActivity === 'Activity 2') &&
        item.type === 'test-tube' &&
        parentItem?.type === 'test-tube-rack';
    const isDragDisabled = isOverlay || item.type === 'litmus-booklet' || isLockedRackTube;

    const { attributes, listeners, setNodeRef: setDraggableRef, transform, isDragging: isDndDragging } = useDraggable({
        id: item.id,
        disabled: isDragDisabled,
    });

    const { setNodeRef: setDroppableRef } = useDroppable({
        id: item.id,
        disabled: item.isStored || !['mortar', 'beaker', 'test-tube', 'trash-can', 'funnel', 'test-tube-rack'].includes(item.type)
    });

    // Unified ref for both draggable and droppable
    const setNodeRef = (node: HTMLElement | null) => {
        setDraggableRef(node);
        setDroppableRef(node);
    };



    const initialPixels = useMemo(() =>
        fromCoordinatedPos(item.initialPos, containerSize)
    , [item.initialPos, containerSize, fromCoordinatedPos]);

    const isDragging = isDraggingActive || isDndDragging || isParentDragging;
    // Show children in cabinet as well to ensure they are reachable and scale with parent
    const showChildren = item.type === 'test-tube-rack' || item.type === 'litmus-booklet' || item.type === 'reagent-bottle' || item.type === 'test-tube' || item.type === 'beaker' || item.type === 'funnel' || item.type === 'mortar';
    const isTrashInDefaultFloorSpot = item.type === 'trash-can' &&
        Math.abs(item.initialPos.x - 1.35) < 0.08 &&
        Math.abs(item.initialPos.y - 25) < 0.08;
    const zIndex = isDragging ? 1000 : (
        isTrashInDefaultFloorSpot ? 45 : item.type === 'dropper' || item.type === 'litmus-paper' ? 200 : 100
    );

    const isOverlayActiveItem = isOverlay && isDraggingActive;
    const isFixedSquareApparatus = item.type === 'mortar';
    const workbenchVisualScale = item.type === 'test-tube-rack'
        ? 'scale(1.5)'
        : item.type === 'dropper'
            ? (item.isSqueezed ? 'scale(0.72)' : 'scale(0.82)')
            : 'scale(1.2)';
    const hasRackTubes = item.type === 'test-tube-rack' &&
        apparatusList.some(a => a.type === 'test-tube' && a.parentId === item.id);
    const shouldShowTooltip = !!item.tooltip &&
        !isDragging &&
        !item.parentId &&
        !(isCabinetPlacement && item.type === 'litmus-paper') &&
        !(hasRackTubes && item.tooltip.toLowerCase().includes('empty'));
    const hoverLabel = isCabinetPlacement ? displayLabel : undefined;
    const apparatusName = hoverLabel || item.label || item.tooltip || item.type.replace(/-/g, ' ');
    const apparatusState = item.type === 'test-tube' || item.type === 'beaker' || item.type === 'dropper'
        ? `${Math.round(item.fullness)} percent full`
        : item.isDipped
            ? 'used'
            : item.isDirty
                ? 'needs cleaning'
                : '';
    const accessibleLabel = `${apparatusName}${apparatusState ? `, ${apparatusState}` : ''}`;

    const handleAccessibleAction = (event: React.KeyboardEvent<HTMLDivElement>) => {
        if (event.key !== 'Enter' && event.key !== ' ') return;
        // A litmus booklet cannot be dragged, but Enter / Space must still tear a strip from it.
        if (isDragging || (isDragDisabled && item.type !== 'litmus-booklet')) return;

        event.preventDefault();
        event.stopPropagation();
        switch (item.type) {
            case 'dropper':
                triggerDropperSqueeze(item.id);
                break;
            case 'litmus-paper':
                triggerLitmusDip(item.id);
                break;
            case 'litmus-booklet':
                triggerTearLitmus(item.id);
                break;
            case 'filter-paper':
                triggerFoldFilterPaper(item.id);
                break;
            case 'beaker':
                if (item.id === 'beaker-water') {
                    triggerWashBottleSqueeze(item.id, true);
                    window.setTimeout(() => triggerWashBottleSqueeze(item.id, false), 520);
                } else {
                    triggerBeakerTapFill(item.id);
                }
                break;
        }
    };

    const style: React.CSSProperties = {
        left: isOverlayActiveItem ? 0 : (item.parentId ? `${item.initialPos.x}%` : ((isCabinetPlacement && !item.parentId) ? 'auto' : initialPixels.x)),
        top: isOverlayActiveItem ? 0 : (item.parentId ? `${item.initialPos.y}%` : ((isCabinetPlacement && !item.parentId) ? 'auto' : initialPixels.y)),
        transform: isOverlay ? '' : `${transform ? CSS.Translate.toString(transform) : ''} rotate(${isDragging ? activeDragRotation : (item.rotation || 0)}deg)`.trim() || undefined,
        bottom: (isCabinetPlacement && !item.parentId) ? 'auto' : 'auto',
        zIndex,
        cursor: isDragDisabled ? 'default' : (isDragging ? 'grabbing' : 'grab'),
        touchAction: 'none',
        position: (isCabinetPlacement && !item.parentId) ? 'relative' : 'absolute',
        pointerEvents: isOverlay ? 'none' : 'auto',
        overflow: 'visible',
        width: isFixedSquareApparatus ? '8.75rem' : (isCabinetPlacement && !item.parentId) ? '100%' : 'fit-content',
        height: isFixedSquareApparatus ? '8.75rem' : 'fit-content',
        aspectRatio: isFixedSquareApparatus ? '1 / 1' : undefined
    };



    return (
        <>
            <div
                ref={setNodeRef}
                style={style}
                {...listeners}
                {...attributes}
                role="button"
                aria-label={accessibleLabel}
                aria-roledescription="lab apparatus"
                data-apparatus-id={isOverlay ? undefined : item.id}
                data-apparatus-type={isOverlay ? undefined : item.type}
                data-apparatus-name={isOverlay ? undefined : apparatusName}
                onKeyDown={handleAccessibleAction}
                className="apparatus-container group"
            >
                <div style={{ 
                    opacity: (!isOverlay && (isDndDragging || isParentDragging)) ? 0 : 1, 
                    width: '100%', 
                    height: '100%',
                    display: isCabinetPlacement ? 'flex' : 'block',
                    justifyContent: 'center',
                    alignItems: 'flex-end',
                    transform: !isCabinetPlacement && !isOverlay && !isFixedSquareApparatus
                        ? workbenchVisualScale
                        : (isOverlay && item.type === 'dropper' ? (item.isSqueezed ? 'scale(0.72)' : 'scale(0.82)') : undefined),
                    transformOrigin: 'center bottom'
                }}>
                    <ApparatusVisuals 
                        item={item}
                        apparatusList={apparatusList}
                        triggerDropperSqueeze={triggerDropperSqueeze}
                        triggerLitmusDip={triggerLitmusDip}
                        triggerTearLitmus={triggerTearLitmus}
                        triggerFoldFilterPaper={triggerFoldFilterPaper}
                        triggerWashBottleSqueeze={triggerWashBottleSqueeze}
                        triggerWashBottleTilt={triggerWashBottleTilt}
                        triggerBeakerTapFill={triggerBeakerTapFill}
                        isDragging={isDragging}
                        isReceiving={isReceiving}
                        receivingStatus={receivingStatus || item.receivingStatus}
                        activeDragRotation={activeDragRotation}
                        rotation={isDragging ? activeDragRotation : (item.rotation || 0)}
                        pouringProgress={item.pouringProgress}
                        targetDistance={item.targetDistance}
                        streamAngle={item.streamAngle}
                        children={children}
                        mortarPart={mortarPart}
                    />
                    <div className={isCabinetPlacement ? 'absolute inset-0 z-50 pointer-events-none' : ''}>
                        {showChildren && !['test-tube-rack', 'mortar', 'funnel'].includes(item.type) && children}
                    </div>
                    {shouldShowTooltip && (
                        <div className="absolute -top-8 left-1/2 -translate-x-1/2 bg-slate-800 text-white text-[10px] px-2 py-0.5 rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap pointer-events-none font-medium z-[1000]">
                            {item.tooltip}
                        </div>
                    )}
                    {hoverLabel && !isDragging && (
                        <div className="pointer-events-none absolute bottom-full left-1/2 z-[1000] mb-2 w-max max-w-[min(16rem,80vw)] -translate-x-1/2 scale-90 whitespace-normal rounded-md border-2 border-amber-700 bg-white px-3 py-2 text-center text-base font-black uppercase leading-tight text-slate-900 opacity-0 shadow-xl transition-all duration-150 group-hover:scale-100 group-hover:opacity-100 group-focus-within:scale-100 group-focus-within:opacity-100">
                            {hoverLabel}
                        </div>
                    )}
                </div>
            </div>


        </>
    );
};

export const RecursiveApparatus: React.FC<Omit<DraggableApparatusProps, 'isDraggingActive' | 'isParentDragging'> & { activeDraggingId?: string | null, activeDragRotation?: number, rotation?: number, pouringProgress?: number, isParentDragging?: boolean }> = ({ 
    item, apparatusList, containerSize, fromCoordinatedPos, toCoordinatedPos, onPositionChange,
    triggerDropperSqueeze, triggerLitmusDip, triggerTearLitmus, triggerFoldFilterPaper, triggerWashBottleSqueeze, triggerWashBottleTilt, triggerBeakerTapFill,
    activeDraggingId, activeDragRotation, pouringProgress, setActiveDraggingId, isCabinetPlacement, isOverlay,
    displayLabel, mortarPart, isParentDragging = false, activeActivity
}) => {
    const children = apparatusList.filter(a => a.parentId === item.id);
    const childContainerSize = 
        item.type === 'test-tube-rack' 
            ? { width: ((item.isStored ? 252 : 315) / 8) * (item.holeCount || 8) + 40, height: item.isStored ? 105 : 126 }
            : (item.type === 'petri-dish' ? { width: 100, height: 40 } : (item.type === 'mortar' ? { width: 140, height: 140 } : containerSize));

    const isCurrentDragging = activeDraggingId === item.id;

    return (
        <DraggableApparatus
            item={item}
            apparatusList={apparatusList}
            activeActivity={activeActivity}
            containerSize={containerSize}
            fromCoordinatedPos={fromCoordinatedPos}
            toCoordinatedPos={toCoordinatedPos}
            onPositionChange={onPositionChange}
            triggerDropperSqueeze={triggerDropperSqueeze}
            triggerLitmusDip={triggerLitmusDip}
            triggerTearLitmus={triggerTearLitmus}
            triggerFoldFilterPaper={triggerFoldFilterPaper}
            triggerWashBottleSqueeze={triggerWashBottleSqueeze}
            triggerWashBottleTilt={triggerWashBottleTilt}
            triggerBeakerTapFill={triggerBeakerTapFill}
            isDraggingActive={isCurrentDragging}
            isParentDragging={isParentDragging}
            activeDragRotation={activeDragRotation}
            isReceiving={item.isReceiving}
            receivingStatus={item.receivingStatus}
            pouringProgress={pouringProgress}
            setActiveDraggingId={setActiveDraggingId}

            isCabinetPlacement={isCabinetPlacement}
            displayLabel={displayLabel}
            isOverlay={isOverlay}
            mortarPart={mortarPart}
        >
            {children.map((child) => {
                // Since we want children (like test tubes) to snap perfectly based on their initialPos
                // set in labConstants or by Layout dragging, we use child.initialPos directly.
                const rackChildPos = child.initialPos;

                return (
                    <RecursiveApparatus
                        key={child.id}
                        item={{...child, initialPos: rackChildPos}}
                        apparatusList={apparatusList}
                        activeActivity={activeActivity}
                        containerSize={childContainerSize}
                        fromCoordinatedPos={fromCoordinatedPos}
                        toCoordinatedPos={toCoordinatedPos}
                        onPositionChange={onPositionChange}
                        triggerDropperSqueeze={triggerDropperSqueeze}
                        triggerLitmusDip={triggerLitmusDip}
                        triggerTearLitmus={triggerTearLitmus}
                        triggerFoldFilterPaper={triggerFoldFilterPaper}
                        triggerWashBottleSqueeze={triggerWashBottleSqueeze}
                        triggerWashBottleTilt={triggerWashBottleTilt}
                        triggerBeakerTapFill={triggerBeakerTapFill}
                        activeDraggingId={activeDraggingId}
                        activeDragRotation={activeDragRotation}
                        rotation={isCurrentDragging ? activeDragRotation : (item.rotation || 0)}
                        pouringProgress={item.pouringProgress}
                        setActiveDraggingId={setActiveDraggingId}

                        isCabinetPlacement={isCabinetPlacement}
                        isOverlay={isOverlay}
                        mortarPart={mortarPart}
                        isParentDragging={isParentDragging || isCurrentDragging}
                    />
                );
            })}
        </DraggableApparatus>
    );
};

export default DraggableApparatus;
