import React, { useCallback, useEffect, useState } from 'react';
import type { ApparatusItem, Position } from '../../../shared/types/lab';
import WorkbenchSink from '../../apparatus/components/WorkbenchSink';
import LaboratoryFloor from '../../apparatus/components/LaboratoryFloor';
import { RecursiveApparatus } from './DraggableApparatus';
import Mortar from '../../apparatus/components/Mortar';

type FaucetCaptureInfo = {
    isUnderStream: boolean;
    isInOrAboveSink: boolean;
    streamHeight: number;
};

interface ChemistryCanvasProps {
    activeActivity?: 'Activity 1' | 'Activity 2' | 'Activity 3' | 'Activity 4';
    workspaceRef: React.RefObject<HTMLDivElement | null>;
    apparatusList: ApparatusItem[];
    containerSize: { width: number, height: number };
    fromCoordinatedPos: (pos: Position, size: { width: number, height: number }) => Position;
    toCoordinatedPos: (pixelPos: Position, size: { width: number, height: number }) => Position;
    onPositionChange: (id: string, pos: Position, attachedId: string | null, isFinal: boolean) => void;
    setApparatusList: (update: ApparatusItem[] | ((prev: ApparatusItem[]) => ApparatusItem[])) => void;
    triggerDropperSqueeze: (dropperId: string) => void;
    triggerLitmusDip: (litmusId: string) => void;
    triggerTearLitmus: (bookletId: string) => void;
    triggerFoldFilterPaper: (paperId: string) => void;
    triggerWashBottleSqueeze: (washBottleId: string, shouldSqueeze?: boolean) => void;
    triggerWashBottleTilt: (washBottleId: string, rotation?: number) => void;
    triggerBeakerTapFill?: (beakerId: string) => void;
    activeDraggingId: string | null;
    activeDragRotation?: number;
    setActiveDraggingId: (id: string | null) => void;
    getAbsolutePos: (item: ApparatusItem) => Position;
}

