import React, { useRef, useState, useEffect } from 'react';
import type { ApparatusItem } from '../../../shared/types/lab';
import { RecursiveApparatus } from './DraggableApparatus';

interface BaseCabinetProps {
    apparatusList: ApparatusItem[];
    activeActivity?: 'Activity 1' | 'Activity 2' | 'Activity 3' | 'Activity 4';
    // Props for DraggableApparatus
    onPositionChange: (id: string, pos: { x: number, y: number }, attachedId: string | null, isFinal: boolean) => void;
    triggerDropperSqueeze: (dropperId: string) => void;
    triggerLitmusDip: (litmusId: string) => void;
    triggerTearLitmus: (bookletId: string) => void;
    triggerFoldFilterPaper: (paperId: string) => void;
    triggerWashBottleSqueeze: (washBottleId: string, shouldSqueeze?: boolean) => void;
    triggerWashBottleTilt: (washBottleId: string, rotation?: number) => void;
    triggerBeakerTapFill: (beakerId: string) => void;
    activeDraggingId: string | null;
    setActiveDraggingId: (id: string | null) => void;

    fromCoordinatedPos: (pos: { x: number, y: number }, size: { width: number, height: number }) => { x: number, y: number };
    toCoordinatedPos: (pos: { x: number, y: number }, size: { width: number, height: number }) => { x: number, y: number };
}

