import React, { useState, useRef, useEffect, useLayoutEffect } from 'react';
import { MoreHorizontal, X, Wand2 } from 'lucide-react';
import { useNotesStore, FloatingTextBox as FloatingTextBoxType, isBoxEmpty } from '../../store/notesStore';
import AudioBlock from './AudioBlock';

interface Props {
    box: FloatingTextBoxType;
    onUpdate: (updates: Partial<FloatingTextBoxType>) => void;
    onDelete: () => void;
}

const FloatingTextBox: React.FC<Props> = ({ box, onUpdate, onDelete }) => {
    const [isHovered, setIsHovered] = useState(false);
    const [isDragging, setIsDragging] = useState(false);
    const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
    const editorRef = useRef<HTMLDivElement>(null);
    const boxRef = useRef<HTMLDivElement>(null);
    const dragOffsets = useRef<Record<string, { x: number, y: number }>>({});
    const strokeOffsets = useRef<Record<string, { x: number, y: number }[]>>({});
    const lastClickTime = useRef(0);
    const {
        isHeadingSticky, stickyHeadingLevel,
        typographyFont, typographySize,
        activeFloatingBoxId, setActiveFloatingBoxId,
        setIsHeadingSticky,
        activePageId,
        isInsideTable, setIsInsideTable,
        selectedBoxIds, selectedStrokeIds,
        updateMultipleTextBoxes, updateMultipleStrokes,
        pages,
        clearSelection,
        cursorMode,
        isHighlighterActive,
        setActiveAudioId, setAudioStatus, setIsAudioStatusBarOpen, activeAudioId, isAudioStatusBarOpen,
        isDarkMode
    } = useNotesStore();

    const isSelected = selectedBoxIds.includes(box.id);

    // SNAPSHOT: Lock in the ribbon's font/size AT THE MOMENT OF CREATION
    // Changing the ribbon later will not affect this specific box.
    const [localFont] = useState(typographyFont);
    const [localSize] = useState(typographySize);

    const [savedRange, setSavedRange] = useState<Range | null>(null);
    const [capturedSelectedText, setCapturedSelectedText] = useState('');
    const hasInitialized = useRef(false);

    const updateActiveStyles = () => {
        if (!editorRef.current || activeFloatingBoxId !== box.id) return;

        const blockType = document.queryCommandValue('formatBlock').toUpperCase() || 'P';
        const isBold = document.queryCommandState('bold');
        const isItalic = document.queryCommandState('italic');
        const isUnderline = document.queryCommandState('underline');

        // Detect font and size from selection
        const selection = window.getSelection();
        let detectedFont = typographyFont;
        let detectedSize = typographySize;

        if (selection && selection.rangeCount > 0) {
            const range = selection.getRangeAt(0);
            const parent = range.commonAncestorContainer.nodeType === 1 
                ? range.commonAncestorContainer as HTMLElement 
                : range.commonAncestorContainer.parentElement;
            
            if (parent) {
                const computed = window.getComputedStyle(parent);
                detectedFont = computed.fontFamily.split(',')[0].replace(/['"]/g, '');
                
                // Convert pixels to points (roughly)
                const pxSize = parseFloat(computed.fontSize);
                detectedSize = Math.round(pxSize * 0.75).toString();
            }
        }

        useNotesStore.getState().setActiveStyles({
            blockType,
            isBold,
            isItalic,
            isUnderline,
        });

        if (detectedFont !== typographyFont) {
            useNotesStore.getState().setTypographyFont(detectedFont, true);
        }
        if (detectedSize !== typographySize) {
            useNotesStore.getState().setTypographySize(detectedSize, true);
        }

        // If we detect a heading, sync it with the sticky level if sticky is on
        if (blockType.startsWith('H') && isHeadingSticky) {
            useNotesStore.getState().setStickyHeadingLevel(blockType, true);
        }
    };

    useLayoutEffect(() => {
        if (!editorRef.current) return;

        const isFocused = document.activeElement === editorRef.current || editorRef.current.contains(document.activeElement);

        // Sync from store to DOM if content differs. 
        // We used to skip this if focused to prevent cursor jumping, but that breaks Undo.
        // Chrome/Firefox are generally good at keeping the cursor if the content matches.
        if (editorRef.current.innerHTML !== box.content) {
            editorRef.current.innerHTML = box.content || '';
        }

        if (!hasInitialized.current) {
            hasInitialized.current = true;

            if (!box.content) {
                // Generate clean starting HTML structure
                const tag = isHeadingSticky ? stickyHeadingLevel.toLowerCase() : 'p';
                editorRef.current.innerHTML = `<${tag}><br></${tag}>`;

                // Execute synchronously to retain the user gesture security context for native browser focus
                editorRef.current.focus({ preventScroll: true });

                const range = document.createRange();
                const sel = window.getSelection();
                const firstChild = editorRef.current.firstChild;

                if (firstChild) {
                    range.selectNodeContents(firstChild);
                    range.collapse(true);
                    sel?.removeAllRanges();
                    sel?.addRange(range);
                }

                setActiveFloatingBoxId(box.id);
                onUpdate({ content: editorRef.current.innerHTML });
                setTimeout(updateActiveStyles, 0);
            }
        }
    }, [box.id, activeFloatingBoxId, box.content, isHeadingSticky, stickyHeadingLevel, setActiveFloatingBoxId, onUpdate]);

    useEffect(() => {
        const handleSelectionChange = () => {
            if (activeFloatingBoxId === box.id) {
                updateActiveStyles();
            }
        };

        if (activeFloatingBoxId === box.id) {
            document.addEventListener('selectionchange', handleSelectionChange);
        }

        return () => {
            document.removeEventListener('selectionchange', handleSelectionChange);
        };
    }, [activeFloatingBoxId, box.id]);

    useEffect(() => {
        const handleCommand = (e: any) => {
            if (activeFloatingBoxId !== box.id || !editorRef.current) return;

            const { command, value, font, size, level, isSticky } = e.detail || {};
            
            const isFocused = document.activeElement === editorRef.current || editorRef.current.contains(document.activeElement);
            
            if (!isFocused) {
                editorRef.current.focus();

                // Restore range if possible
                const selection = window.getSelection();
                if (selection && savedRange) {
                    selection.removeAllRanges();
                    selection.addRange(savedRange);
                }
            }

            if (command === 'syncStickyState') {
                if (isSticky) {
                    document.execCommand('formatBlock', false, level);
                } else {
                    document.execCommand('formatBlock', false, 'P');
                }
                setTimeout(updateActiveStyles, 0);
            } else if (command === 'formatBlock') {
                document.execCommand('formatBlock', false, value);
                setTimeout(updateActiveStyles, 0);
            } else if (command === 'fontName') {
                const selection = window.getSelection();
                if (selection && selection.rangeCount > 0 && selection.isCollapsed) {
                    const span = document.createElement('span');
                    span.style.fontFamily = value;
                    span.innerHTML = '&zwnj;';
                    const range = selection.getRangeAt(0);
                    range.insertNode(span);
                    range.setStart(span.firstChild!, 1);
                    range.collapse(true);
                    selection.removeAllRanges();
                    selection.addRange(range);
                } else {
                    document.execCommand('fontName', false, value);

                    // Convert <font face="..."> to <span style="font-family: ..."> to keep it clean and inline with size
                    const fontElements = editorRef.current.querySelectorAll(`font[face="${value}"]`);
                    fontElements.forEach((el) => {
                        if (el instanceof HTMLElement) {
                            const newSpan = document.createElement('span');
                            newSpan.style.fontFamily = value;
                            newSpan.innerHTML = el.innerHTML;

                            // Rehydrate style from <font> if there are other styles
                            if (el.style.length > 0) {
                                newSpan.style.cssText += el.style.cssText;
                            }

                            el.parentNode?.replaceChild(newSpan, el);
                        }
                    });

                    // To ensure typing immediately after the modified text retains the new font:
                    if (selection && selection.rangeCount > 0) {
                        const range = selection.getRangeAt(0);
                        range.collapse(false); // Move to the end of the selection
                        const newSpan = document.createElement('span');
                        newSpan.style.fontFamily = value;
                        newSpan.innerHTML = '&zwnj;';
                        range.insertNode(newSpan);
                        range.setStart(newSpan.firstChild!, 1);
                        range.collapse(true);

                        selection.removeAllRanges();
                        selection.addRange(range);
                    }
                }
            } else if (command === 'fontSize') {
                const selection = window.getSelection();
                if (selection && selection.rangeCount > 0 && selection.isCollapsed) {
                    const span = document.createElement('span');
                    span.style.fontSize = value + 'pt';
                    span.innerHTML = '&#8203;';
                    const range = selection.getRangeAt(0);
                    range.insertNode(span);
                    range.setStart(span.firstChild!, 1);
                    range.collapse(true);
                    selection.removeAllRanges();
                    selection.addRange(range);
                } else {
                    document.execCommand('fontSize', false, '7');
                    const fontElements = editorRef.current.querySelectorAll('font[size="7"]');
                    fontElements.forEach((el) => {
                        el.removeAttribute('size');
                        if (el instanceof HTMLElement) {
                            el.style.fontSize = value + 'pt';
                        }
                    });
                    const spanElements = editorRef.current.querySelectorAll('span');
                    spanElements.forEach((el) => {
                        if (el.style.fontSize === 'xxx-large' || el.style.fontSize === '48px' || el.style.fontSize === '-webkit-xxx-large') {
                            el.style.fontSize = value + 'pt';
                        }
                    });

                    // To ensure typing immediately after the modified text retains the new size:
                    if (selection && selection.rangeCount > 0) {
                        const range = selection.getRangeAt(0);
                        range.collapse(false); // Move to the end of the selection
                        const newSpan = document.createElement('span');
                        newSpan.style.fontSize = value + 'pt';
                        newSpan.innerHTML = '&#8203;';
                        range.insertNode(newSpan);
                        range.setStart(newSpan.firstChild!, 1);
                        range.collapse(true);

                        selection.removeAllRanges();
                        selection.addRange(range);
                    }
                }
            } else if (command === 'insertAudioBookmark') {
                const selection = window.getSelection();
                const createSpan = () => {
                    const span = document.createElement('span');
                    span.className = 'audio-bookmark';
                    span.setAttribute('contenteditable', 'false');
                    span.setAttribute('data-timestamp', value.toString());
                    const mins = Math.floor(value / 60);
                    const secs = Math.floor(value % 60).toString().padStart(2, '0');
                    span.title = `Jump to ${mins}:${secs}`;
                    span.innerHTML = '<svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" style="display: block;"><path d="M8 5v14l11-7z" /></svg>';
                    return span;
                };

                if (selection && selection.rangeCount > 0 && editorRef.current?.contains(selection.anchorNode)) {
                    const range = selection.getRangeAt(0);
                    const span = createSpan();
                    range.insertNode(span);
                    range.setStartAfter(span);
                    range.collapse(true);
                    selection.removeAllRanges();
                    selection.addRange(range);
                } else if (editorRef.current) {
                    // Fallback to appending to the end if no valid selection is found
                    const span = createSpan();
                    editorRef.current.appendChild(span);
                    // Append a non-breaking space to ensure the cursor can still be placed after it
                    editorRef.current.appendChild(document.createTextNode('\u00A0'));
                    
                    // Move cursor to the end
                    const range = document.createRange();
                    range.selectNodeContents(editorRef.current);
                    range.collapse(false);
                    const newSel = window.getSelection();
                    if (newSel) {
                        newSel.removeAllRanges();
                        newSel.addRange(range);
                    }
                }
                handleInput();
            }
 else if (command.startsWith('table')) {
                const selection = window.getSelection();
                if (!selection || selection.rangeCount === 0) return;

                let cell = selection.getRangeAt(0).startContainer as Node | null;
                while (cell && cell !== editorRef.current && cell.nodeName !== 'TD') {
                    cell = cell.parentNode;
                }

                if (!cell || cell.nodeName !== 'TD') return;
                const td = cell as HTMLTableCellElement;
                const tr = td.parentElement as HTMLTableRowElement;
                const table = tr.parentElement?.closest('table') as HTMLTableElement;
                if (!table) return;

                const colIndex = td.cellIndex;
                const rowIndex = tr.rowIndex;

                if (command === 'tableDeleteRow') {
                    // Find a cell to focus after deletion
                    let targetCell: HTMLTableCellElement | null = null;
                    if (table.rows[rowIndex + 1]) {
                        targetCell = table.rows[rowIndex + 1].cells[colIndex];
                    } else if (table.rows[rowIndex - 1]) {
                        targetCell = table.rows[rowIndex - 1].cells[colIndex];
                    }

                    tr.remove();

                    if (table.rows.length === 0) {
                        table.remove();
                        setIsInsideTable(false);
                    } else if (targetCell) {
                        const range = document.createRange();
                        range.selectNodeContents(targetCell);
                        range.collapse(true);
                        selection.removeAllRanges();
                        selection.addRange(range);
                        targetCell.focus();
                    }
                } else if (command === 'tableDeleteColumn') {
                    // Find a cell to focus after deletion
                    let targetCell: HTMLTableCellElement | null = null;
                    if (tr.cells[colIndex + 1]) {
                        targetCell = tr.cells[colIndex + 1];
                    } else if (tr.cells[colIndex - 1]) {
                        targetCell = tr.cells[colIndex - 1];
                    }

                    Array.from(table.rows).forEach(row => {
                        if (row.cells[colIndex]) row.cells[colIndex].remove();
                    });

                    if (tr.cells.length === 0) {
                        table.remove();
                        setIsInsideTable(false);
                    } else if (targetCell) {
                        const range = document.createRange();
                        range.selectNodeContents(targetCell);
                        range.collapse(true);
                        selection.removeAllRanges();
                        selection.addRange(range);
                        targetCell.focus();
                    }
                } else if (command === 'tableDeleteTable') {
                    table.remove();
                    setIsInsideTable(false);
                } else if (command === 'tableInsertRowAbove' || command === 'tableInsertRowBelow') {
                    const newRow = table.insertRow(command === 'tableInsertRowAbove' ? tr.rowIndex : tr.rowIndex + 1);
                    for (let i = 0; i < tr.cells.length; i++) {
                        const newCell = newRow.insertCell();
                        newCell.innerHTML = '&nbsp;';
                        newCell.style.border = tr.cells[i].style.border || '1px solid #e1dfdd';
                        newCell.style.padding = tr.cells[i].style.padding || '8px';
                    }
                } else if (command === 'tableInsertColumnLeft' || command === 'tableInsertColumnRight') {
                    const newColIndex = command === 'tableInsertColumnLeft' ? colIndex : colIndex + 1;
                    Array.from(table.rows).forEach(row => {
                        const newCell = row.insertCell(newColIndex);
                        newCell.innerHTML = '&nbsp;';
                        newCell.style.border = td.style.border || '1px solid #e1dfdd';
                        newCell.style.padding = td.style.padding || '8px';
                    });
                } else if (command === 'tableSplitCells') {
                    const selectedCells = Array.from(table.querySelectorAll('td[data-selected="true"]')) as HTMLTableCellElement[];
                    const targetCells = selectedCells.length > 0 ? selectedCells : [td];

                    // Helper to get logical column mapping for a row
                    const getLogicalRow = (row: HTMLTableRowElement) => {
                        const logicalArray: HTMLTableCellElement[] = [];
                        Array.from(row.cells).forEach(cell => {
                            for (let i = 0; i < (cell.colSpan || 1); i++) {
                                logicalArray.push(cell);
                            }
                        });
                        return logicalArray;
                    };

                    // We use the first target cell as the reference for which logical column to split
                    const firstLogicalRow = getLogicalRow(targetCells[0].parentElement as HTMLTableRowElement);
                    const targetLogicalCol = firstLogicalRow.indexOf(targetCells[0]);

                    Array.from(table.rows).forEach(row => {
                        const logicalRow = getLogicalRow(row);
                        const cellAtCol = logicalRow[targetLogicalCol];

                        // Check if this cell is one of our targets or if its entire column is effectively targeted
                        const isTarget = targetCells.includes(cellAtCol);

                        if (isTarget) {
                            if (cellAtCol.colSpan > 1) {
                                // If already merged, just reduce span (revert merge)
                                cellAtCol.colSpan -= 1;
                                const newCell = row.insertCell(cellAtCol.cellIndex + 1);
                                newCell.innerHTML = '&nbsp;';
                                newCell.style.border = cellAtCol.style.border || '1px solid #e1dfdd';
                                newCell.style.padding = cellAtCol.style.padding || '8px';
                            } else {
                                // Standard split: insert new cell
                                const newCell = row.insertCell(cellAtCol.cellIndex + 1);
                                newCell.innerHTML = '&nbsp;';
                                newCell.style.border = cellAtCol.style.border || '1px solid #e1dfdd';
                                newCell.style.padding = cellAtCol.style.padding || '8px';
                                newCell.style.backgroundColor = cellAtCol.style.backgroundColor;

                                // To keep Screenshot 2 behavior: if this row split but others didn't, 
                                // other rows' cells at this column must increment colSpan.
                                // Handled by the 'else' below.
                            }
                        } else {
                            // This row's cell wasn't targeted, so it must expand to cover the new gap
                            cellAtCol.colSpan = (cellAtCol.colSpan || 1) + 1;
                        }
                    });

                    // Clear selection cleanup
                    table.querySelectorAll('td').forEach(td => {
                        td.removeAttribute('data-selected');
                        td.style.outline = '';
                        td.style.backgroundColor = td.getAttribute('data-original-bg') || '';
                        td.removeAttribute('data-original-bg');
                    });
                } else if (command === 'tableMergeCells') {
                    const selectedCells = Array.from(table.querySelectorAll('td[data-selected="true"]')) as HTMLTableCellElement[];
                    if (selectedCells.length < 2) return;

                    // Ensure they are in the same row for horizontal merge (sketch requirement)
                    const firstCell = selectedCells[0];
                    const row = firstCell.parentElement as HTMLTableRowElement;

                    let totalColSpan = 0;
                    let combinedContent = '';

                    // Filter to only include cells in the SAME row to ensure grid stability for this specific request
                    const rowSelection = selectedCells.filter(c => c.parentElement === row);
                    if (rowSelection.length < 2) return;

                    rowSelection.forEach(cell => {
                        totalColSpan += (cell.colSpan || 1);
                        const content = cell.innerHTML.trim();
                        if (content !== '&nbsp;' && content !== '<br>' && content !== '') {
                            combinedContent += (combinedContent ? ' ' : '') + content;
                        }
                        if (cell !== firstCell) cell.remove();
                    });

                    firstCell.colSpan = totalColSpan;
                    firstCell.innerHTML = combinedContent || '&nbsp;';
                    // Match the neat appearance in the sketch
                    firstCell.style.border = '1px solid #e1dfdd';

                    // Clear selection
                    table.querySelectorAll('td').forEach(td => {
                        td.removeAttribute('data-selected');
                        td.style.outline = '';
                        td.style.backgroundColor = td.getAttribute('data-original-bg') || '';
                        td.removeAttribute('data-original-bg');
                    });
                } else if (command === 'tableCellShading') {
                    const selectedCells = Array.from(table.querySelectorAll('td[data-selected="true"]')) as HTMLTableCellElement[];
                    if (selectedCells.length > 0) {
                        selectedCells.forEach(cell => {
                            cell.style.backgroundColor = value as string;
                            cell.setAttribute('data-original-bg', value as string);
                            // Clear selection visual feedback
                            cell.removeAttribute('data-selected');
                            cell.style.outline = '';
                        });
                    } else {
                        td.style.backgroundColor = value as string;
                    }
                }
            } else if (command) {
                document.execCommand(command, false, value);
            }

            handleInput();
        };

        window.addEventListener('notes-editor-command', handleCommand);
        return () => window.removeEventListener('notes-editor-command', handleCommand);
    }, [activeFloatingBoxId, box.id, savedRange, typographyFont, typographySize]);

    const handleMouseDown = (e: React.MouseEvent) => {
        if (!isSelected) {
            clearSelection();
        }
        // Ensure this box is active when dragged
        if (activeFloatingBoxId !== box.id) {
            setActiveFloatingBoxId(box.id);
        }
        if (box.type === 'audio') {
            if (activeAudioId === box.id && isAudioStatusBarOpen) {
                setIsAudioStatusBarOpen(false);
            } else {
                setIsAudioStatusBarOpen(true);
                setActiveAudioId(box.id);
            }
        }
        setIsDragging(true);
        const rect = boxRef.current?.getBoundingClientRect();
        if (rect) {
            setDragOffset({
                x: e.clientX - rect.left,
                y: e.clientY - rect.top
            });

            if (isSelected && activePageId) {
                const page = pages[activePageId];
                const parent = boxRef.current?.parentElement?.getBoundingClientRect();
                if (page && page.textBoxes && parent) {
                    const offsets: Record<string, { x: number, y: number }> = {};
                    selectedBoxIds.forEach(id => {
                        const b = page.textBoxes?.find(box => box.id === id);
                        if (b) {
                            offsets[id] = {
                                x: b.x - (e.clientX - parent.left),
                                y: b.y - (e.clientY - parent.top)
                            };
                        }
                    });
                    dragOffsets.current = offsets;

                    const sOffsets: Record<string, { x: number, y: number }[]> = {};
                    selectedStrokeIds.forEach(id => {
                        const s = page.strokes?.find(stroke => stroke.id === id);
                        if (s) {
                            sOffsets[id] = s.points.map(p => ({
                                x: p.x - (e.clientX - parent.left),
                                y: p.y - (e.clientY - parent.top)
                            }));
                        }
                    });
                    strokeOffsets.current = sOffsets;
                }
            }
        }
    };

    useEffect(() => {
        const handleMouseMove = (e: MouseEvent) => {
            if (!isDragging) return;

            // Calculate new position relative to the container
            // We'll need the container's rect, but for now we'll just update delta
            const parent = boxRef.current?.parentElement?.getBoundingClientRect();
            if (parent) {
                if (isSelected && activePageId && Object.keys(dragOffsets.current).length > 0) {
                    const mouseXInParent = e.clientX - parent.left;
                    const mouseYInParent = e.clientY - parent.top;
                    const updates: Record<string, Partial<FloatingTextBoxType>> = {};
                    selectedBoxIds.forEach(id => {
                        const offset = dragOffsets.current[id];
                        if (offset) {
                            updates[id] = {
                                x: mouseXInParent + offset.x,
                                y: mouseYInParent + offset.y
                            };
                        }
                    });
                    updateMultipleTextBoxes(activePageId, updates);

                    const sUpdates: Record<string, Partial<any>> = {};
                    selectedStrokeIds.forEach(id => {
                        const offsets = strokeOffsets.current[id];
                        if (offsets) {
                            sUpdates[id] = {
                                points: offsets.map(o => ({
                                    x: mouseXInParent + o.x,
                                    y: mouseYInParent + o.y
                                }))
                            };
                        }
                    });
                    updateMultipleStrokes(activePageId, sUpdates);
                } else {
                    const newX = e.clientX - parent.left - dragOffset.x;
                    const newY = e.clientY - parent.top - dragOffset.y;
                    onUpdate({ x: newX, y: newY });
                }
            }
        };

        const handleMouseUp = () => {
            setIsDragging(false);
        };

        if (isDragging) {
            window.addEventListener('mousemove', handleMouseMove);
            window.addEventListener('mouseup', handleMouseUp);
        }

        return () => {
            window.removeEventListener('mousemove', handleMouseMove);
            window.removeEventListener('mouseup', handleMouseUp);
        };
    }, [isDragging, dragOffset, onUpdate]);

    const handleInput = () => {
        if (editorRef.current) {
            onUpdate({ content: editorRef.current.innerHTML });
        }
    };

    const checkTableContext = () => {
        const selection = window.getSelection();
        if (!selection || selection.rangeCount === 0) {
            if (isInsideTable) setIsInsideTable(false);
            return;
        }

        let node = selection.getRangeAt(0).startContainer as Node | null;
        let foundTable = false;
        while (node && node !== editorRef.current) {
            if (node.nodeName === 'TD' || node.nodeName === 'TABLE') {
                foundTable = true;
                break;
            }
            node = node.parentNode;
        }

        if (foundTable !== isInsideTable) {
            setIsInsideTable(foundTable);
        }
    };

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if ((e.key === 'Backspace' || e.key === 'Delete') && selectedImg) {
            e.preventDefault();
            selectedImg.remove();
            setSelectedImg(null);
            handleInput();
            return;
        }

        if (e.key === 'Enter') {
            e.preventDefault();
            document.execCommand('insertParagraph', false);
            if (isHeadingSticky) {
                document.execCommand('formatBlock', false, stickyHeadingLevel);
            } else {
                document.execCommand('formatBlock', false, 'P');
            }
            handleInput();
            return;
        }

        // Generate Flashcard Shortcut
        // (Handled globally in App.tsx now)

        // Delay context check slightly to ensure selection has updated
        setTimeout(checkTableContext, 0);
    };

    const handleFocus = () => {
        setActiveFloatingBoxId(box.id);
        checkTableContext();
    };

    const handleBlur = (e: React.FocusEvent) => {
        const selection = window.getSelection();
        if (selection && selection.rangeCount > 0) {
            setSavedRange(selection.getRangeAt(0).cloneRange());
        }

        // Check if focus moved to the ribbon or a popover
        const relatedTarget = e.relatedTarget as HTMLElement;
        const isRibbon = relatedTarget?.closest('[data-ribbon-sidebar]') ||
            relatedTarget?.closest('[data-ribbon-popover]');

        if (editorRef.current && !isRibbon) {
            const html = editorRef.current.innerHTML || '';
            if (isBoxEmpty(box)) {
                onDelete();
            }
            setIsInsideTable(false);
        }
    };

    const [isSelectingTable, setIsSelectingTable] = useState(false);

    const handleTableSelection = (e: React.MouseEvent) => {
        const target = e.target as HTMLElement;
        const cell = target.closest('td');
        if (!cell) return;

        if (e.type === 'mousedown') {
            const table = cell.closest('table');
            if (table) {
                table.querySelectorAll('td').forEach(td => {
                    td.removeAttribute('data-selected');
                    td.style.outline = '';
                    const original = td.getAttribute('data-original-bg');
                    if (original !== null) {
                        td.style.backgroundColor = original;
                        td.removeAttribute('data-original-bg');
                    }
                });
            }
            setIsSelectingTable(true);
            cell.setAttribute('data-selected', 'true');
            cell.setAttribute('data-original-bg', cell.style.backgroundColor || '');
            cell.style.outline = '1px solid #0078D4';
            cell.style.backgroundColor = 'rgba(0, 120, 212, 0.25)';
        } else if (e.type === 'mouseover' && isSelectingTable) {
            if (!cell.hasAttribute('data-selected')) {
                cell.setAttribute('data-selected', 'true');
                cell.setAttribute('data-original-bg', cell.style.backgroundColor || '');
                cell.style.outline = '1px solid #0078D4';
                cell.style.backgroundColor = 'rgba(0, 120, 212, 0.25)';
            }
        }
        else if (e.type === 'mouseup' || (e.type === 'mouseleave' && isSelectingTable)) {
            setIsSelectingTable(false);
        }
    };

    const handleEditorClick = (e: React.MouseEvent) => {
        const target = e.target as HTMLElement;
        const bookmark = target.closest('.audio-bookmark');
        if (bookmark) {
            const timestamp = bookmark.getAttribute('data-timestamp');
            if (timestamp) {
                window.dispatchEvent(new CustomEvent('audio-seek-play', {
                    detail: { time: parseFloat(timestamp) }
                }));
            }
        }
    };

    const [selectedImg, _setSelectedImg] = useState<HTMLImageElement | null>(null);
    const setSelectedImg = (img: HTMLImageElement | null) => {
        if (selectedImg) {
            selectedImg.removeAttribute('data-selected');
        }
        if (img) {
            img.setAttribute('data-selected', 'true');
            // Ensure box is active when image is selected
            if (activeFloatingBoxId !== box.id) {
                setActiveFloatingBoxId(box.id);
            }
        }
        _setSelectedImg(img);
    };
    const [selectionBounds, setSelectionBounds] = useState({ top: 0, left: 0, width: 0, height: 0 });
    const [contextMenu, setContextMenu] = useState<{ x: number, y: number } | null>(null);

    const updateSelectionBounds = () => {
        if (!selectedImg || !editorRef.current) return;
        const imgRect = selectedImg.getBoundingClientRect();
        const editorRect = editorRef.current.getBoundingClientRect();
        setSelectionBounds({
            top: imgRect.top - editorRect.top,
            left: imgRect.left - editorRect.left,
            width: imgRect.width,
            height: imgRect.height
        });
    };

    useEffect(() => {
        if (!editorRef.current) return;

        const handleClick = (e: MouseEvent) => {
            const target = e.target as HTMLElement;
            if (target.tagName === 'IMG') {
                setSelectedImg(target as HTMLImageElement);
                e.stopPropagation();
            } else {
                // If we click inside the editor but not an image, deselect image
                setSelectedImg(null);
            }
        };

        const handleContextMenu = (e: MouseEvent) => {
            const target = e.target as HTMLElement;
            if (target.tagName === 'IMG') {
                e.preventDefault();
                setSelectedImg(target as HTMLImageElement);
                setContextMenu({ x: e.clientX, y: e.clientY });
            } else {
                const selection = window.getSelection();
                if (selection && selection.toString().trim()) {
                    e.preventDefault();
                    setSelectedImg(null); // Deselect image if text is selected
                    setCapturedSelectedText(selection.toString().trim());
                    setContextMenu({ x: e.clientX, y: e.clientY });
                } else {
                    setContextMenu(null);
                }
            }
        };

        const handleImageMouseDown = (e: MouseEvent) => {
            const target = e.target as HTMLElement;
            if (target.tagName === 'IMG') {
                // Prevent browser ghost image drag
                e.preventDefault();
                
                // Only allow dragging if the image is already selected
                if (target === selectedImg) {
                    handleMouseDown(e as any);
                } else {
                    // Otherwise just select it on mousedown so it feels responsive
                    setSelectedImg(target as HTMLImageElement);
                }
            }
        };

        const handleOutsideClick = (e: MouseEvent) => {
            if (selectedImg && !editorRef.current?.contains(e.target as Node)) {
                setSelectedImg(null);
            }
        };

        const editor = editorRef.current;
        editor.addEventListener('click', handleClick);
        editor.addEventListener('contextmenu', handleContextMenu);
        editor.addEventListener('mousedown', handleImageMouseDown);
        window.addEventListener('click', handleOutsideClick);
        return () => {
            editor.removeEventListener('click', handleClick);
            editor.removeEventListener('contextmenu', handleContextMenu);
            editor.removeEventListener('mousedown', handleImageMouseDown);
            window.removeEventListener('click', handleOutsideClick);
        };
    }, [selectedImg]); // Adding selectedImg to deps is important for the mousedown logic

    useLayoutEffect(() => {
        updateSelectionBounds();
    }, [selectedImg, box.content]);

    useEffect(() => {
        if (selectedImg) {
            const observer = new ResizeObserver(updateSelectionBounds);
            observer.observe(selectedImg);
            window.addEventListener('resize', updateSelectionBounds);
            return () => {
                observer.disconnect();
                window.removeEventListener('resize', updateSelectionBounds);
            };
        }
    }, [selectedImg]);

    const handleResizeStart = (e: React.MouseEvent, handle: string) => {
        e.preventDefault();
        e.stopPropagation();
        if (!selectedImg || !boxRef.current) return;

        const startX = e.clientX;
        const startY = e.clientY;
        const startWidth = selectedImg.width || selectedImg.getBoundingClientRect().width;
        const startHeight = selectedImg.height || selectedImg.getBoundingClientRect().height;
        const aspectRatio = startWidth / startHeight;

        // Origin of the box for coordinate-based movement
        const startBoxX = box.x;
        const startBoxY = box.y;

        const onMouseMove = (moveEvent: MouseEvent) => {
            const deltaX = moveEvent.clientX - startX;
            const deltaY = moveEvent.clientY - startY;
            
            let newWidth = startWidth;
            let newHeight = startHeight;
            let boxDeltaX = 0;
            let boxDeltaY = 0;

            if (handle.includes('e')) {
                newWidth = startWidth + deltaX;
            } else if (handle.includes('w')) {
                newWidth = startWidth - deltaX;
                boxDeltaX = deltaX;
            }

            if (handle.includes('s')) {
                newHeight = startHeight + deltaY;
            } else if (handle.includes('n')) {
                newHeight = startHeight - deltaY;
                boxDeltaY = deltaY;
            }

            // Preserve aspect ratio for corner handles
            if (handle.length === 2) {
                if (Math.abs(deltaX) > Math.abs(deltaY)) {
                    newHeight = newWidth / aspectRatio;
                    if (handle.includes('n')) boxDeltaY = startHeight - newHeight;
                } else {
                    newWidth = newHeight * aspectRatio;
                    if (handle.includes('w')) boxDeltaX = startWidth - newWidth;
                }
            }

            newWidth = Math.max(20, newWidth);
            newHeight = Math.max(20, newHeight);

            selectedImg.style.width = `${newWidth}px`;
            selectedImg.style.height = `${newHeight}px`;
            selectedImg.width = newWidth;
            selectedImg.height = newHeight;

            // Move the box instead of margins
            if (handle.includes('w') || handle.includes('n')) {
                onUpdate({
                    x: startBoxX + (handle.includes('w') ? boxDeltaX : 0),
                    y: startBoxY + (handle.includes('n') ? boxDeltaY : 0)
                });
            }

            // Directly update selection bounds for instant visual feedback
            updateSelectionBounds();
        };

        const onMouseUp = () => {
            window.removeEventListener('mousemove', onMouseMove);
            window.removeEventListener('mouseup', onMouseUp);
            handleInput(); // Save to store
        };

        window.addEventListener('mousemove', onMouseMove);
        window.addEventListener('mouseup', onMouseUp);
    };

    const handleImageAction = async (action: string) => {
        if (!selectedImg || !editorRef.current) return;

        if (action === 'rotate') {
            const currentRotation = parseInt(selectedImg.dataset.rotation || '0');
            const newRotation = (currentRotation + 90) % 360;
            selectedImg.dataset.rotation = newRotation.toString();
            selectedImg.style.transform = `rotate(${newRotation}deg)`;
            
            // If rotating to 90 or 270, we might want to swap width/height or adjust margins
            // to avoid clipping, but for now CSS transform is non-destructive to layout.
        } else if (action === 'copy') {
            try {
                const response = await fetch(selectedImg.src);
                const blob = await response.blob();
                await navigator.clipboard.write([
                    new ClipboardItem({ [blob.type]: blob })
                ]);
            } catch (err) {
                console.error('Copy failed:', err);
                // Fallback to simple selection copy
                const range = document.createRange();
                range.selectNode(selectedImg);
                const selection = window.getSelection();
                selection?.removeAllRanges();
                selection?.addRange(range);
                document.execCommand('copy');
            }
        } else if (action === 'cut') {
            handleImageAction('copy');
            selectedImg.remove();
            setSelectedImg(null);
        } else if (action === 'paste') {
            // Paste usually happens at cursor, but here we can try to paste after the image
            const range = document.createRange();
            range.setStartAfter(selectedImg);
            range.collapse(true);
            const selection = window.getSelection();
            selection?.removeAllRanges();
            selection?.addRange(range);
            document.execCommand('paste');
        } else if (action === 'delete') {
            selectedImg.remove();
            setSelectedImg(null);
        } else if (action === 'crop') {
            alert('Crop feature coming soon! You can use the resize handles for now.');
        }
        
        handleInput();
        setContextMenu(null);
    };

    const handleTextAction = (action: string) => {
        if (action === 'generate') {
            if (capturedSelectedText) {
                window.dispatchEvent(new CustomEvent('open-add-card', {
                    detail: { text: capturedSelectedText }
                }));
            }
        } else if (action === 'copy') {
            document.execCommand('copy');
        } else if (action === 'cut') {
            document.execCommand('cut');
            handleInput();
        } else if (action === 'paste') {
            document.execCommand('paste');
            handleInput();
        }
        setContextMenu(null);
    };

    return (
        <>
            <div
                ref={boxRef}
                data-box-id={box.id}
                className="floating-text-box"
                onMouseEnter={() => setIsHovered(true)}
                onMouseLeave={() => setIsHovered(false)}
                onClick={(e) => {
                    e.stopPropagation();
                    setContextMenu(null);
                }}
                style={{
                    ...styles.container,
                    left: box.x,
                    top: box.y,
                    width: box.width || 'auto',
                    height: box.height || 'auto',
                    zIndex: isDragging ? 2000 : 5,
                    border: (box.type === 'shape' && !isHovered && !isDragging && !isSelected) ? 'none' : styles.container.border,
                    borderColor: (isHovered || isDragging || isSelected) ? '#e1dfdd' : 'transparent',
                    backgroundColor: isSelected ? 'rgba(0, 120, 212, 0.05)' : 'transparent',
                    boxShadow: isSelected ? '0 0 0 1px #0078D4' : 'none',
                    cursor: (isSelected || isDragging) ? 'move' : 'default',
                    pointerEvents: cursorMode === 'highlighter' ? 'none' : 'auto'
                }}
                onMouseDown={handleMouseDown}
            >
                <div
                    style={{
                        ...styles.handle,
                        opacity: (isHovered || isDragging) ? 0.8 : 0,
                        pointerEvents: (isHovered || isDragging) ? 'auto' : 'none',
                    }}
                >
                    <div style={styles.dots}>
                        <div style={styles.dot} />
                        <div style={styles.dot} />
                        <div style={styles.dot} />
                        <div style={styles.dot} />
                    </div>
                    <button style={styles.deleteBtn} onClick={(e) => { e.stopPropagation(); onDelete(); }}>
                        <X size={12} />
                    </button>
                </div>
                <div style={{ position: 'relative' }}>
                    {box.type === 'audio' ? (
                        <div 
                            onClick={(e) => {
                                e.stopPropagation();
                                setActiveAudioId(box.id);
                                useNotesStore.setState({ activeAudioPageId: activePageId });
                                setAudioStatus('idle');
                                setIsAudioStatusBarOpen(true);
                            }}
                            style={{ cursor: 'pointer', padding: '8px' }}
                        >
                            <AudioBlock box={box} />
                        </div>
                    ) : (
                        <div
                            ref={editorRef}
                            contentEditable={!isHighlighterActive}
                            onInput={handleInput}
                            onKeyDown={handleKeyDown}
                            onFocus={handleFocus}
                            onBlur={handleBlur}
                            onClick={handleEditorClick}
                            onMouseDown={(e) => {
                                // If we are in lasso mode or have multiple boxes selected, allow bubbling for dragging
                                const isMultiSelected = selectedBoxIds.length > 1 && isSelected;
                                const isNotTextMode = cursorMode !== 'text';
                                
                                if (isNotTextMode || isMultiSelected) {
                                    // Allow bubbling to container onMouseDown
                                    return;
                                }
                                
                                e.stopPropagation();
                                if (isInsideTable) handleTableSelection(e);
                            }}
                            onMouseOver={(e) => {
                                if (isInsideTable && isSelectingTable) handleTableSelection(e);
                            }}
                            onMouseUp={() => {
                                setIsSelectingTable(false);
                                checkTableContext();
                            }}
                            className="floating-text-box-content"
                            style={{
                                ...styles.content,
                                fontFamily: localFont,
                                fontSize: localSize + 'pt',
                                minWidth: box.width ? `${box.width}px` : (box.type === 'shape' ? 'auto' : '100px'),
                                minHeight: box.height ? `${box.height}px` : '1.5em',
                                pointerEvents: isHighlighterActive ? 'none' : 'auto',
                                ...(box.type === 'shape' ? { 
                                    padding: 0, 
                                    minHeight: 0, 
                                    minWidth: 0, 
                                    display: 'flex', 
                                    alignItems: 'center', 
                                    justifyContent: 'center',
                                    lineHeight: 0
                                } : {})
                            }}
                        />
                    )}
                    
                    {selectedImg && (
                        <div style={{
                            position: 'absolute',
                            top: selectionBounds.top,
                            left: selectionBounds.left,
                            width: selectionBounds.width,
                            height: selectionBounds.height,
                            border: '1px dashed #0078D4',
                            pointerEvents: 'none',
                            zIndex: 10
                        }}>
                            {['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'].map(h => (
                                <div
                                    key={h}
                                    onMouseDown={(e) => handleResizeStart(e, h)}
                                    style={{
                                        position: 'absolute',
                                        width: '8px',
                                        height: '8px',
                                        background: 'white',
                                        border: '1px solid #0078D4',
                                        pointerEvents: 'auto',
                                        cursor: h.length === 1 ? (h === 'n' || h === 's' ? 'ns-resize' : 'ew-resize') : (h === 'nw' || h === 'se' ? 'nwse-resize' : 'nesw-resize'),
                                        top: h.includes('n') ? '-4px' : h.includes('s') ? 'calc(100% - 4px)' : 'calc(50% - 4px)',
                                        left: h.includes('w') ? '-4px' : h.includes('e') ? 'calc(100% - 4px)' : 'calc(50% - 4px)',
                                    }}
                                />
                            ))}
                        </div>
                    )}
                </div>
            </div>

            {contextMenu && (
                <div style={{
                    position: 'fixed',
                    top: contextMenu.y,
                    left: contextMenu.x,
                    backgroundColor: '#ffffff',
                    boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
                    borderRadius: '4px',
                    zIndex: 10000,
                    padding: '4px 0',
                    minWidth: '160px',
                    border: '1px solid #e1dfdd'
                }}>
                    {selectedImg ? (
                        // Image Context Menu
                        ['cut', 'copy', 'paste', 'rotate', 'crop', 'delete'].map(action => (
                            <div
                                key={action}
                                onClick={() => handleImageAction(action)}
                                style={{
                                    padding: '8px 12px',
                                    cursor: 'pointer',
                                    fontSize: '14px',
                                    textTransform: 'capitalize',
                                    color: action === 'delete' ? '#d13438' : '#323130',
                                    display: 'flex',
                                    justifyContent: 'space-between',
                                    alignItems: 'center'
                                }}
                                onMouseEnter={(e) => (e.currentTarget.style.background = '#f3f2f1')}
                                onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                            >
                                <span>{action}</span>
                                <span style={{ fontSize: '11px', color: '#605e5c' }}>
                                    {action === 'cut' && '⌘X'}
                                    {action === 'copy' && '⌘C'}
                                    {action === 'paste' && '⌘V'}
                                </span>
                            </div>
                        ))
                    ) : (
                        // Text Selection Context Menu
                        <>
                            <div
                                onClick={() => handleTextAction('generate')}
                                style={{
                                    padding: '8px 12px',
                                    cursor: 'pointer',
                                    fontSize: '14px',
                                    fontWeight: 600,
                                    color: '#10b981',
                                    display: 'flex',
                                    justifyContent: 'space-between',
                                    alignItems: 'center',
                                    borderBottom: '1px solid #f3f3f3',
                                    marginBottom: '4px'
                                }}
                                onMouseEnter={(e) => (e.currentTarget.style.background = '#f3f2f1')}
                                onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                            >
                                <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                    <Wand2 size={14} />
                                    Generate Flashcard
                                </span>
                                <span style={{ fontSize: '11px', color: '#605e5c' }}>⌘F</span>
                            </div>
                            {['cut', 'copy', 'paste'].map(action => (
                                <div
                                    key={action}
                                    onClick={() => handleTextAction(action)}
                                    style={{
                                        padding: '8px 12px',
                                        cursor: 'pointer',
                                        fontSize: '14px',
                                        textTransform: 'capitalize',
                                        color: '#323130',
                                        display: 'flex',
                                        justifyContent: 'space-between',
                                        alignItems: 'center'
                                    }}
                                    onMouseEnter={(e) => (e.currentTarget.style.background = '#f3f2f1')}
                                    onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                                >
                                    <span>{action}</span>
                                    <span style={{ fontSize: '11px', color: '#605e5c' }}>
                                        {action === 'cut' && '⌘X'}
                                        {action === 'copy' && '⌘C'}
                                        {action === 'paste' && '⌘V'}
                                    </span>
                                </div>
                            ))}
                        </>
                    )}
                </div>
            )}
        </>
    );
};

const styles: Record<string, React.CSSProperties> = {
    container: {
        position: 'absolute',
        backgroundColor: 'transparent',
        border: '1px solid transparent',
        display: 'inline-block',
        minWidth: '20px',
        zIndex: 5,
        transition: 'border-color 0.2s',
        boxSizing: 'border-box',
    },
    handle: {
        height: '18px',
        backgroundColor: 'transparent',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        cursor: 'grab',
        position: 'absolute',
        top: '-18px',
        left: '0',
        right: '0',
        padding: '0 4px',
        opacity: 0.4,
        transition: 'opacity 0.2s',
    },
    dots: {
        display: 'grid',
        gridTemplateColumns: 'repeat(2, 1fr)',
        gap: '2px',
    },
    dot: {
        width: '3px',
        height: '3px',
        backgroundColor: '#666',
        borderRadius: '50%',
    },
    deleteBtn: {
        position: 'absolute',
        right: '0',
        background: 'transparent',
        border: 'none',
        color: '#666',
        cursor: 'pointer',
        padding: '2px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
    },
    content: {
        padding: '8px 12px',
        fontSize: '15px',
        outline: 'none',
        minHeight: '2em',
        minWidth: '50px',
        maxWidth: '1200px',
        wordBreak: 'break-word',
        whiteSpace: 'pre-wrap',
        display: 'inline-block',
        cursor: 'text',
        boxSizing: 'border-box',
    }
};

const globalStyles = `
    .floating-text-box img {
        cursor: pointer;
        user-select: none;
        -webkit-user-drag: none;
        transition: outline 0.1s ease;
    }
    .floating-text-box img:hover {
        outline: 1px solid rgba(0, 120, 212, 0.3);
    }
    .floating-text-box img[data-selected="true"] {
        cursor: move !important;
    }
    .audio-bookmark {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 20px;
        height: 20px;
        background-color: #2563eb;
        color: white;
        border-radius: 50%;
        margin: 0 4px;
        cursor: pointer;
        vertical-align: middle;
        transition: transform 0.2s, background-color 0.2s;
        user-select: none;
        box-shadow: 0 1px 3px rgba(0,0,0,0.1);
    }
    .audio-bookmark:hover {
        background-color: #1d4ed8;
        transform: scale(1.1);
    }
    .audio-bookmark svg {
        margin-left: 2px;
    }
`;

if (typeof document !== 'undefined' && !document.getElementById('floating-box-img-styles')) {
    const style = document.createElement('style');
    style.id = 'floating-box-img-styles';
    style.innerHTML = globalStyles;
    document.head.appendChild(style);
}

export default FloatingTextBox;
