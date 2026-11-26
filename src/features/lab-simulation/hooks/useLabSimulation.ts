import { useState, useEffect, useCallback, useRef } from 'react';
import type { ApparatusItem, Position } from '../../../shared/types/lab';

const REAGENT_BOTTLE_SIZE_REM = { width: 6.25, height: 9.375 };

export const useLabSimulation = (
    apparatusList: ApparatusItem[],
    setApparatusList: React.Dispatch<React.SetStateAction<ApparatusItem[]>>,
    containerSize: { width: number, height: number }
) => {
    const [pouringId, setPouringId] = useState<string | null>(null);
    const animationFramesRef = useRef<number[]>([]);

    // Cleanup animations on unmount or when the hook dependencies change significantly
    useEffect(() => {
        return () => {
            animationFramesRef.current.forEach(id => cancelAnimationFrame(id));
            animationFramesRef.current = [];
        };
    }, []);

    const getAbsolutePos = useCallback(function resolveAbsolutePos(item: ApparatusItem): Position {
        if (!item.parentId) {
            // If the item is stored in the cabinet, its world position is effectively the cabinet area
            return item.isStored ? { x: 95, y: 50 } : item.initialPos;
        }
        const parent = apparatusList.find(a => a.id === item.parentId);
        if (!parent) return item.initialPos;

        const parentAbsPos = resolveAbsolutePos(parent);
        
        let scaleX = 100 / containerSize.width; 
        let scaleY = 150 / containerSize.height; 

        if (parent.type === 'test-tube-rack') {
            const isScaled = !parent.isStored;
            const holeCount = parent.holeCount || 8;
            const rackWidthPx = ((isScaled ? 315 : 252) / 8) * holeCount + 40;
            scaleX = rackWidthPx / 16 / 100;
            scaleY = (isScaled ? 126 : 105) / 16 / 100;
        } else if (parent.type === 'test-tube') {
            scaleX = 34.5 / 16 / 100; // Visual width is 34.5px
            scaleY = 150 / 16 / 100; 
        } else if (parent.type === 'beaker') {
            scaleX = 7.5 / 100;
            scaleY = 7 / 100;
        } else if (parent.type === 'funnel') {
            scaleX = 200 / 16 / 100; // 12.5rem = 200px
            scaleY = 200 / 16 / 100;
        } else if (parent.type === 'mortar') {
            scaleX = 140 / 16 / 100; // 8.75rem visual width
            scaleY = 140 / 16 / 100;
        } else if (parent.type === 'reagent-bottle') {
            scaleX = REAGENT_BOTTLE_SIZE_REM.width / 100;
            scaleY = REAGENT_BOTTLE_SIZE_REM.height / 100;
        }

        return {
            x: parentAbsPos.x + (item.initialPos.x * scaleX),
            y: parentAbsPos.y + (item.initialPos.y * scaleY)
        };
    }, [apparatusList, containerSize]);

    // Agitation & Grinding Logic
    useEffect(() => {
        const interval = setInterval(() => {
            setApparatusList(prev => {
                let changed = false;
                
                // 1. Find Pestle
                const pestle = prev.find(a => a.type === 'pestle' && !a.isStored);

                const next = prev.map(item => {
                    // Decay Agitation
                    if (item.agitationLevel && item.agitationLevel > 0) {
                        changed = true;
                        return { ...item, agitationLevel: Math.max(0, item.agitationLevel - 1) };
                    }

                    // Grinding Logic: Moved to Layout.tsx for manual distance-based tracking
                    if (item.type === 'mortar' && pestle && !item.isStored) {
                        return item;
                    }

                    // pH Meter Logic: If probe is in liquid
                    if (item.type === 'ph-meter' && !item.isStored) {
                        const probePos = { x: item.initialPos.x + 0.5, y: item.initialPos.y + 14.5 };
                        const target = prev.find(a => {
                            if ((a.type === 'test-tube' || a.type === 'beaker') && a.fullness > 0) {
                                const pos = getAbsolutePos(a);
                                const dist = Math.hypot(pos.x - probePos.x, pos.y - probePos.y);
                                return dist < 5;
                            }
                            return false;
                        });

                        if (target) {
                            changed = true;
                            // Map chemical type to pH
                            let phValue = 7.0;
                            if (target.chemicalType === 'acid') phValue = 3.2 + (Math.random() * 0.4);
                            else if (target.chemicalType === 'base') phValue = 10.5 + (Math.random() * 0.4);
                            else phValue = 7.0 + (Math.random() * 0.2 - 0.1);
                            
                            // If it's the mortar extract, it's acidic?
                            if (target.type === 'mortar') phValue = 4.5;

                            return { ...item, ph: phValue, isDipped: true };
                        } else if (item.isDipped) {
                            changed = true;
                            return { ...item, isDipped: false };
                        }
                    }

                    return item;
                });
                return changed ? next : prev;
            });
        }, 300);
        return () => clearInterval(interval);
    }, [setApparatusList, getAbsolutePos]);

    const triggerPouring = useCallback((fromId: string, toId: string, forcedRotation?: number, forcedTargetDist: number | null = null) => {
        if (pouringId) return;

        const sourceItem = apparatusList.find(a => a.id === fromId);
        const targetItem = apparatusList.find(a => a.id === toId);

        if (!sourceItem || !targetItem) {
            return;
        }

        const isTrashDisposal = sourceItem.type === 'mortar' && targetItem.type === 'trash-can';
        const residueFullness = isTrashDisposal
            ? Math.max(sourceItem.fullness || 0, sourceItem.petalLevel || 0, sourceItem.grindLevel ? 18 : 0)
            : sourceItem.fullness;

        // Mortar fullness check: Extraction with 20% water is valid
        if (residueFullness <= 0) {
            return;
        }

        setPouringId(fromId);

        const isPetals = sourceItem.type === 'hibiscus-petals' || sourceItem.type === 'petri-dish';
        const isFiltration = sourceItem.type === 'mortar' && targetItem.type === 'funnel';
        const isDecanting = sourceItem.type === 'mortar' && targetItem.type === 'beaker';
        const isWashBottle = sourceItem.id === 'beaker-water';

        // Filtration Step: Mortar -> Funnel
        if (isFiltration) {
            const hasPaper = targetItem.hasPaper || apparatusList.some(a => a.parentId === targetItem.id && a.type === 'filter-paper');
            if (!hasPaper) {
                // We'll still allow the tilt animation but no liquid transfer will happen if paper is missing
            }
        }

        const startFullness = residueFullness;
        const isReagentBottle = sourceItem.type === 'reagent-bottle';
        
        const tiltDuration = isWashBottle ? 0 : 400; 
        const transferDuration = isWashBottle ? 520 : 2000;
        const totalDuration = tiltDuration + transferDuration + tiltDuration;
        const totalToTransfer = isWashBottle
            ? Math.min(startFullness, targetItem.type === 'mortar' ? 10 : 5)
            : startFullness * ((fromId === 'beaker-water' && toId === 'mortar-1') ? 0.2 : 1.0);
        
        // Starting rotation from the snap, target is 15 degrees deeper for realism
        const startRotation = forcedRotation !== undefined ? forcedRotation : 0;
        const targetRotation = isWashBottle
            ? 0
            : forcedRotation !== undefined 
            ? (forcedRotation > 0 ? forcedRotation + 15 : forcedRotation - 15) 
            : (isPetals ? (startRotation < 0 ? -60 : 60) : -45);

        const startTime = performance.now();

        const animate = (currentTime: number) => {
            const elapsed = currentTime - startTime;
            const pourElapsed = Math.max(0, elapsed - tiltDuration);

            setApparatusList(prev => {
                const progress = Math.min(1, pourElapsed / transferDuration);
                // Find actual target (Liquid Receiver)
                let actualTarget: ApparatusItem | undefined;
                if (isFiltration) {
                    // Look for beaker under funnel (parent or proximity)
                    actualTarget = prev.find(a => a.type === 'beaker' && (a.id === targetItem.parentId || a.id === targetItem.id));
                    if (!actualTarget) {
                        // Fallback: Proximity check for beaker under funnel
                        const funnelPos = targetItem.initialPos;
                        actualTarget = prev.find(a => a.type === 'beaker' && Math.hypot(a.initialPos.x - funnelPos.x, a.initialPos.y - funnelPos.y) < 15);
                    }
                } else if (!isTrashDisposal) {
                    actualTarget = prev.find(a => a.id === toId);
                }

                return prev.map(item => {
                    // 1. Update Source Item
                    if (item.id === fromId) {
                        let rotation = isWashBottle ? (item.rotation || 0) : 0;
                        if (!isReagentBottle && !isWashBottle) {
                            rotation = elapsed < tiltDuration
                                ? startRotation + (elapsed / tiltDuration) * (targetRotation - startRotation)
                                : elapsed > (tiltDuration + transferDuration)
                                    ? targetRotation + ((elapsed - (tiltDuration + transferDuration)) / tiltDuration) * -targetRotation
                                    : targetRotation;
                        }

                        const currentFullness = item.isInfinity ? startFullness : Math.max(startFullness - totalToTransfer, startFullness - (progress * totalToTransfer));
                        const currentPetalLevel = isPetals ? Math.max(0, (sourceItem.petalLevel || 0) * (1 - progress)) : (item.petalLevel || 0);

                        return {
                            ...item,
                            rotation,
                            fullness: isTrashDisposal ? Math.max(0, (sourceItem.fullness || 0) * (1 - progress)) : currentFullness,
                            petalLevel: isTrashDisposal ? Math.max(0, (sourceItem.petalLevel || 0) * (1 - progress)) : currentPetalLevel,
                            pouringProgress: pourElapsed,
                            targetDistance: isReagentBottle ? 75 : (forcedTargetDist !== undefined && forcedTargetDist !== null ? forcedTargetDist : (isFiltration || isTrashDisposal ? 30 : (item.targetDistance || 150)))
                        };
                    }

                    // 2. Update Actual Target (Liquid Receiver)
                    if (actualTarget && item.id === actualTarget.id) {
                        if (pourElapsed > 0 && pourElapsed < transferDuration) {
                            const updatedItem = { ...item };

                            if (isPetals && item.type === 'mortar') {
                                updatedItem.petalLevel = Math.min(100, (item.petalLevel || 0) + (100 / transferDuration * 16));
                            } else if (isFiltration) {
                                updatedItem.fullness = Math.min(85, Math.max(item.fullness || 0, progress * 85));
                                updatedItem.chemicalType = 'indicator';
                                updatedItem.label = 'Hibiscus Extract';
                                updatedItem.hasIndicator = true;
                                updatedItem.ph = 7.0;
                            } else if (isDecanting) {
                                updatedItem.fullness = Math.min(85, Math.max(item.fullness || 0, progress * 85));
                                updatedItem.chemicalType = 'indicator';
                                updatedItem.label = 'Hibiscus Extract';
                                updatedItem.hasIndicator = true;
                                updatedItem.ph = 7.0;
                            } else {
                                updatedItem.fullness = Math.min(100, (item.fullness || 0) + (totalToTransfer / transferDuration * 16));
                                const isWaterSource = sourceItem.id === 'beaker-water' || /water/i.test(sourceItem.label || '');
                                const targetIsEmptyOrWater = !item.label || item.label === 'Empty Beaker' || /water/i.test(item.label) || (item.fullness || 0) <= 0;
                                if (isWaterSource && targetIsEmptyOrWater && (item.type === 'beaker' || item.type === 'test-tube')) {
                                    updatedItem.chemicalType = 'neutral';
                                    updatedItem.label = 'Water';
                                }
                            }
                            return updatedItem;
                        }
                    }

                    // 3. Update Visual Target (Funnel)
                    if (isFiltration && item.id === targetItem.id) {
                        if (pourElapsed > 0 && pourElapsed < transferDuration) {
                            return { 
                                ...item, 
                                petalLevel: Math.min(100, (item.petalLevel || 0) + (100 / transferDuration * 16)),
                                pouringProgress: pourElapsed,
                                chemicalType: sourceItem.chemicalType
                            };
                        }
                    }

                    // 4. Update Filter Paper
                    if (isFiltration && item.type === 'filter-paper' && item.parentId === targetItem.id) {
                        if (pourElapsed > 0) {
                            const residueLevel = Math.max(item.fullness || 0, Math.min(100, progress * 100));
                            return {
                                ...item,
                                fullness: residueLevel,
                                chemicalType: sourceItem.chemicalType || 'indicator',
                                label: 'Residue',
                            };
                        }
                    }

                    return item;
                });
            });

            if (elapsed < totalDuration) {
                const id = requestAnimationFrame(animate);
                animationFramesRef.current.push(id);
            } else {
                setPouringId(null);
                setApparatusList(prev => {
                    const extractReceiverId = isFiltration
                        ? prev.find(item => item.id === targetItem.id)?.parentId
                        : isDecanting
                            ? targetItem.id
                            : undefined;

                    return prev.map(item => {
                        if (item.id === fromId) {
                            return {
                                ...item,
                                rotation: isWashBottle ? (item.rotation || 0) : 0,
                                pouringProgress: 0,
                                streamAngle: isWashBottle ? 0 : item.streamAngle,
                                fullness: isTrashDisposal ? 0 : item.fullness,
                                petalLevel: isTrashDisposal ? 0 : item.petalLevel,
                                grindLevel: isTrashDisposal ? 0 : item.grindLevel,
                            };
                        }
                        if (extractReceiverId && item.id === extractReceiverId) {
                            return {
                                ...item,
                                fullness: 85,
                                chemicalType: 'indicator',
                                label: 'Hibiscus Extract',
                                hasIndicator: true,
                                ph: 7.0
                            };
                        }
                        return item;
                    });
                });
                // Clean up finished frame
                animationFramesRef.current = animationFramesRef.current.filter(fid => fid !== currentFrameId);
            }
        };

        const currentFrameId = requestAnimationFrame(animate);
        animationFramesRef.current.push(currentFrameId);
    }, [pouringId, apparatusList, setApparatusList]);


    const updateSqueezeTarget = useCallback((id: string, distance: number) => {
        setApparatusList(prev => prev.map(item =>
            item.id === id ? { ...item, targetDistance: distance } : item
        ));
    }, [setApparatusList]);



    const triggerDropperSqueeze = useCallback((dropperId: string) => {
        const dropper = apparatusList.find(a => a.id === dropperId);
        if (!dropper || dropper.type !== 'dropper') return;

        const dropperAbsPos = getAbsolutePos(dropper);
        // Offset to find the actual tip of the dropper (Dropper is 40x120, tip is bottom-center)
        const tipX = dropperAbsPos.x + 1.05;
        const tipY = dropperAbsPos.y + 6.05;

        // Animate squeeze
        setApparatusList(prev => prev.map(a => a.id === dropperId ? { ...a, isSqueezed: true } : a));

        // Find targets using absolute coordinates. 
        // Case 1: Prioritize parent bottle if snapped (even if stored)
        const isDropperTipTouchingSource = (source: ApparatusItem) => {
            const pos = getAbsolutePos(source);
            if (source.type === 'beaker') {
                if (source.label !== 'Hibiscus Extract' || (source.fullness || 0) <= 0) return false;
                const width = 7.5;
                const height = 7;
                const horizontalTouch = tipX >= pos.x - 0.8 && tipX <= pos.x + width + 0.8;
                const verticalTouch = tipY >= pos.y - 1.5 && tipY <= pos.y + height + 2.0;
                return horizontalTouch && verticalTouch;
            }

            return Math.hypot(pos.x - tipX, pos.y - tipY) < 10;
        };

        let possibleBottle = apparatusList.find(a =>
            a.id === dropper.parentId &&
            (a.type === 'reagent-bottle' || a.type === 'beaker') &&
            (a.type !== 'beaker' || isDropperTipTouchingSource(a))
        );
        if (!possibleBottle) {
            possibleBottle = apparatusList.find(a => {
                if ((a.type !== 'reagent-bottle' && a.type !== 'beaker') || a.isStored) return false;
                return isDropperTipTouchingSource(a);
            });
        }

        const isDropperTipTouchingTube = (tube: ApparatusItem) => {
            const pos = getAbsolutePos(tube);
            const tubeWidth = 34.5 / 16;
            return tipX >= pos.x - 1.5 &&
                tipX <= pos.x + tubeWidth + 1.5 &&
                tipY >= pos.y - 3.0 &&
                tipY <= pos.y + 9.0;
        };

        // Use parent tube if snapped, otherwise use direct tip contact.
        let possibleTube = apparatusList.find(a => a.id === dropper.parentId && a.type === 'test-tube');
        if (!possibleTube) {
            possibleTube = apparatusList.find(a => {
                if (a.isStored || a.type !== 'test-tube') return false;
                return isDropperTipTouchingTube(a);
            });
        }

        setTimeout(() => {
            setApparatusList(prev => {
                const currentDropper = prev.find(d => d.id === dropperId);
                const isReturningToSource = !!possibleBottle &&
                    (currentDropper?.fullness || 0) > 0 &&
                    (possibleBottle.type === 'beaker'
                        ? currentDropper?.label === 'Hibiscus Extract'
                        : currentDropper?.label === possibleBottle.label);
                const isPickingExtract = !!possibleBottle &&
                    possibleBottle.type === 'beaker' &&
                    (currentDropper?.fullness === 0 || currentDropper?.fullness === undefined);
                const extractPickupAmount = 6.25;
                const next = prev.map(a => {
                    if (a.id === dropperId && isReturningToSource) {
                        return { ...a, fullness: 0, isSqueezed: false };
                    }

                    if (isReturningToSource && a.id === possibleBottle?.id && a.type === 'beaker') {
                        const nextFullness = Math.min(100, (a.fullness || 0) + extractPickupAmount);
                        return {
                            ...a,
                            fullness: nextFullness,
                            label: 'Hibiscus Extract',
                            chemicalType: 'indicator' as const,
                            hasIndicator: true
                        };
                    }

                    // Case 1: Fill from bottle or beaker
                    if (a.id === dropperId && possibleBottle && (a.fullness === 0 || a.fullness === undefined)) {
                        // If it's a beaker, it's the natural indicator
                        const isNaturalIndicator = possibleBottle.type === 'beaker';
                        return { 
                            ...a, 
                            fullness: 60, 
                            chemicalType: isNaturalIndicator ? 'neutral' : possibleBottle.chemicalType, 
                            label: isNaturalIndicator ? 'Hibiscus Extract' : possibleBottle.label, 
                            isSqueezed: false 
                        };
                    }

                    if (isPickingExtract && a.id === possibleBottle?.id && a.type === 'beaker') {
                        const nextFullness = Math.max(0, (a.fullness || 0) - extractPickupAmount);
                        return {
                            ...a,
                            fullness: nextFullness,
                            label: nextFullness <= 0 ? 'Empty Beaker' : a.label,
                            chemicalType: nextFullness <= 0 ? undefined : a.chemicalType,
                            hasIndicator: nextFullness <= 0 ? false : a.hasIndicator
                        };
                    }
                    
                    // Case 2: Empty into tube
                    if (a.id === dropperId && possibleTube && (a.fullness || 0) > 0) {
                        return { ...a, fullness: 0, isSqueezed: false };
                    }
                    if (a.id === possibleTube?.id && possibleTube && (currentDropper?.fullness || 0) > 0) {
                        // If adding an Indicator to a sample, preserve the sample's chemistry but update label to trigger color change
                        const isAddingIndicator = currentDropper?.chemicalType === 'indicator' || currentDropper?.label === 'Hibiscus Extract' || currentDropper?.hasIndicator;
                        const newChemicalType = isAddingIndicator ? (a.chemicalType || currentDropper?.chemicalType) : currentDropper?.chemicalType;
                        const newLabel = (isAddingIndicator && (a.fullness || 0) > 0) ? a.label : currentDropper?.label;
                        const hasIndicator = a.hasIndicator || isAddingIndicator;

                        return { 
                            ...a, 
                            fullness: Math.min(isAddingIndicator ? 60 : 100, (a.fullness || 0) + 40), 
                            chemicalType: newChemicalType,
                            label: newLabel,
                            hasIndicator: hasIndicator
                        };
                    }

                    if (a.id === dropperId) return { ...a, isSqueezed: false };
                    return a;
                });
                return next;
            });
        }, 300);
    }, [apparatusList, setApparatusList, getAbsolutePos]);

    const triggerLitmusDip = useCallback((litmusId: string) => {
        setApparatusList(prev => {
            let changed = false;
            const next = prev.map(a => {
            if (a.id === litmusId && a.type === 'litmus-paper') {
                const getAbsolutePosFromList = (item: ApparatusItem): Position => {
                    if (!item.parentId) return item.isStored ? { x: 95, y: 50 } : item.initialPos;
                    const parent = prev.find(candidate => candidate.id === item.parentId);
                    if (!parent) return item.initialPos;
                    const parentAbsPos = getAbsolutePosFromList(parent);

                    let scaleX = 100 / containerSize.width;
                    let scaleY = 150 / containerSize.height;

                    if (parent.type === 'test-tube-rack') {
                        const isScaled = !parent.isStored;
                        const holeCount = parent.holeCount || 8;
                        const rackWidthPx = ((isScaled ? 315 : 252) / 8) * holeCount + 40;
                        scaleX = rackWidthPx / 16 / 100;
                        scaleY = (isScaled ? 126 : 105) / 16 / 100;
                    } else if (parent.type === 'test-tube') {
                        scaleX = 34.5 / 16 / 100;
                        scaleY = 150 / 16 / 100;
                    } else if (parent.type === 'beaker') {
                        scaleX = 7.5 / 100;
                        scaleY = 7 / 100;
                    } else if (parent.type === 'funnel') {
                        scaleX = 200 / 16 / 100;
                        scaleY = 200 / 16 / 100;
                    } else if (parent.type === 'mortar') {
                        scaleX = 140 / 16 / 100;
                        scaleY = 140 / 16 / 100;
                    }

                    return {
                        x: parentAbsPos.x + (item.initialPos.x * scaleX),
                        y: parentAbsPos.y + (item.initialPos.y * scaleY)
                    };
                };

                const litmusAbsPos = getAbsolutePosFromList(a);
                const litmusTip = { x: litmusAbsPos.x + 0.25, y: litmusAbsPos.y + 3.6 };
                const parentTube = prev.find(p => p.id === a.parentId && p.type === 'test-tube') || prev.find(p => {
                    if (p.isStored || p.type !== 'test-tube') return false;
                    const tubePos = getAbsolutePosFromList(p);
                    const tubeOpening = {
                        x: tubePos.x + (34.5 / 16) / 2,
                        y: tubePos.y + 0.4
                    };
                    return Math.hypot(litmusTip.x - tubeOpening.x, litmusTip.y - tubeOpening.y) <= 1.8;
                });
                if (parentTube) {
                    if (!parentTube.fullness || parentTube.fullness <= 0) return a;

                    const tubeHeightRem = 115 / 16;
                    const parentTubeAbsPos = getAbsolutePosFromList(parentTube);
                    const litmusTipY = litmusTip.y - parentTubeAbsPos.y;
                    const liquidSurfaceY = ((95 - parentTube.fullness * 0.9) / 100) * tubeHeightRem;
                    const isSnappedIntoTube = a.parentId === parentTube.id;

                    if (!isSnappedIntoTube && litmusTipY < liquidSurfaceY) return a;

                    let newColor = a.litmusColor;
                    if (a.originalLitmusColor === 'blue' && parentTube.chemicalType === 'acid') {
                        newColor = 'red';
                    } else if (a.originalLitmusColor === 'red' && parentTube.chemicalType === 'base') {
                        newColor = 'blue';
                    }
                    if (a.isDipped && a.litmusColor === newColor && a.lastDippedTubeId === parentTube.id) {
                        return a;
                    }
                    changed = true;
                    return { ...a, isDipped: true, litmusColor: newColor, lastDippedTubeId: parentTube.id };
                }
            }
            return a;
            });
            return changed ? next : prev;
        });
    }, [containerSize, setApparatusList]);

    useEffect(() => {
        apparatusList
            .filter(item =>
                item.type === 'litmus-paper' &&
                (!!item.parentId || !item.isStored)
            )
            .forEach(item => triggerLitmusDip(item.id));
    }, [apparatusList, triggerLitmusDip]);

    const triggerSqueeze = useCallback((fromId: string, toId: string, targetDist?: number) => {
        if (pouringId) return;

        const sourceItem = apparatusList.find(a => a.id === fromId);
        if (!sourceItem || sourceItem.fullness <= 0) return;

        setApparatusList(prev => prev.map(item =>
            item.id === fromId ? { ...item, isSqueezed: true, targetDistance: targetDist || item.targetDistance || 150 } : item
        ));

        triggerPouring(fromId, toId, targetDist);

        setTimeout(() => {
            setApparatusList(prev => prev.map(item =>
                item.id === fromId ? { ...item, isSqueezed: false } : item
            ));
        }, 2000);
    }, [pouringId, triggerPouring, setApparatusList, apparatusList]);

    const triggerTearLitmus = useCallback((bookletId: string) => {
        const booklet = apparatusList.find(a => a.id === bookletId);
        if (!booklet || booklet.type !== 'litmus-booklet' || (booklet.fullness || 0) <= 0) return;

        // Decrement booklet count
        setApparatusList(prev => prev.map(a => a.id === bookletId ? { ...a, fullness: (a.fullness || 0) - 1 } : a));

        // Create new strip
        const newStrip: ApparatusItem = {
            id: `litmus-strip-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
            type: 'litmus-paper',
            litmusColor: booklet.litmusColor,
            originalLitmusColor: booklet.litmusColor?.includes('blue') ? 'blue' : 'red',
            // Spawn on the workbench center if booklet is stored, otherwise near the booklet
            initialPos: booklet.isStored ? { x: 45 + (Math.random() * 10 - 5), y: 35 + (Math.random() * 10 - 5) } : { 
                x: booklet.initialPos.x + 2, 
                y: booklet.initialPos.y + 2 
            },
            fullness: 100,
            isStored: false, 
        };

        setApparatusList(prev => [...prev, newStrip]);
    }, [apparatusList, setApparatusList]);

    const triggerFoldFilterPaper = useCallback((paperId: string) => {
        setApparatusList(prev => prev.map(a => {
            if (a.id === paperId && a.type === 'filter-paper') {
                const currentLevel = a.foldLevel || 0;
                if (currentLevel < 2) {
                    return { ...a, foldLevel: currentLevel + 1 };
                }
            }
            return a;
        }));
    }, [setApparatusList]);

    return {
        pouringId,
        triggerPouring,
        triggerSqueeze,
        triggerDropperSqueeze,
        triggerLitmusDip,
        triggerTearLitmus,
        triggerFoldFilterPaper,
        updateSqueezeTarget,
        getAbsolutePos
    };
};