const Cabinet: React.FC<BaseCabinetProps> = ({
    apparatusList,
    activeActivity,
    onPositionChange,
    triggerDropperSqueeze,
    triggerLitmusDip,
    triggerTearLitmus,
    triggerFoldFilterPaper,
    triggerWashBottleSqueeze,
    triggerWashBottleTilt,
    triggerBeakerTapFill,
    activeDraggingId,
    setActiveDraggingId,

    fromCoordinatedPos,
    toCoordinatedPos
}) => {
    const cabinetRef = useRef<HTMLDivElement>(null);
    const doorDragStartRef = useRef<Record<string, number>>({});
    const doorDragDidToggleRef = useRef<Set<string>>(new Set());
    const [cabinetSize, setCabinetSize] = useState({ width: 435, height: 600 });
    const [openDoors, setOpenDoors] = useState<Set<string>>(() => new Set());

    const toggleDoor = (doorId: string) => {
        setOpenDoors(current => {
            const next = new Set(current);
            if (next.has(doorId)) next.delete(doorId);
            else next.add(doorId);
            return next;
        });
    };

    useEffect(() => {
        if (!cabinetRef.current) return;

        const observer = new ResizeObserver((entries) => {
            for (const entry of entries) {
                setCabinetSize({
                    width: entry.contentRect.width,
                    height: entry.contentRect.height
                });
            }
        });

        observer.observe(cabinetRef.current);
        return () => observer.disconnect();
    }, []);

    const scaleX = cabinetSize.width / 435;
    const scaleY = cabinetSize.height / 600;
    const contentScale = Math.min(1.2, Math.max(0.6, Math.min(scaleX, scaleY)));
    const dynamicSize = { width: 120 * contentScale, height: 120 * contentScale };
    const getShelfLabel = (item: ApparatusItem) => {
        if (item.id === 'beaker-water') return 'Distilled Water';
        if (item.id === 'test-tube-rack-act1') return 'Tested Samples';
        if (item.id === 'test-tube-rack-reference') return 'Standard Reference';
        if (item.label) return item.label;
        if (item.tooltip) return item.tooltip;

        switch (item.type) {
            case 'mortar': return 'Mortar';
            case 'pestle': return 'Pestle';
            case 'beaker': return 'Beaker';
            case 'petri-dish': return 'Petri Dish';
            case 'funnel': return 'Funnel';
            case 'filter-paper': return 'Filter Paper';
            case 'test-tube-rack': return 'Test Tube Rack';
            case 'dropper': return 'Dropper';
            case 'litmus-booklet': return 'Litmus';
            case 'glass-rod': return 'Glass Rod';
            case 'ph-meter': return 'pH Meter';
            case 'ph-scale': return 'pH Scale';
            case 'reagent-bottle': return 'Solution';
            default: return 'Apparatus';
        }
    };
    const getShelfOffset = (item: ApparatusItem) => {
        switch (item.id) {
            case 'beaker-collection': return activeActivity === 'Activity 2' && item.label === 'Hibiscus Extract' ? '-5%' : '0';
            case 'mortar-1': return '10%';
            case 'pestle-1': return '5%';
            case 'beaker-water': return '10%';
            default: return '0';
        }
    };

    return (
        <div ref={cabinetRef} className="relative w-full h-full flex flex-col bg-[#FFCF71] border-x-[clamp(0.625rem,2vw,1.25rem)] border-[#B6771D] shadow-2xl overflow-visible">
            {/* Inset Shadows */}
            <div className="absolute inset-0 pointer-events-none z-20">
                <div className="absolute inset-0 shadow-[inset_0_0_clamp(1.25rem,5vw,3.125rem)_rgba(0,0,0,0.5)]" />
            </div>

            {/* Top Plate */}
            <div className="h-12 w-full bg-[#B6771D] border-b-4 border-[#8d5d17] flex items-center justify-center shrink-0 z-30">
                <div className="relative px-5 py-1 bg-gradient-to-br from-[#bf953f] via-[#fcf6ba] to-[#aa771c] border-2 border-[#5d4037] rounded-sm shadow-md">
                    <div className="absolute left-1 top-1/2 -translate-y-1/2 w-1 h-1 bg-[#5d4037] rounded-full" />
                    <div className="absolute right-1 top-1/2 -translate-y-1/2 w-1 h-1 bg-[#5d4037] rounded-full" />
                    <h4 className="text-[10px] font-black text-[#3d2b1f] uppercase tracking-[0.2em]">APPARATUS SHELF</h4>
                </div>
            </div>

            {/* Main Cabinet Content: All 4 Shelves */}
            <div className="flex-1 relative z-10 overflow-hidden grid grid-rows-4">
                {[0, 1, 2, 3].map((shelfIdx) => {
                    const hasHouseholdSolutions = apparatusList.some(a =>
                        a.isStored &&
                        a.type === 'reagent-bottle' &&
                        a.storage?.shelfIndex === shelfIdx
                    );
                    const leftDoorId = `${shelfIdx}-left`;
                    const rightDoorId = `${shelfIdx}-right`;
                    const isLeftDoorOpen = openDoors.has(leftDoorId);
                    const isRightDoorOpen = openDoors.has(rightDoorId);
                    const hasGlassDoors = shelfIdx === 0 || shelfIdx === 1 || shelfIdx === 2;

                    return (
                    <div key={shelfIdx} className="relative flex flex-col border-b-[clamp(0.375rem,1.5vh,0.75rem)] border-[#B6771D] bg-gradient-to-b from-black/10 to-transparent overflow-visible">
                        {hasHouseholdSolutions && (
                            <div className="absolute left-1/2 top-0 z-20 w-max -translate-x-1/2 -translate-y-1 whitespace-nowrap px-4 py-0.5 text-[10px] font-black uppercase tracking-[0.16em] text-black">
                                {activeActivity === 'Activity 3' ? 'Standard Solutions' : 'Household Solutions'}
                            </div>
                        )}
                        <div className="w-full h-full flex justify-center items-end pb-1 pt-5">
                            <div className="grid grid-cols-5 w-full justify-items-center items-end h-full px-4">
                                    {Array.from({ length: 5 }).map((_, i) => {
                                        const slot = i + 1;
                                        const items = apparatusList.filter(a =>
                                            a.isStored &&
                                            a.storage?.shelfIndex === shelfIdx &&
                                            a.storage?.slotOrder === slot &&
                                            !a.parentId
                                        );

                                        return (
                                            <div key={slot} className="relative w-full flex justify-center items-end h-full pb-5">
                                                {items.map(item => {
                                                    const itemScale = item.type === 'mortar' ? 0.9 :
                                                        item.type === 'reagent-bottle' ? 0.94 :
                                                            item.type === 'test-tube' ? 0.88 :
                                                                item.type === 'ph-scale' ? 0.33 : 0.98;
                                                    const shelfOffset = activeDraggingId !== item.id
                                                        ? `translateY(${item.type === 'reagent-bottle' ? '12%' : getShelfOffset(item)})`
                                                        : 'translateY(0)';

                                                    return (
                                                        <div
                                                            key={item.id}
                                                            className={`absolute bottom-5 left-1/2 z-10 transform-gpu ${activeDraggingId === item.id ? 'transition-none' : 'transition-all duration-300'
                                                                }`}
                                                            style={{
                                                                transform: `translateX(-50%) ${shelfOffset} scale(${activeDraggingId === item.id ? 1.0 : (contentScale * itemScale)
                                                                    }) ${item.type === 'ph-scale' && activeDraggingId !== item.id ? 'rotate(-90deg) translate(0, 0)' : ''}`,
                                                                transformOrigin: 'center bottom'
                                                            }}
                                                        >
                                                            <RecursiveApparatus
                                                                item={item}
                                                                apparatusList={apparatusList}
                                                                activeActivity={activeActivity}
                                                                containerSize={
                                                                    item.type === 'test-tube-rack' 
                                                                        ? { width: ((item.isStored ? 252 : 315) / 8) * (item.holeCount || 8) + 40, height: 126 } 
                                                                        : item.type === 'ph-scale'
                                                                            ? { width: 120 * contentScale, height: 420 * contentScale }
                                                                            : dynamicSize
                                                                }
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
                                                                setActiveDraggingId={setActiveDraggingId}
                                                                displayLabel={getShelfLabel(item)}
                                                                isCabinetPlacement={true}
                                                            />
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        );
                                    })}
                            </div>
                        </div>
                        <div className="absolute inset-0 pointer-events-none opacity-5 bg-[repeating-linear-gradient(90deg,transparent,transparent_10px,rgba(255,255,255,0.05)_11px,rgba(255,255,255,0.05)_12px)] z-0" />
                        <div className="pointer-events-none absolute inset-0 z-30 overflow-hidden border-y border-[#5f350f]">
                            {activeActivity === 'Activity 1' && shelfIdx === 3 && !isRightDoorOpen && (
                                <div className="absolute right-[5%] top-1/2 z-40 w-[min(40%,10rem)] -translate-y-1/2 rounded-md border border-[#5d2f0e] bg-[#c8892a]/95 px-3 py-2 text-center shadow-[0_0.25rem_0.75rem_rgba(0,0,0,0.28)]">
                                    <div className="text-[clamp(0.68rem,1.45vw,1rem)] font-black uppercase leading-[1.08] tracking-[0.12em] text-[#2f1b10]">
                                        Slide the door handles sideways to open and close.
                                    </div>
                                </div>
                            )}
                            <button
                                type="button"
                                aria-label={`${isLeftDoorOpen ? 'Close' : 'Open'} left door of cabinet shelf ${shelfIdx + 1}`}
                                aria-pressed={isLeftDoorOpen}
                                className={`pointer-events-auto absolute inset-y-0 left-0 w-1/2 touch-none cursor-grab overflow-hidden p-0 transition-transform duration-500 ease-out active:cursor-grabbing ${
                                    hasGlassDoors
                                        ? 'border-y-[0.35rem] border-l-[0.35rem] border-r-[0.18rem] border-[#8b4a16] bg-sky-100/16 shadow-[inset_0_0_1.1rem_rgba(255,255,255,0.2),inset_0_0_0_1px_rgba(255,255,255,0.42),0_0.3rem_0.75rem_rgba(0,0,0,0.18)] backdrop-blur-[1px]'
                                        : 'border-0 bg-[#9c4f16] shadow-[inset_0_0_1.5rem_rgba(0,0,0,0.32)]'
                                } ${isLeftDoorOpen ? '-translate-x-[84%]' : 'translate-x-0'}`}
                                onClick={() => {
                                    if (doorDragDidToggleRef.current.delete(leftDoorId)) return;
                                    toggleDoor(leftDoorId);
                                }}
                                onPointerDown={(event) => {
                                    doorDragStartRef.current[leftDoorId] = event.clientX;
                                    event.currentTarget.setPointerCapture(event.pointerId);
                                }}
                                onPointerMove={(event) => {
                                    const startX = doorDragStartRef.current[leftDoorId];
                                    if (startX === undefined) return;
                                    const distance = event.clientX - startX;
                                    const shouldToggle = isLeftDoorOpen ? distance > 24 : distance < -24;
                                    if (shouldToggle) {
                                        toggleDoor(leftDoorId);
                                        doorDragDidToggleRef.current.add(leftDoorId);
                                        delete doorDragStartRef.current[leftDoorId];
                                    }
                                }}
                                onPointerUp={(event) => {
                                    delete doorDragStartRef.current[leftDoorId];
                                    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
                                        event.currentTarget.releasePointerCapture(event.pointerId);
                                    }
                                }}
                                onPointerCancel={() => {
                                    delete doorDragStartRef.current[leftDoorId];
                                }}
                            >
                                {hasGlassDoors ? (
                                    <>
                                        <div className="absolute inset-[0.28rem] rounded-[0.08rem] border border-white/35 bg-[linear-gradient(118deg,rgba(255,255,255,0.38)_0%,rgba(255,255,255,0.08)_34%,rgba(125,211,252,0.08)_62%,rgba(255,255,255,0.2)_100%)]" />
                                        <div className="absolute inset-y-[0.28rem] left-[0.45rem] w-[0.22rem] rounded-full bg-[#6f3811]/85 shadow-[0.25rem_0_0_rgba(255,255,255,0.12)]" />
                                        <div className="absolute inset-y-[0.28rem] right-[0.3rem] w-[0.18rem] bg-[#6f3811]/85" />
                                    </>
                                ) : (
                                    <>
                                        <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(40,16,4,0.22),transparent_26%,rgba(255,210,139,0.16)_66%,rgba(22,9,2,0.18))]" />
                                        <div className="absolute inset-0 opacity-20 bg-[repeating-linear-gradient(88deg,transparent_0,transparent_1.2rem,rgba(75,32,8,0.85)_1.26rem,rgba(75,32,8,0.85)_1.32rem)]" />
                                    </>
                                )}
                                <div className="absolute right-[13%] top-1/2 h-9 w-1 -translate-y-1/2 rounded-full bg-gradient-to-r from-[#d9d9d9] via-white to-[#7a7a7a] shadow-[0_1px_4px_rgba(0,0,0,0.45)]" />
                            </button>
                            <button
                                type="button"
                                aria-label={`${isRightDoorOpen ? 'Close' : 'Open'} right door of cabinet shelf ${shelfIdx + 1}`}
                                aria-pressed={isRightDoorOpen}
                                className={`pointer-events-auto absolute inset-y-0 right-0 w-1/2 touch-none cursor-grab overflow-hidden p-0 transition-transform duration-500 ease-out active:cursor-grabbing ${
                                    hasGlassDoors
                                        ? 'border-y-[0.35rem] border-l-[0.18rem] border-r-[0.35rem] border-[#8b4a16] bg-sky-100/16 shadow-[inset_0_0_1.1rem_rgba(255,255,255,0.2),inset_0_0_0_1px_rgba(255,255,255,0.42),0_0.3rem_0.75rem_rgba(0,0,0,0.18)] backdrop-blur-[1px]'
                                        : 'border-0 border-l-[3px] border-[#2c1607] bg-[#9c4f16] shadow-[inset_0_0_1.5rem_rgba(0,0,0,0.32)]'
                                } ${isRightDoorOpen ? 'translate-x-[84%]' : 'translate-x-0'}`}
                                onClick={() => {
                                    if (doorDragDidToggleRef.current.delete(rightDoorId)) return;
                                    toggleDoor(rightDoorId);
                                }}
                                onPointerDown={(event) => {
                                    doorDragStartRef.current[rightDoorId] = event.clientX;
                                    event.currentTarget.setPointerCapture(event.pointerId);
                                }}
                                onPointerMove={(event) => {
                                    const startX = doorDragStartRef.current[rightDoorId];
                                    if (startX === undefined) return;
                                    const distance = event.clientX - startX;
                                    const shouldToggle = isRightDoorOpen ? distance < -24 : distance > 24;
                                    if (shouldToggle) {
                                        toggleDoor(rightDoorId);
                                        doorDragDidToggleRef.current.add(rightDoorId);
                                        delete doorDragStartRef.current[rightDoorId];
                                    }
                                }}
                                onPointerUp={(event) => {
                                    delete doorDragStartRef.current[rightDoorId];
                                    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
                                        event.currentTarget.releasePointerCapture(event.pointerId);
                                    }
                                }}
                                onPointerCancel={() => {
                                    delete doorDragStartRef.current[rightDoorId];
                                }}
                            >
                                {hasGlassDoors ? (
                                    <>
                                        <div className="absolute inset-[0.28rem] rounded-[0.08rem] border border-white/35 bg-[linear-gradient(118deg,rgba(255,255,255,0.32)_0%,rgba(255,255,255,0.07)_36%,rgba(125,211,252,0.08)_62%,rgba(255,255,255,0.22)_100%)]" />
                                        <div className="absolute inset-y-[0.28rem] left-[0.3rem] w-[0.18rem] bg-[#6f3811]/85" />
                                        <div className="absolute inset-y-[0.28rem] right-[0.45rem] w-[0.22rem] rounded-full bg-[#6f3811]/85 shadow-[-0.25rem_0_0_rgba(255,255,255,0.12)]" />
                                    </>
                                ) : (
                                    <>
                                        <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(22,9,2,0.18),rgba(255,217,151,0.12)_54%,transparent_78%,rgba(40,16,4,0.22))]" />
                                        <div className="absolute inset-0 opacity-20 bg-[repeating-linear-gradient(88deg,transparent_0,transparent_1.2rem,rgba(75,32,8,0.85)_1.26rem,rgba(75,32,8,0.85)_1.32rem)]" />
                                    </>
                                )}
                                <div className="absolute left-[13%] top-1/2 h-9 w-1 -translate-y-1/2 rounded-full bg-gradient-to-r from-[#d9d9d9] via-white to-[#7a7a7a] shadow-[0_1px_4px_rgba(0,0,0,0.45)]" />
                            </button>
                        </div>
                    </div>
                    );
                })}
            </div>

            {/* Cabinet Base Foot */}
            <div className="h-6 w-full bg-[#8d5d17] shrink-0 z-30 shadow-[0_-4px_10px_rgba(0,0,0,0.5)]" />
        </div>
    );
};

export default Cabinet;