const ChemistryCanvas: React.FC<ChemistryCanvasProps> = ({
    activeActivity,
    workspaceRef,
    apparatusList,
    containerSize,
    fromCoordinatedPos,
    toCoordinatedPos,
    onPositionChange,
    setApparatusList,
    triggerDropperSqueeze,
    triggerLitmusDip,
    triggerTearLitmus,
    triggerFoldFilterPaper,
    triggerWashBottleSqueeze,
    triggerWashBottleTilt,
    activeDraggingId,
    activeDragRotation = 0,
    setActiveDraggingId,
    getAbsolutePos
}) => {
    const [isFaucetOn, setIsFaucetOn] = useState(false);
    const getFaucetStreamMetrics = useCallback(() => {
        const remInPx = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
        return {
            remInPx,
            streamX: (610 / 800) * containerSize.width / remInPx,
            streamY: (290 / 600) * containerSize.height / remInPx,
            sink: {
                xMin: (525 / 800) * containerSize.width / remInPx,
                xMax: (790 / 800) * containerSize.width / remInPx,
                yMin: (300 / 600) * containerSize.height / remInPx,
                yMax: (430 / 600) * containerSize.height / remInPx
            }
        };
    }, [containerSize]);

    const getSinkCaptureInfo = useCallback((item: ApparatusItem): FaucetCaptureInfo => {
        const { remInPx, streamX, streamY, sink } = getFaucetStreamMetrics();
        const pos = item.isStored ? { x: 95, y: 50 } : item.initialPos;
        const isCollectionBeaker = item.id.includes('beaker-collection') || item.label === 'Empty Beaker' || item.label === 'Hibiscus Extract';
        const beakerWidth = 7.5;
        const beakerHeight = 7;
        const mouthYOffset = isCollectionBeaker ? 0.76 : 1;
        const mouthY = pos.y + mouthYOffset;
        const openingLeft = pos.x + beakerWidth * 0.16;
        const openingRight = pos.x + beakerWidth * 0.84;
        const streamHeight = Math.max(10, Math.min(90, ((mouthY - streamY) * remInPx / containerSize.height) * 600));
        const isUnderStream =
            streamX >= openingLeft - 0.35 &&
            streamX <= openingRight + 0.35 &&
            mouthY > streamY + 0.15 &&
            mouthY <= streamY + (90 / 600) * containerSize.height / remInPx;

        const beakerCenterX = pos.x + beakerWidth / 2;
        const beakerBottomY = pos.y + beakerHeight;
        const isInOrAboveSink =
            beakerCenterX >= sink.xMin &&
            beakerCenterX <= sink.xMax &&
            beakerBottomY >= sink.yMin - 4 &&
            pos.y <= sink.yMax;

        return { isUnderStream: isUnderStream && isInOrAboveSink, isInOrAboveSink, streamHeight };
    }, [getFaucetStreamMetrics]);

    const getTubeSinkCaptureInfo = useCallback((item: ApparatusItem): FaucetCaptureInfo => {
        const { remInPx, streamX, streamY, sink } = getFaucetStreamMetrics();
        const pos = item.isStored ? { x: 95, y: 50 } : item.initialPos;
        const tubeWidth = 34.5 / 16;
        const tubeHeight = 115 / 16;
        const tubeCenterX = pos.x + tubeWidth / 2;
        const tubeTopY = pos.y;
        const tubeBottomY = pos.y + tubeHeight;
        const streamHeight = Math.max(10, Math.min(90, ((tubeTopY - streamY) * remInPx / containerSize.height) * 600));
        const isInOrAboveSink =
            tubeCenterX >= sink.xMin - 1.5 &&
            tubeCenterX <= sink.xMax + 1.5 &&
            tubeBottomY >= sink.yMin - 5 &&
            pos.y <= sink.yMax + 3;
        const isUnderStream =
            streamX >= pos.x - 0.45 &&
            streamX <= pos.x + tubeWidth + 0.45 &&
            tubeBottomY > streamY + 0.25 &&
            tubeTopY <= streamY + (100 / 600) * containerSize.height / remInPx;

        return { isUnderStream: isUnderStream && isInOrAboveSink, isInOrAboveSink, streamHeight };
    }, [containerSize.height, getFaucetStreamMetrics]);

    const getMortarSinkCaptureInfo = useCallback((item: ApparatusItem): FaucetCaptureInfo => {
        const { remInPx, streamX, streamY, sink } = getFaucetStreamMetrics();
        const pos = item.isStored ? { x: 95, y: 50 } : item.initialPos;
        const mortarWidth = 8.75;
        const mortarHeight = 8.75;
        const mouthY = pos.y + 2.1;
        const streamHeight = Math.max(10, Math.min(90, ((mouthY - streamY) * remInPx / containerSize.height) * 600));
        const isUnderStream =
            streamX >= pos.x + mortarWidth * 0.12 &&
            streamX <= pos.x + mortarWidth * 0.88 &&
            mouthY > streamY + 0.15 &&
            mouthY <= streamY + (90 / 600) * containerSize.height / remInPx;
        const mortarCenterX = pos.x + mortarWidth / 2;
        const mortarBottomY = pos.y + mortarHeight;
        const isInOrAboveSink =
            mortarCenterX >= sink.xMin - 1.5 &&
            mortarCenterX <= sink.xMax + 1.5 &&
            mortarBottomY >= sink.yMin - 5 &&
            pos.y <= sink.yMax + 3;

        return { isUnderStream: isUnderStream && isInOrAboveSink, isInOrAboveSink, streamHeight };
    }, [containerSize.height, getFaucetStreamMetrics]);

    const capturedFaucetBeaker = apparatusList
        .map(item => ({ item, capture: getSinkCaptureInfo(item) }))
        .filter(({ item, capture }) =>
            isFaucetOn &&
            !item.isStored &&
            !item.parentId &&
            item.type === 'beaker' &&
            item.id !== 'beaker-water' &&
            capture.isUnderStream
        )
        .sort((a, b) => a.capture.streamHeight - b.capture.streamHeight)[0];
    const capturedFaucetMortar = apparatusList
        .map(item => ({ item, capture: getMortarSinkCaptureInfo(item) }))
        .filter(({ item, capture }) =>
            isFaucetOn &&
            item.isDirty &&
            !item.isStored &&
            !item.parentId &&
            item.type === 'mortar' &&
            capture.isUnderStream
        )
        .sort((a, b) => a.capture.streamHeight - b.capture.streamHeight)[0];
    const isFaucetStreamCaptured = isFaucetOn && (!!capturedFaucetBeaker || !!capturedFaucetMortar);

    useEffect(() => {
        if (!isFaucetOn) {
            setApparatusList(prev => prev.map(item =>
                item.isFillingFromFaucet || item.isOverflowing || item.isAggressiveOverflowing
                    ? { ...item, isFillingFromFaucet: false, isOverflowing: false, isAggressiveOverflowing: false, faucetFillElapsedMs: undefined }
                    : item
            ));
            return;
        }

        const fillTick = () => {
            setApparatusList(prev => {
                const captured = prev
                    .map(item => ({ item, capture: getSinkCaptureInfo(item) }))
                    .filter(({ item, capture }) =>
                        !item.isStored &&
                        !item.parentId &&
                        item.type === 'beaker' &&
                        item.id !== 'beaker-water' &&
                        capture.isUnderStream
                    )
                    .sort((a, b) => a.capture.streamHeight - b.capture.streamHeight)[0]?.item;
                const capturedId = captured?.id;

                return prev.map(item => {
                    if (item.type === 'test-tube') {
                        const capture = getTubeSinkCaptureInfo(item);
                        if (
                            item.isDirty &&
                            !item.isStored &&
                            !item.parentId &&
                            capture.isUnderStream
                        ) {
                            return {
                                ...item,
                                isDirty: false,
                                isFillingFromFaucet: true,
                                faucetFillElapsedMs: (item.faucetFillElapsedMs || 0) + 140
                            };
                        }
                        return item.isFillingFromFaucet
                            ? { ...item, isFillingFromFaucet: false, faucetFillElapsedMs: undefined }
                            : item;
                    }

                    if (item.type === 'mortar') {
                        const capture = getMortarSinkCaptureInfo(item);
                        if (
                            item.isDirty &&
                            !item.isStored &&
                            !item.parentId &&
                            capture.isUnderStream
                        ) {
                            return {
                                ...item,
                                fullness: Math.min(24, (item.fullness || 0) + 2),
                                chemicalType: 'neutral',
                                label: 'Water',
                                isFillingFromFaucet: true,
                                faucetFillElapsedMs: (item.faucetFillElapsedMs || 0) + 140
                            };
                        }
                        return item.isFillingFromFaucet
                            ? { ...item, isFillingFromFaucet: false, faucetFillElapsedMs: undefined }
                            : item;
                    }

                    if (item.type !== 'beaker' || item.id === 'beaker-water') return item;
                    if (item.id !== capturedId) {
                        return item.isFillingFromFaucet || item.isOverflowing || item.isAggressiveOverflowing
                            ? { ...item, isFillingFromFaucet: false, isOverflowing: false, isAggressiveOverflowing: false, faucetFillElapsedMs: undefined }
                            : item;
                    }

                    const currentFullness = item.fullness || 0;
                    const wasFull = currentFullness >= 100;
                    const nextFullness = Math.min(100, currentFullness + 3);
                    const shouldShowAsWater = !item.label || item.label === 'Empty Beaker' || item.label === 'Water';

                    return {
                        ...item,
                        fullness: nextFullness,
                        chemicalType: shouldShowAsWater ? 'neutral' : item.chemicalType,
                        label: shouldShowAsWater ? 'Water' : item.label,
                        isFillingFromFaucet: true,
                        isOverflowing: nextFullness >= 100,
                        isAggressiveOverflowing: wasFull,
                        faucetFillElapsedMs: (item.faucetFillElapsedMs || 0) + 140
                    };
                });
            });
        };

        fillTick();
        const intervalId = window.setInterval(fillTick, 140);
        return () => window.clearInterval(intervalId);
    }, [getMortarSinkCaptureInfo, getSinkCaptureInfo, getTubeSinkCaptureInfo, isFaucetOn, setApparatusList]);

    const handleBeakerTapFill = useCallback((beakerId: string) => {
        const beaker = apparatusList.find(item => item.id === beakerId);
        if (!beaker || beaker.isStored || beaker.parentId || beaker.type !== 'beaker' || beaker.id === 'beaker-water') return;
        if (!getSinkCaptureInfo(beaker).isInOrAboveSink) return;
        if (beaker.label === 'Water' && (beaker.fullness || 0) > 0) {
            setIsFaucetOn(false);
            setApparatusList(prev => prev.map(item => {
                if (item.id !== beakerId) return item;
                return {
                    ...item,
                    rotation: -35,
                    pouringProgress: 1,
                    targetDistance: 48,
                    isOverflowing: true,
                    isAggressiveOverflowing: true,
                };
            }));
            window.setTimeout(() => {
                setApparatusList(prev => prev.map(item => {
                    if (item.id !== beakerId) return item;
                    const isCollectionBeaker = item.id.includes('beaker-collection') || item.label === 'Empty Beaker' || item.label === 'Hibiscus Extract';
                    return {
                        ...item,
                        fullness: 0,
                        chemicalType: undefined,
                        label: isCollectionBeaker ? 'Empty Beaker' : undefined,
                        rotation: 0,
                        pouringProgress: 0,
                        targetDistance: undefined,
                        isOverflowing: false,
                        isAggressiveOverflowing: false,
                        isFillingFromFaucet: false,
                        faucetFillElapsedMs: undefined,
                    };
                }));
            }, 700);
            return;
        }
        setIsFaucetOn(true);
    }, [apparatusList, getSinkCaptureInfo, setApparatusList]);

    return (
        <div ref={workspaceRef} className="relative w-full h-full bg-[#fdfaf0]">
            {/* 0. Floor (Base layer) */}
            <LaboratoryFloor />

            {/* 1. High-Fidelity Bench Visual */}
            <WorkbenchSink
                isFaucetOn={isFaucetOn}
                isStreamCaptured={isFaucetStreamCaptured}
                capturedStreamHeight={capturedFaucetBeaker?.capture.streamHeight}
                isSinkOverflowing={!!capturedFaucetBeaker?.item.isOverflowing}
                isSinkOverflowAggressive={!!capturedFaucetBeaker?.item.isAggressiveOverflowing}
                onFaucetToggle={() => setIsFaucetOn(current => !current)}
            />

            {/* 2. Draggable Items (On Workbench) */}
            {apparatusList.map(item => {
                if (item.isStored || item.parentId) return null;
                return (
                    <RecursiveApparatus
                        key={item.id}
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
                        triggerBeakerTapFill={handleBeakerTapFill}
                        activeDraggingId={activeDraggingId}
                        activeDragRotation={activeDragRotation}
                        setActiveDraggingId={setActiveDraggingId}
                    />
                );
            })}

            {/* 4. MORTAR FRONT OVERLAY (Fixes layering when pestle is in DragOverlay) */}
            {activeDraggingId && (() => {
                const item = apparatusList.find(a => a.id === activeDraggingId);
                if (item?.type === 'pestle' && item.parentId) {
                    const mortar = apparatusList.find(a => a.id === item.parentId);
                    if (mortar) {
                        const pos = getAbsolutePos(mortar);
                        return (
                            <div 
                                className="absolute pointer-events-none" 
                                style={{ 
                                    left: `${pos.x}rem`, 
                                    top: `${pos.y}rem`, 
                                    zIndex: 2000, // Higher than DragOverlay (1000)
                                    width: '8.75rem',
                                    height: '8.75rem'
                                }}
                            >
                                <Mortar 
                                    id={mortar.id} 
                                    fullness={mortar.fullness} 
                                    petalLevel={mortar.petalLevel}
                                    grindLevel={mortar.grindLevel || 0} 
                                    showPart="front"
                                />
                            </div>
                        );
                    }
                }
                return null;
            })()}

        </div>
    );
};

export default ChemistryCanvas;
