import React, { useRef, useEffect, useState } from 'react';
import FloatingTextBox from './FloatingTextBox';
import { SHAPE_TEMPLATES } from './ShapeTemplates';
import AudioStatusBar from './AudioStatusBar';
import { useNotesStore } from '../../store/notesStore';
import { Music } from 'lucide-react';

const NotesEditor: React.FC = () => {
    const {
        pages, activePageId, updatePage,
        sketchTool, inkColor, highlighterColor, strokeWidth,
        addTextBox, updateTextBox, deleteTextBox,
        cleanupTextBoxes, setActiveFloatingBoxId,
        selectionRect, setSelectionRect,
        setSelectedBoxIds, setSelectedStrokeIds, clearSelection,
        isInsideTable, setIsInsideTable,
        selectedBoxIds, selectedStrokeIds, selectionMode,
        lassoPath, setLassoPath,
        cursorMode, setCursorMode,
        pendingShape, setPendingShape,
        addStroke, updateStroke, updateMultipleStrokes, deleteMultipleStrokes,
        copyToClipboard, cutToClipboard, pasteFromClipboard, 
        updateMultipleTextBoxes, deleteMultipleTextBoxes,
        clipboard,
        setIsAudioStatusBarOpen, setActiveAudioId,
        isDarkMode, zoomLevel,
        undo, redo
    } = useNotesStore();


    const [contextMenu, setContextMenu] = useState<{ x: number, y: number } | null>(null);

    const canvasRef = useRef<HTMLCanvasElement>(null);
    const contentAreaRef = useRef<HTMLDivElement>(null);
    const [isDrawing, setIsDrawing] = useState(false);
    const [currentStroke, setCurrentStroke] = useState<{ id: string, points: { x: number, y: number }[] } | null>(null);
    const [isDraggingMarquee, setIsDraggingMarquee] = useState(false);
    const [isDraggingElements, setIsDraggingElements] = useState(false);
    const dragStart = useRef<{ x: number, y: number } | null>(null);
    const [dragOffset, setDragOffset] = useState<{ x: number, y: number } | null>(null);
    const elementOffsets = useRef<Record<string, { x: number, y: number }>>({});
    const strokeOffsets = useRef<Record<string, { x: number, y: number }[]>>({});
    const lastPos = useRef({ x: 0, y: 0 });
    const SHAPE_MARGIN = 12; // Must match ShapeTemplates.tsx margin

    const activePage = activePageId ? pages[activePageId] : null;
    const audioBox = activePage?.textBoxes?.find(b => b.type === 'audio');

    useEffect(() => {
        // Inject custom styles for tags
        const styleId = 'notes-editor-custom-styles';
        if (!document.getElementById(styleId)) {
            const style = document.createElement('style');
            style.id = styleId;
            style.innerHTML = `
                h1 {
                    font-size: 28px;
                    font-weight: 600;
                    margin: 20px 0 12px 0;
                    color: ${isDarkMode ? '#f3f2f1' : '#323130'};
                }
                h2 {
                    font-size: 22px;
                    font-weight: 600;
                    margin: 16px 0 8px 0;
                    color: ${isDarkMode ? '#f3f2f1' : '#323130'};
                }
                table {
                    border-collapse: collapse;
                    width: 100%;
                    margin: 16px 0;
                    border: 1px solid ${isDarkMode ? '#484644' : '#e1dfdd'};
                }
                td {
                    border: 1px solid ${isDarkMode ? '#484644' : '#e1dfdd'};
                    padding: 8px;
                    min-height: 1.5em;
                    color: ${isDarkMode ? '#f3f2f1' : '#323130'};
                }
                .audio-bookmark {
                    display: inline-flex;
                    align-items: center;
                    justify-content: center;
                    width: 20px;
                    height: 20px;
                    background-color: #0078D4;
                    color: white;
                    border-radius: 50%;
                    margin: 0 4px;
                    vertical-align: middle;
                    cursor: pointer;
                }
                .audio-bookmark:hover {
                    background-color: #106ebe;
                }
            `;
            document.head.appendChild(style);
        } else {
            const style = document.getElementById(styleId);
            if (style) {
                style.innerHTML = `
                    h1 { color: ${isDarkMode ? '#f3f2f1' : '#323130'}; }
                    h2 { color: ${isDarkMode ? '#f3f2f1' : '#323130'}; }
                    table { border-color: ${isDarkMode ? '#484644' : '#e1dfdd'}; }
                    td { border-color: ${isDarkMode ? '#484644' : '#e1dfdd'}; color: ${isDarkMode ? '#f3f2f1' : '#323130'}; }
                `;
            }
        }
        // Enable CSS for commands
        document.execCommand('styleWithCSS', false, 'true');

        return () => {
            setSelectionRect(null);
            setPendingShape(null);
        };
    }, []);

    useEffect(() => {
        const handleGlobalKeyDown = (e: KeyboardEvent) => {
            // Don't trigger if user is typing in an input or contenteditable
            const target = e.target as HTMLElement;
            const isEditing = target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable;
            
            const isMod = e.metaKey || e.ctrlKey;

            if (selectedBoxIds.length > 0 || selectedStrokeIds.length > 0) {
                if (e.key === 'Backspace' || e.key === 'Delete') {
                    if (!isEditing || selectedBoxIds.length > 1 || selectedStrokeIds.length > 0) {
                        e.preventDefault();
                        if (selectedBoxIds.length > 0) deleteMultipleTextBoxes(activePageId!, selectedBoxIds);
                        if (selectedStrokeIds.length > 0) deleteMultipleStrokes(activePageId!, selectedStrokeIds);
                    }
                } else if (isMod && e.key === 'c') {
                    if (!isEditing) {
                        e.preventDefault();
                        copyToClipboard(activePageId!, selectedBoxIds, selectedStrokeIds);
                    }
                } else if (isMod && e.key === 'x') {
                    if (!isEditing) {
                        e.preventDefault();
                        cutToClipboard(activePageId!, selectedBoxIds, selectedStrokeIds);
                    }
                }
            }

            if (isMod && e.key === 'v') {
                if (!isEditing) {
                    e.preventDefault();
                    pasteFromClipboard(activePageId!);
                }
            }

            if (isMod && e.key === 'z') {
                if (!isEditing) {
                    e.preventDefault();
                    if (e.shiftKey) {
                        redo();
                    } else {
                        undo();
                    }
                }
            } else if (isMod && e.key === 'y') {
                if (!isEditing) {
                    e.preventDefault();
                    redo();
                }
            }
        };


        window.addEventListener('keydown', handleGlobalKeyDown);

        return () => {
            window.removeEventListener('keydown', handleGlobalKeyDown);
        };
    }, [selectedBoxIds, selectedStrokeIds, activePageId, copyToClipboard, cutToClipboard, pasteFromClipboard, deleteMultipleTextBoxes, deleteMultipleStrokes, undo, redo]);


    const renderCanvas = () => {
        if (!canvasRef.current || !activePage) return;
        const ctx = canvasRef.current.getContext('2d');
        if (!ctx) return;

        ctx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);

        // Render strokes
        if (activePage.strokes) {
            activePage.strokes.forEach(stroke => {
                if (stroke.points.length < 2) return;
                
                ctx.beginPath();
                ctx.moveTo(stroke.points[0].x, stroke.points[0].y);
                for (let i = 1; i < stroke.points.length; i++) {
                    ctx.lineTo(stroke.points[i].x, stroke.points[i].y);
                }

                ctx.globalCompositeOperation = 'source-over';
                ctx.strokeStyle = stroke.color;
                ctx.globalAlpha = stroke.opacity;
                ctx.lineWidth = stroke.width;
                ctx.lineCap = stroke.tool === 'highlighter' ? 'square' : 'round';
                ctx.lineJoin = stroke.tool === 'highlighter' ? 'miter' : 'round';
                ctx.stroke();

                // Selection highlight
                if (selectedStrokeIds.includes(stroke.id)) {
                    ctx.save();
                    ctx.globalAlpha = 0.2;
                    ctx.lineWidth = stroke.width + 8;
                    ctx.strokeStyle = '#0078D4';
                    ctx.stroke();
                    ctx.restore();
                }
            });
        }

        // Handle current drawing stroke
        if (isDrawing && currentStroke) {
            const tool = sketchTool === 'highlighter' ? 'highlighter' : (sketchTool === 'rubber' ? 'rubber' : 'ink');
            
            ctx.beginPath();
            ctx.moveTo(currentStroke.points[0].x, currentStroke.points[0].y);
            for (let i = 1; i < currentStroke.points.length; i++) {
                ctx.lineTo(currentStroke.points[i].x, currentStroke.points[i].y);
            }

            if (tool === 'rubber') {
                ctx.globalCompositeOperation = 'destination-out';
                ctx.globalAlpha = 1.0;
                ctx.lineWidth = strokeWidth * 20;
            } else if (tool === 'highlighter') {
                ctx.globalCompositeOperation = 'source-over';
                ctx.strokeStyle = highlighterColor;
                ctx.globalAlpha = 0.4;
                ctx.lineWidth = strokeWidth * 16;
                ctx.lineCap = 'square';
                ctx.lineJoin = 'miter';
            } else {
                ctx.globalCompositeOperation = 'source-over';
                ctx.strokeStyle = inkColor;
                ctx.globalAlpha = 1.0;
                ctx.lineWidth = strokeWidth * 4;
                ctx.lineCap = 'round';
                ctx.lineJoin = 'round';
            }
            ctx.stroke();
        }

        // Overlay old sketchData image if present (backward compatibility)
        if (activePage.sketchData) {
            const img = new Image();
            img.onload = () => {
                ctx.save();
                ctx.globalAlpha = 1.0;
                ctx.drawImage(img, 0, 0);
                ctx.restore();
            };
            img.src = activePage.sketchData;
        }
    };

    useEffect(() => {
        if (activePage && canvasRef.current && contentAreaRef.current) {
            const rect = contentAreaRef.current.getBoundingClientRect();
            canvasRef.current.width = rect.width;
            canvasRef.current.height = rect.height;
            renderCanvas();
        }
    }, [activePageId, activePage?.strokes, isDrawing, currentStroke, selectedStrokeIds]);

    const saveSketch = () => {
        if (canvasRef.current && activePage) {
            const dataUrl = canvasRef.current.toDataURL();
            if (dataUrl !== activePage.sketchData) {
                updatePage(activePage.id, { sketchData: dataUrl });
            }
        }
    };

    const handleTitleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (activePage) {
            updatePage(activePage.id, { title: e.target.value });
        }
    };

    const handleTitleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            (e.target as HTMLInputElement).blur();
        }
    };

    const startDrawing = (e: React.MouseEvent | React.TouchEvent) => {
        if (!sketchTool || pendingShape) return;
        
        const rect = canvasRef.current?.getBoundingClientRect();
        if (!rect) return;
        const clientX = 'touches' in e ? e.touches[0].clientX : (e as React.MouseEvent).clientX;
        const clientY = 'touches' in e ? e.touches[0].clientY : (e as React.MouseEvent).clientY;
        const x = clientX - rect.left;
        const y = clientY - rect.top;

        if (sketchTool === 'rubber') {
            // Rubber logic: find and delete stroke under cursor
            if (activePage && activePage.strokes) {
                const strokeToDelete = activePage.strokes.find(stroke => 
                    stroke.points.some(p => Math.sqrt(Math.pow(p.x - x, 2) + Math.pow(p.y - y, 2)) < stroke.width * 2)
                );
                if (strokeToDelete) {
                    deleteMultipleStrokes(activePage.id, [strokeToDelete.id]);
                }
            }
            setIsDrawing(true); // To show feedback if we want, but rubber is discrete here
        } else {
            setIsDrawing(true);
            setCurrentStroke({
                id: Math.random().toString(36).substr(2, 9),
                points: [{ x, y }]
            });
        }
        
        lastPos.current = { x, y };
    };

    const draw = (e: React.MouseEvent | React.TouchEvent) => {
        if (!isDrawing || !sketchTool || !canvasRef.current) return;
        const rect = canvasRef.current.getBoundingClientRect();
        const clientX = 'touches' in e ? e.touches[0].clientX : (e as React.MouseEvent).clientX;
        const clientY = 'touches' in e ? e.touches[0].clientY : (e as React.MouseEvent).clientY;
        const x = clientX - rect.left;
        const y = clientY - rect.top;

        if (sketchTool === 'rubber') {
            if (activePage && activePage.strokes) {
                const strokeToDelete = activePage.strokes.find(stroke => 
                    stroke.points.some(p => Math.sqrt(Math.pow(p.x - x, 2) + Math.pow(p.y - y, 2)) < stroke.width * 2)
                );
                if (strokeToDelete) {
                    deleteMultipleStrokes(activePage.id, [strokeToDelete.id]);
                }
            }
        } else if (currentStroke) {
            setCurrentStroke({
                ...currentStroke,
                points: [...currentStroke.points, { x, y }]
            });
        }
        
        lastPos.current = { x, y };
    };

    const stopDrawing = () => {
        if (isDrawing) {
            if (currentStroke && activePage) {
                const tool = sketchTool === 'highlighter' ? 'highlighter' : 'ink';
                addStroke(activePage.id, {
                    id: currentStroke.id,
                    points: currentStroke.points,
                    color: tool === 'highlighter' ? highlighterColor : inkColor,
                    width: strokeWidth * (tool === 'highlighter' ? 16 : 4),
                    tool: tool,
                    opacity: tool === 'highlighter' ? 0.4 : 1.0
                });
            }
            setIsDrawing(false);
            setCurrentStroke(null);
        }
    };

    const handleContainerClick = (e: React.MouseEvent) => {
        // Only cleanup if clicking explicitly on the container, not during box creation
        const target = e.target as HTMLElement;
        if (target === e.currentTarget && activePage) {
            cleanupTextBoxes(activePage.id);
            setActiveFloatingBoxId(null);
            setPendingShape(null); // Clear pending shape on background click
        }
    };

    const handleContextMenu = (e: React.MouseEvent) => {
        if (!activePage) return;
        
        // If we right click on a box that isn't selected, select it
        const target = e.target as HTMLElement;
        const boxElement = target.closest('[data-box-id]');
        if (boxElement) {
            const boxId = boxElement.getAttribute('data-box-id');
            if (boxId && !selectedBoxIds.includes(boxId)) {
                setSelectedBoxIds([boxId]);
            }
        } else {
            // Check for strokes under right click
            const rect = contentAreaRef.current?.getBoundingClientRect();
            if (rect) {
                const x = (e.clientX - rect.left) / zoomLevel;
                const y = (e.clientY - rect.top) / zoomLevel;
                const strokeUnder = (activePage.strokes || []).find(s => 
                    s.points.some(p => Math.sqrt(Math.pow(p.x - x, 2) + Math.pow(p.y - y, 2)) < s.width * 2)
                );
                if (strokeUnder && !selectedStrokeIds.includes(strokeUnder.id)) {
                    setSelectedStrokeIds([strokeUnder.id]);
                }
            }
        }

        if (selectedBoxIds.length > 0 || selectedStrokeIds.length > 0 || clipboard) {
            e.preventDefault();
            const rect = contentAreaRef.current?.getBoundingClientRect();
            if (rect) {
                setContextMenu({
                    x: e.clientX - rect.left,
                    y: e.clientY - rect.top
                });
            }
        }
    };
    const handleContentAreaMouseDown = (e: React.MouseEvent) => {
        if (contextMenu) setContextMenu(null);
        if (!activePage || !contentAreaRef.current) return;
        const target = e.target as HTMLElement;
        const isBackground = target.id === 'content-area' || target === contentAreaRef.current || target.classList.contains('spacer-click-target');

        const rect = contentAreaRef.current.getBoundingClientRect();
        const x = (e.clientX - rect.left) / zoomLevel;
        const y = (e.clientY - rect.top) / zoomLevel;

        // Check if we clicked on a stroke to select or drag
        if (!['ink', 'highlighter', 'rubber'].includes(cursorMode)) {
            const strokeUnder = (activePage.strokes || []).find(s => 
                s.points.some(p => Math.sqrt(Math.pow(p.x - x, 2) + Math.pow(p.y - y, 2)) < s.width * 2)
            );
            
            if (strokeUnder) {
                const isAlreadySelected = selectedStrokeIds.includes(strokeUnder.id);
                if (!isAlreadySelected) {
                    if (!e.shiftKey && !e.metaKey && !e.ctrlKey) {
                        clearSelection();
                        setSelectedStrokeIds([strokeUnder.id]);
                    } else {
                        setSelectedStrokeIds([...selectedStrokeIds, strokeUnder.id]);
                    }
                }

                setIsDraggingElements(true);
                dragStart.current = { x, y };
                
                // Recalculate offsets for all selected elements (including the newly selected ones)
                const currentSelectedBoxIds = !isAlreadySelected && !e.shiftKey && !e.metaKey && !e.ctrlKey ? [] : selectedBoxIds;
                const currentSelectedStrokeIds = !isAlreadySelected && !e.shiftKey && !e.metaKey && !e.ctrlKey ? [strokeUnder.id] : (isAlreadySelected ? selectedStrokeIds : [...selectedStrokeIds, strokeUnder.id]);

                const bOffsets: Record<string, { x: number, y: number }> = {};
                currentSelectedBoxIds.forEach(id => {
                    const b = (activePage.textBoxes || []).find(box => box.id === id);
                    if (b) bOffsets[id] = { x: b.x - x, y: b.y - y };
                });
                elementOffsets.current = bOffsets;

                const sOffsets: Record<string, { x: number, y: number }[]> = {};
                currentSelectedStrokeIds.forEach(id => {
                    const s = (activePage.strokes || []).find(stroke => stroke.id === id);
                    if (s) sOffsets[id] = s.points.map(p => ({ x: p.x - x, y: p.y - y }));
                });
                strokeOffsets.current = sOffsets;
                return;
            }
        }
 
        if (isBackground) {
            e.preventDefault();
            e.stopPropagation();

            const rect = contentAreaRef.current.getBoundingClientRect();
            const x = e.clientX - rect.left;
            const y = e.clientY - rect.top;

            dragStart.current = { x, y };

            if (cursorMode === 'lasso') {
                setIsDraggingMarquee(true);
                setLassoPath([{ x, y }]);
            } else if (cursorMode === 'text') {
                setIsDraggingMarquee(true); // Re-using this for marquee/text logic
            } else if (['ink', 'highlighter', 'rubber'].includes(cursorMode) && !pendingShape) {
                // Sketch tool handling... 
                // We'll let startDrawing handle this if zIndex is high enough
            }

            if (pendingShape) {
                setIsDraggingMarquee(true);
                clearSelection();
            }

            // Optional: cleanup other empty boxes when starting a new one
            cleanupTextBoxes(activePage.id);
            setActiveFloatingBoxId(null);
            // DO NOT automatically clear selection if we are in lasso mode or just clicks
            if (cursorMode === 'text') {
                clearSelection();
            }
        }
    };

    const handleContentAreaMouseMove = (e: React.MouseEvent) => {
        if (isDraggingElements && activePage && dragStart.current) {
            const rect = contentAreaRef.current?.getBoundingClientRect();
            if (!rect) return;
            const currentX = (e.clientX - rect.left) / zoomLevel;
            const currentY = (e.clientY - rect.top) / zoomLevel;

            const bUpdates: Record<string, Partial<any>> = {};
            Object.keys(elementOffsets.current).forEach(id => {
                const offset = elementOffsets.current[id];
                bUpdates[id] = {
                    x: currentX + offset.x,
                    y: currentY + offset.y
                };
            });
            if (Object.keys(bUpdates).length > 0) updateMultipleTextBoxes(activePage.id, bUpdates);

            const sUpdates: Record<string, Partial<any>> = {};
            Object.keys(strokeOffsets.current).forEach(id => {
                const offsets = strokeOffsets.current[id];
                sUpdates[id] = {
                    points: offsets.map(o => ({
                        x: currentX + o.x,
                        y: currentY + o.y
                    }))
                };
            });
            if (Object.keys(sUpdates).length > 0) updateMultipleStrokes(activePage.id, sUpdates);
            return;
        }

        if (!isDraggingMarquee || !dragStart.current || !contentAreaRef.current) return;

        const rect = contentAreaRef.current.getBoundingClientRect();
        const currentX = (e.clientX - rect.left) / zoomLevel;
        const currentY = (e.clientY - rect.top) / zoomLevel;

        if (selectionMode === 'lasso') {
            setLassoPath([...lassoPath, { x: currentX, y: currentY }]);
            return; // Square selection logic below is skipped
        }

        const x = Math.min(dragStart.current.x, currentX);
        const y = Math.min(dragStart.current.y, currentY);
        const width = Math.abs(dragStart.current.x - currentX);
        const height = Math.abs(dragStart.current.y - currentY);
 
        // Vector tracking for flips
        const flipX = currentX < dragStart.current.x;
        const flipY = currentY < dragStart.current.y;
 
        const newRect = { x, y, width, height, flipX, flipY };
        setSelectionRect(newRect);
 
        // Update selected elements in real-time
        if (activePage) {
            const selectedIds = (activePage.textBoxes || [])
                .filter(box => {
                    const boxX = box.x;
                    const boxY = box.y;
                    const boxW = box.width || 100;
                    const boxH = box.height || 50;
 
                    return (
                        boxX < x + width &&
                        boxX + boxW > x &&
                        boxY < y + height &&
                        boxY + boxH > y
                    );
                })
                .map(box => box.id);
            setSelectedBoxIds(selectedIds);

            const selectedStrokes = (activePage.strokes || [])
                .filter(stroke => {
                    return stroke.points.some(p => p.x >= x && p.x <= x + width && p.y >= y && p.y <= y + height);
                })
                .map(s => s.id);
            setSelectedStrokeIds(selectedStrokes);
        }
    };

    const isPointInPolygon = (point: { x: number, y: number }, polygon: { x: number, y: number }[]) => {
        let x = point.x, y = point.y;
        let inside = false;
        for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
            let xi = polygon[i].x, yi = polygon[i].y;
            let xj = polygon[j].x, yj = polygon[j].y;
            let intersect = ((yi > y) !== (yj > y))
                && (x < (xj - xi) * (y - yi) / (yj - yi) + xi);
            if (intersect) inside = !inside;
        }
        return inside;
    };

    const handleContentAreaMouseUp = (e: React.MouseEvent) => {
        if (isDraggingElements) {
            setIsDraggingElements(false);
            dragStart.current = null;
            return;
        }

        if (!isDraggingMarquee) return;

        if (cursorMode === 'lasso' && lassoPath.length > 2 && activePage) {
            const selectedIds = (activePage.textBoxes || [])
                .filter(box => {
                    const boxX = box.x;
                    const boxY = box.y;
                    const boxW = box.width || 100;
                    const boxH = box.height || 50;
 
                    const pointsToCheck = [
                        { x: boxX + boxW / 2, y: boxY + boxH / 2 },
                        { x: boxX, y: boxY },
                        { x: boxX + boxW, y: boxY },
                        { x: boxX, y: boxY + boxH },
                        { x: boxX + boxW, y: boxY + boxH }
                    ];
 
                    return pointsToCheck.some(p => isPointInPolygon(p, lassoPath));
                })
                .map(box => box.id);
            setSelectedBoxIds(selectedIds);

            const selectedStrokes = (activePage.strokes || [])
                .filter(stroke => {
                    return stroke.points.some(p => isPointInPolygon(p, lassoPath));
                })
                .map(s => s.id);
            setSelectedStrokeIds(selectedStrokes);
            setLassoPath([]);
        } else if (pendingShape && dragStart.current && activePage) {
            const shapeTemplate = SHAPE_TEMPLATES.find(s => s.id === pendingShape);
            if (shapeTemplate) {
                const isSignificantDrag = selectionRect && (selectionRect.width > 5 || selectionRect.height > 5);
                
                if (isSignificantDrag && selectionRect) {
                    const { x, y, width, height } = selectionRect;
                    const flipX = 'flipX' in selectionRect ? (selectionRect as any).flipX : false;
                    const flipY = 'flipY' in selectionRect ? (selectionRect as any).flipY : false;
                    
                    const boxWidth = width + SHAPE_MARGIN * 2;
                    const boxHeight = height + SHAPE_MARGIN * 2;
                    const svg = shapeTemplate.template(inkColor, boxWidth, boxHeight);
                    const dataUri = `data:image/svg+xml;base64,${btoa(svg)}`;
                    const transform = `transform: scaleX(${flipX ? -1 : 1}) scaleY(${flipY ? -1 : 1});`;
                    const content = `<img src="${dataUri}" style="width: ${boxWidth}px; height: ${boxHeight}px; display: block; ${transform}" />`;
                    addTextBox(activePage.id, x - SHAPE_MARGIN, y - SHAPE_MARGIN, content, 'shape', boxWidth, boxHeight);
                } else {
                    // Fallback for single click - default size 100x100
                    const width = 100;
                    const height = 100;
                    const x = dragStart.current.x - 50;
                    const y = dragStart.current.y - 50;
                    const boxWidth = width + SHAPE_MARGIN * 2;
                    const boxHeight = height + SHAPE_MARGIN * 2;
                    const svg = shapeTemplate.template(inkColor, boxWidth, boxHeight);
                    const dataUri = `data:image/svg+xml;base64,${btoa(svg)}`;
                    const content = `<img src="${dataUri}" style="width: ${boxWidth}px; height: ${boxHeight}px; display: block;" />`;
                    addTextBox(activePage.id, x - SHAPE_MARGIN, y - SHAPE_MARGIN, content, 'shape', boxWidth, boxHeight);
                }
            }
            setPendingShape(null);
            setIsDraggingMarquee(false);
            setSelectionRect(null);
            dragStart.current = null;
        } else if (cursorMode === 'text' && dragStart.current && activePage) {
            const isSignificantDrag = selectionRect && (selectionRect.width > 5 || selectionRect.height > 5);
            if (!isSignificantDrag) {
                // It was a click - create a new text box
                const x = dragStart.current.x - 15;
                const y = dragStart.current.y - 18;
                addTextBox(activePage.id, x, y);
            }
        }

        setIsDraggingMarquee(false);
        dragStart.current = null;
        setSelectionRect(null);
    };

    if (!activePage) {
        return (
            <div style={{
                ...styles.emptyContainer,
                backgroundColor: isDarkMode ? '#1e1e1e' : '#ffffff',
                color: isDarkMode ? '#a19f9d' : '#323130'
            }}>
                <div style={styles.emptyText}>Select a page or create a new one.</div>
            </div>
        );
    }


    // Calculate dynamic min-height for over-scroll
    const getContentMinHeight = () => {
        if (!activePage) return '100%';
        let maxPos = 0;
        
        // Check text boxes
        activePage.textBoxes?.forEach(box => {
            const h = box.height || 100; // Estimated height if missing
            maxPos = Math.max(maxPos, box.y + h);
        });
        
        // Check strokes
        activePage.strokes?.forEach(stroke => {
            stroke.points.forEach(p => {
                maxPos = Math.max(maxPos, p.y);
            });
        });
        
        // Add one page worth of space
        const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
        return Math.max(vh, maxPos + vh);
    };

    const containerMinHeight = getContentMinHeight();

    return (
        <div style={{
            ...styles.editorContainer,
            backgroundColor: isDarkMode ? '#1e1e1e' : '#ffffff',
            color: isDarkMode ? '#f3f2f1' : '#333333',
        }} onClick={handleContainerClick}>
            <div
                id="content-area"
                ref={contentAreaRef}
                onMouseDown={handleContentAreaMouseDown}
                onContextMenu={handleContextMenu}
                onMouseMove={handleContentAreaMouseMove}
                onMouseUp={handleContentAreaMouseUp}
                onMouseLeave={handleContentAreaMouseUp}
                style={{
                    ...styles.contentArea,
                    cursor: pendingShape ? 'crosshair' : 'text',
                    minHeight: containerMinHeight,
                    transform: `scale(${zoomLevel})`,
                    transformOrigin: 'top left',
                    width: `${100 / zoomLevel}%`,
                }}
            >
                <div style={styles.header}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                        <div style={{
                            ...styles.titleContainer,
                            borderBottomColor: isDarkMode ? '#484644' : '#c8c6c4'
                        }}>
                            <span style={styles.titleWidthSizer}>
                                {activePage.title}
                            </span>
                            <input
                                type="text"
                                value={activePage.title}
                                onChange={handleTitleChange}
                                onKeyDown={handleTitleKeyDown}
                                placeholder="Page Title"
                                style={{
                                    ...styles.titleInput,
                                    color: isDarkMode ? '#f3f2f1' : '#323130'
                                }}
                            />
                        </div>
                    </div>

                </div>
                <canvas
                    ref={canvasRef}
                    style={{
                        ...styles.canvas,
                        pointerEvents: (isDrawing || (['ink', 'highlighter', 'rubber'].includes(cursorMode) && !pendingShape)) ? 'auto' : 'none',
                        zIndex: isDrawing ? 10 : 0
                    }}
                    onMouseDown={startDrawing}
                    onMouseMove={draw}
                    onMouseUp={stopDrawing}
                    onMouseLeave={stopDrawing}
                    onTouchStart={startDrawing}
                    onTouchMove={draw}
                    onTouchEnd={stopDrawing}
                    className="spacer-click-target"
                />
                <div style={{ paddingBottom: '80px' }} className="spacer-click-target"> {/* Space for status bar */}
                    {activePage.textBoxes?.map(box => (
                        <FloatingTextBox
                            key={box.id}
                            box={box}
                            onUpdate={(updates) => updateTextBox(activePage.id, box.id, updates)}
                            onDelete={() => deleteTextBox(activePage.id, box.id)}
                        />
                    ))}
                </div>
                {selectionRect && (
                    <div
                        style={{
                            position: 'absolute',
                            left: selectionRect.x - (pendingShape ? SHAPE_MARGIN : 0),
                            top: selectionRect.y - (pendingShape ? SHAPE_MARGIN : 0),
                            width: selectionRect.width + (pendingShape ? SHAPE_MARGIN * 2 : 0),
                            height: selectionRect.height + (pendingShape ? SHAPE_MARGIN * 2 : 0),
                            backgroundColor: pendingShape ? 'transparent' : 'rgba(0, 120, 212, 0.1)',
                            border: pendingShape ? 'none' : '1px solid #0078D4',
                            pointerEvents: 'none',
                            zIndex: 100,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center'
                        }}
                    >
                        {pendingShape && (
                            <div 
                                style={{ 
                                    width: '100%', 
                                    height: '100%', 
                                    opacity: 0.6,
                                    transform: `scaleX(${(selectionRect as any).flipX ? -1 : 1}) scaleY(${(selectionRect as any).flipY ? -1 : 1})`
                                }}
                                dangerouslySetInnerHTML={{ 
                                    __html: SHAPE_TEMPLATES.find(s => s.id === pendingShape)?.template(inkColor, selectionRect.width + SHAPE_MARGIN * 2, selectionRect.height + SHAPE_MARGIN * 2) || '' 
                                }} 
                            />
                        )}
                    </div>
                )}
                {lassoPath.length > 0 && (
                    <svg
                        style={{
                            position: 'absolute',
                            top: 0,
                            left: 0,
                            width: '100%',
                            height: '100%',
                            pointerEvents: 'none',
                            zIndex: 100,
                        }}
                    >
                        <polyline
                            points={lassoPath.map(p => `${p.x},${p.y}`).join(' ')}
                            fill="rgba(0, 120, 212, 0.1)"
                            stroke="#0078D4"
                            strokeWidth="2"
                            strokeDasharray="4 2"
                        />
                    </svg>
                )}
                
                {contextMenu && activePageId && (
                    <div
                        style={{
                            position: 'absolute',
                            left: contextMenu.x,
                            top: contextMenu.y,
                            backgroundColor: isDarkMode ? '#2d2c2b' : '#ffffff',
                            border: `1px solid ${isDarkMode ? '#484644' : '#edebe9'}`,
                            borderRadius: '4px',
                            boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
                            padding: '4px 0',
                            zIndex: 1000,
                            minWidth: '160px'
                        }}
                        onClick={(e) => e.stopPropagation()}
                    >
                            <div 
                            style={{
                                ...styles.contextMenuItem,
                                color: isDarkMode ? '#f3f2f1' : '#323130',
                                opacity: (selectedBoxIds.length > 0 || selectedStrokeIds.length > 0) ? 1 : 0.5,
                                pointerEvents: (selectedBoxIds.length > 0 || selectedStrokeIds.length > 0) ? 'auto' : 'none'
                            }}
                            onClick={() => {
                                if (selectedBoxIds.length > 0 || selectedStrokeIds.length > 0) {
                                    copyToClipboard(activePageId!, selectedBoxIds, selectedStrokeIds);
                                    setContextMenu(null);
                                }
                            }}
                        >
                            <span style={{ flex: 1 }}>Copy</span>
                            <span style={styles.contextMenuShortcut}>Cmd+C</span>
                        </div>
                        <div 
                            style={{
                                ...styles.contextMenuItem,
                                color: isDarkMode ? '#f3f2f1' : '#323130',
                                opacity: (selectedBoxIds.length > 0 || selectedStrokeIds.length > 0) ? 1 : 0.5,
                                pointerEvents: (selectedBoxIds.length > 0 || selectedStrokeIds.length > 0) ? 'auto' : 'none'
                            }}
                            onClick={() => {
                                if (selectedBoxIds.length > 0 || selectedStrokeIds.length > 0) {
                                    cutToClipboard(activePageId!, selectedBoxIds, selectedStrokeIds);
                                    setContextMenu(null);
                                }
                            }}
                        >
                            <span style={{ flex: 1 }}>Cut</span>
                            <span style={styles.contextMenuShortcut}>Cmd+X</span>
                        </div>
                        <div 
                            style={{
                                ...styles.contextMenuItem,
                                color: isDarkMode ? '#f3f2f1' : '#323130',
                                opacity: clipboard ? 1 : 0.5,
                                pointerEvents: clipboard ? 'auto' : 'none'
                            }}
                            onClick={() => {
                                if (clipboard) {
                                    // Paste at the right-click location
                                    pasteFromClipboard(activePageId!, contextMenu.x, contextMenu.y);
                                    setContextMenu(null);
                                }
                            }}
                        >
                            <span style={{ flex: 1 }}>Paste</span>
                            <span style={styles.contextMenuShortcut}>Cmd+V</span>
                        </div>
                        {(selectedBoxIds.length > 0 || selectedStrokeIds.length > 0) && (
                            <>
                                <div style={{ ...styles.contextMenuDivider, backgroundColor: isDarkMode ? '#484644' : '#edebe9' }} />
                                <div 
                                    style={{ ...styles.contextMenuItem, color: '#d13438' }}
                                    onClick={() => {
                                        if (selectedBoxIds.length > 0) deleteMultipleTextBoxes(activePageId!, selectedBoxIds);
                                        if (selectedStrokeIds.length > 0) deleteMultipleStrokes(activePageId!, selectedStrokeIds);
                                        setContextMenu(null);
                                    }}
                                >
                                    <span style={{ flex: 1 }}>Delete</span>
                                    <span style={styles.contextMenuShortcut}>Back</span>
                                </div>
                            </>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
};

const styles: Record<string, React.CSSProperties> = {
    emptyContainer: { flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: '#ffffff' },
    emptyText: { color: '#a19f9d', fontSize: '14px' },
    editorContainer: { flex: 1, display: 'flex', flexDirection: 'column', backgroundColor: '#ffffff', overflowY: 'auto' },
    header: { 
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        display: 'flex', 
        flexDirection: 'column', 
        padding: '32px 48px 0 48px',
        zIndex: 5,
        pointerEvents: 'none'
    },
    titleContainer: {
        position: 'relative',
        display: 'inline-block',
        borderBottom: '1px solid #c8c6c4',
        paddingBottom: '2px', // Closer to the text
        marginBottom: '16px',
        pointerEvents: 'auto',
        alignSelf: 'flex-start'
    },
    titleWidthSizer: {
        fontSize: '28px',
        fontWeight: 400,
        fontFamily: 'inherit',
        visibility: 'hidden',
        whiteSpace: 'pre',
        display: 'inline-block',
        padding: '0',
        lineHeight: '1.2'
    },
    titleInput: { 
        position: 'absolute',
        top: 0,
        left: 0,
        width: '100%',
        height: '100%',
        fontSize: '28px', 
        fontWeight: 400, 
        color: '#323130', 
        border: 'none', 
        outline: 'none', 
        backgroundColor: 'transparent', 
        fontFamily: 'inherit', 
        padding: '0',
        margin: '0',
        lineHeight: '1.2',
        pointerEvents: 'auto'
    },

    contentArea: { flex: 1, cursor: 'text', position: 'relative', height: '100%', width: '100%' },
    canvas: { position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' },
    contextMenuItem: {
        display: 'flex',
        alignItems: 'center',
        padding: '6px 12px',
        fontSize: '13px',
        color: '#323130',
        cursor: 'pointer',
        userSelect: 'none',
        transition: 'background-color 0.1s'
    },
    contextMenuShortcut: {
        fontSize: '11px',
        color: '#605e5c',
        marginLeft: '12px'
    },
    contextMenuDivider: {
        height: '1px',
        backgroundColor: '#edebe9',
        margin: '4px 0'
    },
    audioTitleBtn: {
        display: 'flex',
        alignItems: 'center',
        gap: '8px',
        padding: '6px 14px',
        backgroundColor: '#fef2f2',
        border: '1px solid #fee2e2',
        borderRadius: '20px',
        color: '#ef4444',
        cursor: 'pointer',
        fontSize: '14px',
        fontWeight: 600,
        pointerEvents: 'auto',
        transition: 'all 0.2s ease',
        boxShadow: '0 2px 4px rgba(239, 68, 68, 0.1)',
    }
};

export default NotesEditor;
