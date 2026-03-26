import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { v4 as uuidv4 } from 'uuid';

export interface FloatingTextBox {
    id: string;
    content: string;
    x: number;
    y: number;
    width?: number;
    height?: number;
    type?: 'text' | 'shape' | 'audio';
    audioData?: string; // Base64 or URL
    audioName?: string;
    audioTimestamp?: number;
    audioBookmarks?: { time: number, label: string }[];
    audioSegments?: string[]; // Array of base64 audio segments
}

export interface SketchStroke {
    id: string;
    points: { x: number, y: number }[];
    color: string;
    width: number;
    tool: 'ink' | 'highlighter';
    opacity: number;
}

export interface NotesPage {
    id: string;
    title: string;
    content: string;
    sketchData?: string;
    textBoxes?: FloatingTextBox[];
    strokes?: SketchStroke[];
    createdAt: number;
    updatedAt: number;
}

export interface NotesSection {
    id: string;
    name: string;
    pages: string[]; // Array of Page IDs
}

export interface NotesFolder {
    id: string;
    name: string;
    sections: string[]; // Array of Section IDs
}

interface NotesState {
    folders: Record<string, NotesFolder>;
    sections: Record<string, NotesSection>;
    pages: Record<string, NotesPage>;

    folderOrder: string[]; // To maintain the order of folders

    activeFolderId: string | null;
    activeSectionId: string | null;
    activePageId: string | null;
    isDictating: boolean;

    // Sketch state
    isSketchActive: boolean;
    sketchTool: 'ink' | 'highlighter' | 'rubber' | null;
    inkColor: string;
    highlighterColor: string;
    strokeWidth: number;
    isHighlighterActive: boolean;

    activeStyles: {
        blockType: string;
        isBold: boolean;
        isItalic: boolean;
        isUnderline: boolean;
    };
    isHeadingSticky: boolean;
    stickyHeadingLevel: string;
    typographyFont: string;
    typographySize: string;
    activeFloatingBoxId: string | null;
    isInsideTable: boolean;

    // Selection state
    selectionRect: { x: number, y: number, width: number, height: number } | null;
    selectedBoxIds: string[];
    selectedStrokeIds: string[];
    selectionMode: 'square' | 'lasso';
    lassoPath: { x: number, y: number }[];
    cursorMode: 'text' | 'ink' | 'lasso' | 'highlighter' | 'rubber';
    pendingShape: string | null;
    clipboard: { x: number, y: number, boxes: FloatingTextBox[], strokes: SketchStroke[] } | null;

    // Audio state
    audioStatus: 'idle' | 'recording' | 'playing' | 'paused';
    activeAudioId: string | null;
    activeAudioPageId: string | null;
    audioLevel: number; // 0-100 for visual meter
    audioCurrentTime: number;
    audioTotalTime: number;
    audioBookmarks: Array<{ time: number, label: string }>;
    isAudioStatusBarOpen: boolean;
    isDarkMode: boolean;
    zoomLevel: number;

    // History state
    undoStack: any[];
    redoStack: any[];
    navigationHistory: string[];
    navigationHistoryIndex: number;
    lastSaveTime: number; // For debouncing typing history
    activeTab: 'Text' | 'Add' | 'Sketch' | 'Display' | 'Layout';


    // Actions
    addFolder: (name: string) => void;
    addSection: (folderId: string, name: string) => void;
    addPage: (sectionId: string, title?: string) => void;
    addTextBox: (pageId: string, x: number, y: number, initialContent?: string, type?: 'text' | 'shape' | 'audio', width?: number, height?: number, audioData?: string, audioName?: string, audioTimestamp?: number) => string;
    addTextBoxes: (pageId: string, boxes: { x: number, y: number, content: string, type?: 'text' | 'shape', width?: number, height?: number }[]) => void;
    updateTextBox: (pageId: string, boxId: string, updates: Partial<FloatingTextBox>) => void;
    updateMultipleTextBoxes: (pageId: string, updates: Record<string, Partial<FloatingTextBox>>) => void;
    deleteTextBox: (pageId: string, boxId: string) => void;
    deleteMultipleTextBoxes: (pageId: string, boxIds: string[]) => void;
    
    // Sketch object actions
    addStroke: (pageId: string, stroke: SketchStroke) => void;
    updateStroke: (pageId: string, strokeId: string, updates: Partial<SketchStroke>) => void;
    updateMultipleStrokes: (pageId: string, updates: Record<string, Partial<SketchStroke>>) => void;
    deleteMultipleStrokes: (pageId: string, strokeIds: string[]) => void;

    copyToClipboard: (pageId: string, boxIds: string[], strokeIds?: string[]) => void;
    cutToClipboard: (pageId: string, boxIds: string[], strokeIds?: string[]) => void;
    pasteFromClipboard: (pageId: string, x?: number, y?: number) => void;
    cleanupTextBoxes: (pageId: string) => void;

    renameFolder: (id: string, name: string) => void;
    deleteFolder: (id: string) => void;

    setActiveFolder: (id: string | null) => void;
    setActiveSection: (id: string | null) => void;
    setActivePage: (id: string | null) => void;

    updatePage: (id: string, updates: Partial<NotesPage>) => void;
    deletePage: (sectionId: string, pageId: string) => void;
    movePage: (sectionId: string, pageId: string, direction: 'left' | 'right') => void;
    reorderPages: (sectionId: string, pageIds: string[]) => void;
    copyPage: (pageId: string, targetSectionId: string) => void;
    renamePage: (id: string, title: string) => void;
    renameSection: (id: string, name: string) => void;
    deleteSection: (folderId: string, sectionId: string) => void;
    copySection: (sectionId: string, targetFolderId: string) => void;
    moveSection: (folderId: string, sectionId: string, direction: 'left' | 'right') => void;
    reorderSections: (folderId: string, sectionIds: string[]) => void;
    setFullLineage: (folderId: string | null, sectionId: string | null, pageId: string | null) => void;
    setIsDictating: (isDictating: boolean) => void;

    // Sketch actions
    setIsSketchActive: (active: boolean) => void;
    setSketchTool: (tool: 'ink' | 'highlighter' | 'rubber' | null) => void;
    setActiveTab: (tab: 'Text' | 'Add' | 'Sketch' | 'Display' | 'Layout') => void;
    setInkColor: (color: string, skipHistory?: boolean) => void;
    setHighlighterColor: (color: string, skipHistory?: boolean) => void;
    setStrokeWidth: (width: number, skipHistory?: boolean) => void;
    setIsHighlighterActive: (active: boolean, skipHistory?: boolean) => void;
    setActiveStyles: (styles: NotesState['activeStyles']) => void;
    setIsHeadingSticky: (isSticky: boolean, skipHistory?: boolean) => void;
    setStickyHeadingLevel: (level: string, skipHistory?: boolean) => void;
    setTypographyFont: (font: string, skipHistory?: boolean) => void;
    setTypographySize: (size: string, skipHistory?: boolean) => void;
    setActiveFloatingBoxId: (id: string | null) => void;
    setIsInsideTable: (isInside: boolean) => void;

    // Selection actions
    setSelectionRect: (rect: { x: number, y: number, width: number, height: number } | null) => void;
    setSelectedBoxIds: (ids: string[]) => void;
    setSelectedStrokeIds: (ids: string[]) => void;
    setSelectionMode: (mode: 'square' | 'lasso') => void;
    setLassoPath: (path: { x: number, y: number }[]) => void;
    setCursorMode: (mode: 'text' | 'ink' | 'lasso' | 'highlighter' | 'rubber') => void;
    setPendingShape: (shapeId: string | null) => void;
    clearSelection: () => void;

    // Audio actions
    setAudioStatus: (status: NotesState['audioStatus']) => void;
    setActiveAudioId: (id: string | null) => void;
    setAudioLevel: (level: number) => void;
    setAudioCurrentTime: (time: number) => void;
    setAudioTotalTime: (time: number) => void;
    addAudioBookmark: (pageId: string, boxId: string, time: number, label: string) => void;
    setIsAudioStatusBarOpen: (open: boolean) => void;
    setIsDarkMode: (isDark: boolean) => void;
    setZoomLevel: (zoom: number) => void;

    // History actions
    saveHistory: () => void;
    undo: () => void;
    redo: () => void;
    navigateBack: () => void;
    navigateForward: () => void;
}


// Initial mock data
const INITIAL_PAGE_ID = uuidv4();
const INITIAL_SECTION_ID = uuidv4();
const INITIAL_FOLDER_ID = uuidv4();

export const isBoxEmpty = (box: FloatingTextBox) => {
    if (box.type === 'audio' || box.audioData) return false;
    if (!box.content) return true;
    const lower = box.content.toLowerCase();
    if (lower.includes('<img') || lower.includes('<table') || lower.includes('class="audio-bookmark"')) return false;
    const text = box.content.replace(/<[^>]*>/g, '').replace(/&nbsp;/ig, '').trim();
    return text === '';
};



const initialState = {
    folders: {
        [INITIAL_FOLDER_ID]: {
            id: INITIAL_FOLDER_ID,
            name: 'My First Folder',
            sections: [INITIAL_SECTION_ID],
        }
    },
    sections: {
        [INITIAL_SECTION_ID]: {
            id: INITIAL_SECTION_ID,
            name: 'General',
            pages: [INITIAL_PAGE_ID],
        }
    },
    pages: {
        [INITIAL_PAGE_ID]: {
            id: INITIAL_PAGE_ID,
            title: 'Untitled Page',
            content: '',
            createdAt: Date.now(),
            updatedAt: Date.now(),
        }
    },
    folderOrder: [INITIAL_FOLDER_ID],
    activeFolderId: INITIAL_FOLDER_ID,
    activeSectionId: INITIAL_SECTION_ID,
    activePageId: INITIAL_PAGE_ID,
    isDictating: false,

    // Sketch defaults
    isSketchActive: false,
    sketchTool: null,
    inkColor: '#000000',
    highlighterColor: '#ffff00',
    strokeWidth: 0.5,
    isHighlighterActive: false,
    activeStyles: {
        blockType: 'P',
        isBold: false,
        isItalic: false,
        isUnderline: false,
    },
    isHeadingSticky: false,
    stickyHeadingLevel: 'H1',
    typographyFont: 'Inter',
    typographySize: '11',
    activeFloatingBoxId: null,
    isInsideTable: false,
    selectionRect: null,
    selectedBoxIds: [],
    selectedStrokeIds: [],
    selectionMode: 'square' as const,
    lassoPath: [] as { x: number, y: number }[],
    cursorMode: 'text' as const,
    pendingShape: null,
    clipboard: null,

    // Audio defaults
    audioStatus: 'idle' as const,
    activeAudioId: null,
    activeAudioPageId: null,
    audioLevel: 0,
    audioCurrentTime: 0,
    audioTotalTime: 0,
    audioBookmarks: [],
    isAudioStatusBarOpen: false,
    isDarkMode: false,
    zoomLevel: 1,

    // History initial state
    undoStack: [],
    redoStack: [],
    navigationHistory: [INITIAL_PAGE_ID],
    navigationHistoryIndex: 0,
    lastSaveTime: 0,
    activeTab: 'Text' as const,
};


export const useNotesStore = create<NotesState>()(
    persist(
        (set, get) => ({
            ...initialState,

            // History Actions Implementation
            saveHistory: () => {
                const state = get();
                const snapshot = {
                    folders: JSON.parse(JSON.stringify(state.folders)),
                    sections: JSON.parse(JSON.stringify(state.sections)),
                    pages: JSON.parse(JSON.stringify(state.pages)),
                    folderOrder: [...state.folderOrder],
                    activeFolderId: state.activeFolderId,
                    activeSectionId: state.activeSectionId,
                    activePageId: state.activePageId,
                    activeTab: state.activeTab,
                    cursorMode: state.cursorMode,
                    sketchTool: state.sketchTool,
                    inkColor: state.inkColor,
                    highlighterColor: state.highlighterColor,
                    strokeWidth: state.strokeWidth,
                    typographyFont: state.typographyFont,
                    typographySize: state.typographySize,
                    isHeadingSticky: state.isHeadingSticky,
                    stickyHeadingLevel: state.stickyHeadingLevel,
                    isHighlighterActive: state.isHighlighterActive
                };
                
                set((s) => ({
                    undoStack: [...s.undoStack.slice(-49), snapshot], // Limit to 50
                    redoStack: [] // Clear redo on new action
                }));
            },

            undo: () => {
                const state = get();
                const { undoStack, redoStack } = state;
                if (undoStack.length === 0) return;

                const previous = undoStack[undoStack.length - 1];
                const current = {
                    folders: JSON.parse(JSON.stringify(state.folders)),
                    sections: JSON.parse(JSON.stringify(state.sections)),
                    pages: JSON.parse(JSON.stringify(state.pages)),
                    folderOrder: [...state.folderOrder],
                    activeFolderId: state.activeFolderId,
                    activeSectionId: state.activeSectionId,
                    activePageId: state.activePageId,
                    activeTab: state.activeTab,
                    cursorMode: state.cursorMode,
                    sketchTool: state.sketchTool,
                    inkColor: state.inkColor,
                    highlighterColor: state.highlighterColor,
                    strokeWidth: state.strokeWidth,
                    typographyFont: state.typographyFont,
                    typographySize: state.typographySize,
                    isHeadingSticky: state.isHeadingSticky,
                    stickyHeadingLevel: state.stickyHeadingLevel,
                    isHighlighterActive: state.isHighlighterActive
                };

                set({
                    ...previous,
                    undoStack: undoStack.slice(0, -1),
                    redoStack: [...redoStack, current]
                });
            },

            redo: () => {
                const state = get();
                const { undoStack, redoStack } = state;
                if (redoStack.length === 0) return;

                const next = redoStack[redoStack.length - 1];
                const current = {
                    folders: JSON.parse(JSON.stringify(state.folders)),
                    sections: JSON.parse(JSON.stringify(state.sections)),
                    pages: JSON.parse(JSON.stringify(state.pages)),
                    folderOrder: [...state.folderOrder],
                    activeFolderId: state.activeFolderId,
                    activeSectionId: state.activeSectionId,
                    activePageId: state.activePageId,
                    activeTab: state.activeTab,
                    cursorMode: state.cursorMode,
                    sketchTool: state.sketchTool,
                    inkColor: state.inkColor,
                    highlighterColor: state.highlighterColor,
                    strokeWidth: state.strokeWidth,
                    typographyFont: state.typographyFont,
                    typographySize: state.typographySize,
                    isHeadingSticky: state.isHeadingSticky,
                    stickyHeadingLevel: state.stickyHeadingLevel,
                    isHighlighterActive: state.isHighlighterActive
                };

                set({
                    ...next,
                    redoStack: redoStack.slice(0, -1),
                    undoStack: [...undoStack, current]
                });
            },

            navigateBack: () => {
                const { navigationHistory, navigationHistoryIndex } = get();
                if (navigationHistoryIndex > 0) {
                    const newIndex = navigationHistoryIndex - 1;
                    const pageId = navigationHistory[newIndex];
                    
                    set((state) => {
                        const page = state.pages[pageId];
                        const audioBoxOnNewPage = page?.textBoxes?.find(b => b.type === 'audio');
                        const shouldKeepBar = state.isAudioStatusBarOpen || state.audioStatus !== 'idle';
                        return { 
                            navigationHistoryIndex: newIndex,
                            activePageId: pageId,
                            activeAudioId: shouldKeepBar ? state.activeAudioId : (audioBoxOnNewPage ? audioBoxOnNewPage.id : null),
                            isAudioStatusBarOpen: shouldKeepBar
                        };
                    });
                }
            },

            navigateForward: () => {
                const { navigationHistory, navigationHistoryIndex } = get();
                if (navigationHistoryIndex < navigationHistory.length - 1) {
                    const newIndex = navigationHistoryIndex + 1;
                    const pageId = navigationHistory[newIndex];
                    
                    set((state) => {
                        const page = state.pages[pageId];
                        const audioBoxOnNewPage = page?.textBoxes?.find(b => b.type === 'audio');
                        const shouldKeepBar = state.isAudioStatusBarOpen || state.audioStatus !== 'idle';
                        return { 
                            navigationHistoryIndex: newIndex,
                            activePageId: pageId,
                            activeAudioId: shouldKeepBar ? state.activeAudioId : (audioBoxOnNewPage ? audioBoxOnNewPage.id : null),
                            isAudioStatusBarOpen: shouldKeepBar
                        };
                    });
                }
            },


            addFolder: (name) => {
                get().saveHistory();
                const id = uuidv4();
                set((state) => ({
                    folders: { ...state.folders, [id]: { id, name, sections: [] } },
                    folderOrder: [...state.folderOrder, id],
                    activeFolderId: id,
                    activeSectionId: null,
                    activePageId: null,
                }));
            },

            addSection: (folderId, name) => {
                get().saveHistory();
                const id = uuidv4();
                set((state) => {
                    const folder = state.folders[folderId];
                    if (!folder) return state;

                    return {
                        sections: { ...state.sections, [id]: { id, name, pages: [] } },
                        folders: {
                            ...state.folders,
                            [folderId]: { ...folder, sections: [...folder.sections, id] },
                        },
                        activeSectionId: id,
                        activePageId: null,
                    };
                });
            },

            addPage: (sectionId, title = 'Untitled Page') => {
                get().saveHistory();
                const id = uuidv4();
                const now = Date.now();
                set((state) => {
                    const section = state.sections[sectionId];
                    if (!section) return state;

                    return {
                        pages: {
                            ...state.pages,
                            [id]: { id, title, content: '', createdAt: now, updatedAt: now },
                        },
                        sections: {
                            ...state.sections,
                            [sectionId]: { ...section, pages: [...section.pages, id] },
                        },
                        activePageId: id,
                    };
                });
            },

            addTextBoxes: (pageId, newBoxes) => {
                get().saveHistory();
                set((state) => {
                    const page = state.pages[pageId];
                    if (!page) return state;

                    const existingBoxes = page.textBoxes || [];
                    const addedBoxes = newBoxes.map(b => ({
                        id: uuidv4(),
                        content: b.content,
                        x: b.x,
                        y: b.y,
                        type: b.type || 'text',
                        width: b.width,
                        height: b.height
                    }));

                    return {
                        pages: {
                            ...state.pages,
                            [pageId]: {
                                ...page,
                                textBoxes: [...existingBoxes, ...addedBoxes],
                                updatedAt: Date.now(),
                            }
                        }
                    };
                });
            },

            addTextBox: (pageId, x, y, initialContent = '', type = 'text', width, height, audioData, audioName, audioTimestamp) => {
                get().saveHistory();
                const id = uuidv4();
                set((state) => {
                    const page = state.pages[pageId];
                    if (!page) return state;
                    
                    const existingBoxes = page.textBoxes || [];
                    const filteredBoxes = existingBoxes.filter(box => !isBoxEmpty(box));

                    return {
                        pages: {
                            ...state.pages,
                            [pageId]: {
                                ...page,
                                textBoxes: [...filteredBoxes, { 
                                    id, content: initialContent, x, y, type, width, height,
                                    audioData, audioName, audioTimestamp 
                                }],
                                updatedAt: Date.now(),
                            }
                        }
                    };
                });
                return id;
            },

            cleanupTextBoxes: (pageId) => {
                set((state) => {
                    const page = state.pages[pageId];
                    if (!page || !page.textBoxes) return state;

                    const filteredBoxes = page.textBoxes.filter(box => !isBoxEmpty(box));

                    if (filteredBoxes.length === page.textBoxes.length) return state;

                    // Clear active box if it's being cleaned up
                    const cleanedUpActiveBox = state.activeFloatingBoxId && !filteredBoxes.some(b => b.id === state.activeFloatingBoxId);

                    return {
                        pages: {
                            ...state.pages,
                            [pageId]: {
                                ...page,
                                textBoxes: filteredBoxes,
                                updatedAt: Date.now(),
                            }
                        },
                        activeFloatingBoxId: cleanedUpActiveBox ? null : state.activeFloatingBoxId
                    };
                });
            },

            updateTextBox: (pageId, boxId, updates) => {
                const now = Date.now();
                const { lastSaveTime } = get();
                const box = get().pages[pageId]?.textBoxes?.find(b => b.id === boxId);
                const isOnlyContent = Object.keys(updates).length === 1 && 'content' in updates;

                // Debounce history for typing (1 second)
                if (now - lastSaveTime > 1000) {
                    // Only save history if the box isn't currently empty (to avoid redundant empty state)
                    // or if it's more than just a content update (like moving/resizing).
                    if (!box || !isBoxEmpty(box) || !isOnlyContent) {
                        get().saveHistory();
                    }
                    set({ lastSaveTime: now });
                }

                set((state) => {
                    const page = state.pages[pageId];
                    if (!page || !page.textBoxes) return state;
                    const textBoxes = page.textBoxes.map(box =>
                        box.id === boxId ? { ...box, ...updates } : box
                    );
                    return {
                        pages: {
                            ...state.pages,
                            [pageId]: { ...page, textBoxes, updatedAt: Date.now() }
                        }
                    };
                });
            },

            updateMultipleTextBoxes: (pageId, updates) => {
                get().saveHistory();
                set((state) => {
                    const page = state.pages[pageId];
                    if (!page || !page.textBoxes) return state;

                    const textBoxes = page.textBoxes.map(box => {
                        const boxUpdates = updates[box.id];
                        return boxUpdates ? { ...box, ...boxUpdates } : box;
                    });

                    return {
                        pages: {
                            ...state.pages,
                            [pageId]: { ...page, textBoxes, updatedAt: Date.now() }
                        }
                    };
                });
            },

            deleteTextBox: (pageId, boxId) => {
                get().saveHistory();
                set((state) => {
                    const page = state.pages[pageId];
                    if (!page || !page.textBoxes) return state;
                    
                    const boxToDelete = page.textBoxes.find(b => b.id === boxId);
                    const isAudio = boxToDelete?.type === 'audio';
                    let textBoxes = page.textBoxes.filter(box => box.id !== boxId);
                    
                    if (isAudio) {
                        // Strip bookmarks from all other text boxes on this page
                        textBoxes = textBoxes.map(box => ({
                            ...box,
                            content: box.content ? box.content.replace(/<span class="audio-bookmark"[^>]*>.*?<\/span>/g, '') : box.content
                        }));
                    }
                    
                    const nextState: Partial<NotesState> = {
                        pages: {
                            ...state.pages,
                            [pageId]: { ...page, textBoxes, updatedAt: Date.now() }
                        },
                        activeFloatingBoxId: state.activeFloatingBoxId === boxId ? null : state.activeFloatingBoxId
                    };

                    if (isAudio) {
                        nextState.isAudioStatusBarOpen = false;
                        if (state.activeAudioId === boxId) {
                            nextState.activeAudioId = null;
                            nextState.activeAudioPageId = null;
                            nextState.audioStatus = 'idle';
                            nextState.audioCurrentTime = 0;
                            nextState.audioTotalTime = 0;
                            nextState.audioBookmarks = [];
                        }
                    }

                    return nextState;
                });
            },
            
            deleteMultipleTextBoxes: (pageId, boxIds) => {
                get().saveHistory();
                set((state) => {
                    const page = state.pages[pageId];
                    if (!page || !page.textBoxes) return state;
                    
                    const boxesToDelete = page.textBoxes.filter(b => boxIds.includes(b.id));
                    const hasAudio = boxesToDelete.some(b => b.type === 'audio');
                    const isActiveAudioDeleted = boxesToDelete.some(b => b.id === state.activeAudioId);
                    
                    let textBoxes = page.textBoxes.filter(box => !boxIds.includes(box.id));
                    
                    if (hasAudio) {
                        // Strip bookmarks from all remaining text boxes on this page
                        textBoxes = textBoxes.map(box => ({
                            ...box,
                            content: box.content ? box.content.replace(/<span class="audio-bookmark"[^>]*>.*?<\/span>/g, '') : box.content
                        }));
                    }
                    
                    const nextState: Partial<NotesState> = {
                        pages: {
                            ...state.pages,
                            [pageId]: { ...page, textBoxes, updatedAt: Date.now() }
                        },
                        selectedBoxIds: [],
                        activeFloatingBoxId: (state.activeFloatingBoxId && boxIds.includes(state.activeFloatingBoxId)) ? null : state.activeFloatingBoxId
                    };

                    if (hasAudio) {
                        nextState.isAudioStatusBarOpen = false;
                        if (isActiveAudioDeleted) {
                            nextState.activeAudioId = null;
                            nextState.activeAudioPageId = null;
                            nextState.audioStatus = 'idle';
                            nextState.audioCurrentTime = 0;
                            nextState.audioTotalTime = 0;
                            nextState.audioBookmarks = [];
                        }
                    }

                    return nextState;
                });
            },

            addStroke: (pageId, stroke) => {
                get().saveHistory();
                set((state) => {
                    const page = state.pages[pageId];
                    if (!page) return state;
                    const strokes = page.strokes || [];
                    return {
                        pages: {
                            ...state.pages,
                            [pageId]: {
                                ...page,
                                strokes: [...strokes, stroke],
                                updatedAt: Date.now()
                            }
                        }
                    };
                });
            },

            updateStroke: (pageId, strokeId, updates) => {
                get().saveHistory();
                set((state) => {
                    const page = state.pages[pageId];
                    if (!page || !page.strokes) return state;
                    const strokes = page.strokes.map(s => s.id === strokeId ? { ...s, ...updates } : s);
                    return {
                        pages: {
                            ...state.pages,
                            [pageId]: { ...page, strokes, updatedAt: Date.now() }
                        }
                    };
                });
            },

            updateMultipleStrokes: (pageId, updates) => {
                get().saveHistory();
                set((state) => {
                    const page = state.pages[pageId];
                    if (!page || !page.strokes) return state;
                    const strokes = page.strokes.map(s => {
                        const sUpdates = updates[s.id];
                        return sUpdates ? { ...s, ...sUpdates } : s;
                    });
                    return {
                        pages: {
                            ...state.pages,
                            [pageId]: { ...page, strokes, updatedAt: Date.now() }
                        }
                    };
                });
            },

            deleteMultipleStrokes: (pageId, strokeIds) => {
                get().saveHistory();
                set((state) => {
                    const page = state.pages[pageId];
                    if (!page || !page.strokes) return state;
                    const strokes = page.strokes.filter(s => !strokeIds.includes(s.id));
                    return {
                        pages: {
                            ...state.pages,
                            [pageId]: { ...page, strokes, updatedAt: Date.now() }
                        },
                        selectedStrokeIds: state.selectedStrokeIds.filter(id => !strokeIds.includes(id))
                    };
                });
            },

            copyToClipboard: (pageId, boxIds, strokeIds = []) => {
                const state = get();
                const page = state.pages[pageId];
                if (!page) return;

                const selectedBoxes = (page.textBoxes || []).filter(box => boxIds.includes(box.id));
                const selectedStrokes = (page.strokes || []).filter(s => strokeIds.includes(s.id));
                
                if (selectedBoxes.length === 0 && selectedStrokes.length === 0) return;

                // Find center point to facilitate relative pasting
                const boxX = selectedBoxes.length > 0 ? selectedBoxes.map(b => b.x) : [];
                const boxY = selectedBoxes.length > 0 ? selectedBoxes.map(b => b.y) : [];
                const strokeX = selectedStrokes.flatMap(s => s.points.map(p => p.x));
                const strokeY = selectedStrokes.flatMap(s => s.points.map(p => p.y));
                
                const allX = [...boxX, ...strokeX];
                const allY = [...boxY, ...strokeY];
                
                const minX = Math.min(...allX);
                const minY = Math.min(...allY);

                set({
                    clipboard: {
                        x: minX,
                        y: minY,
                        boxes: JSON.parse(JSON.stringify(selectedBoxes)), // Deep copy
                        strokes: JSON.parse(JSON.stringify(selectedStrokes))
                    }
                });
            },

            cutToClipboard: (pageId, boxIds, strokeIds = []) => {
                const { copyToClipboard, deleteMultipleTextBoxes, deleteMultipleStrokes } = get();
                copyToClipboard(pageId, boxIds, strokeIds);
                if (boxIds.length > 0) deleteMultipleTextBoxes(pageId, boxIds);
                if (strokeIds.length > 0) deleteMultipleStrokes(pageId, strokeIds);
            },

            pasteFromClipboard: (pageId, x, y) => {
                get().saveHistory();
                set((state) => {
                    const page = state.pages[pageId];
                    if (!page || !state.clipboard) return state;

                    const offsetX = x !== undefined ? x - state.clipboard.x : 20;
                    const offsetY = y !== undefined ? y - state.clipboard.y : 20;

                    const pastedBoxes = state.clipboard.boxes.map(box => ({
                        ...box,
                        id: uuidv4(),
                        x: box.x + offsetX,
                        y: box.y + offsetY
                    }));

                    const pastedStrokes = (state.clipboard.strokes || []).map(stroke => ({
                        ...stroke,
                        id: uuidv4(),
                        points: stroke.points.map(p => ({ x: p.x + offsetX, y: p.y + offsetY }))
                    }));

                    const existingBoxes = page.textBoxes || [];
                    const existingStrokes = page.strokes || [];
                    
                    const newBoxIds = pastedBoxes.map(b => b.id);
                    const newStrokeIds = pastedStrokes.map(s => s.id);

                    return {
                        pages: {
                            ...state.pages,
                            [pageId]: {
                                ...page,
                                textBoxes: [...existingBoxes, ...pastedBoxes],
                                strokes: [...existingStrokes, ...pastedStrokes],
                                updatedAt: Date.now(),
                            }
                        },
                        selectedBoxIds: newBoxIds,
                        selectedStrokeIds: newStrokeIds
                    };
                });
            },

            renameFolder: (id, name) => {
                get().saveHistory();
                set((state) => {
                    const folder = state.folders[id];
                    if (!folder) return state;
                    return {
                        folders: { ...state.folders, [id]: { ...folder, name } }
                    };
                });
            },

            deleteFolder: (id) => {
                get().saveHistory();
                set((state) => {
                    const { [id]: deletedFolder, ...remainingFolders } = state.folders;
                    const folderOrder = state.folderOrder.filter(fId => fId !== id);
                    
                    let newActiveFolderId = state.activeFolderId;
                    if (state.activeFolderId === id) {
                        newActiveFolderId = folderOrder.length > 0 ? folderOrder[0] : null;
                    }

                    return {
                        folders: remainingFolders,
                        folderOrder,
                        activeFolderId: newActiveFolderId,
                        activeSectionId: state.activeFolderId === id ? null : state.activeSectionId,
                        activePageId: state.activeFolderId === id ? null : state.activePageId,
                    };
                });
            },

            setActiveFolder: (id) => {
                get().saveHistory();
                set({ activeFolderId: id });
            },

            setActiveSection: (id) => {
                get().saveHistory();
                set((state) => {
                    const section = id ? state.sections[id] : null;
                    const firstPageId = section && section.pages.length > 0 ? section.pages[0] : null;
                    const firstPage = firstPageId ? state.pages[firstPageId] : null;
                    const audioBoxOnNewPage = firstPage?.textBoxes?.find(b => b.type === 'audio');
                    
                    // Keep bar open if it's already open OR if audio is active (playing/recording)
                    const shouldKeepBar = state.isAudioStatusBarOpen || state.audioStatus !== 'idle';
                    
                    return { 
                        activeSectionId: id, 
                        activePageId: firstPageId,
                        activeAudioId: shouldKeepBar ? state.activeAudioId : (audioBoxOnNewPage ? audioBoxOnNewPage.id : null),
                        isAudioStatusBarOpen: shouldKeepBar
                    };
                });
            },

            setActivePage: (id) => {
                if (!id) return;
                get().saveHistory();
                set((state) => {
                    const { navigationHistory, navigationHistoryIndex } = state;
                    // If we are navigating to a new page, clear the forward history
                    const newHistory = navigationHistory.slice(0, navigationHistoryIndex + 1);
                    
                    // Only add to history if it's different from the current page
                    if (newHistory[newHistory.length - 1] !== id) {
                        newHistory.push(id);
                    }
                    
                    const page = state.pages[id];
                    const audioBoxOnNewPage = page?.textBoxes?.find(b => b.type === 'audio');
                    
                    // Keep bar open if it's already open OR if audio is active (playing/recording)
                    const shouldKeepBar = state.isAudioStatusBarOpen || state.audioStatus !== 'idle';
                    
                    return { 
                        navigationHistory: newHistory,
                        navigationHistoryIndex: newHistory.length - 1,
                        activePageId: id,
                        activeAudioId: shouldKeepBar ? state.activeAudioId : (audioBoxOnNewPage ? audioBoxOnNewPage.id : null),
                        isAudioStatusBarOpen: shouldKeepBar
                    };
                });
            },


            updatePage: (id, updates) => {
                get().saveHistory();
                set((state) => {
                    const page = state.pages[id];
                    if (!page) return state;
                    return {
                        pages: {
                            ...state.pages,
                            [id]: { ...page, ...updates, updatedAt: Date.now() },
                        },
                    };
                });
            },

            deletePage: (sectionId, pageId) => {
                get().saveHistory();
                set((state) => {
                    const section = state.sections[sectionId];
                    if (!section) return state;

                    const newPages = section.pages.filter(id => id !== pageId);
                    const { [pageId]: _, ...remainingPages } = state.pages;

                    let newActivePageId = state.activePageId;
                    if (state.activePageId === pageId) {
                        newActivePageId = newPages.length > 0 ? newPages[0] : null;
                    }

                    return {
                        sections: {
                            ...state.sections,
                            [sectionId]: { ...section, pages: newPages }
                        },
                        pages: remainingPages,
                        activePageId: newActivePageId
                    };
                });
            },

            movePage: (sectionId, pageId, direction) => {
                get().saveHistory();
                set((state) => {
                    const section = state.sections[sectionId];
                    if (!section) return state;

                    const index = section.pages.indexOf(pageId);
                    if (index === -1) return state;

                    const newPages = [...section.pages];
                    if (direction === 'left' && index > 0) {
                        [newPages[index], newPages[index - 1]] = [newPages[index - 1], newPages[index]];
                    } else if (direction === 'right' && index < newPages.length - 1) {
                        [newPages[index], newPages[index + 1]] = [newPages[index + 1], newPages[index]];
                    } else {
                        return state;
                    }

                    return {
                        sections: {
                            ...state.sections,
                            [sectionId]: { ...section, pages: newPages }
                        }
                    };
                });
            },

            renameSection: (id, name) => {
                get().saveHistory();
                set((state) => {
                    const section = state.sections[id];
                    if (!section) return state;
                    return {
                        sections: { ...state.sections, [id]: { ...section, name } }
                    };
                });
            },

            deleteSection: (folderId, sectionId) => {
                get().saveHistory();
                set((state) => {
                    const folder = state.folders[folderId];
                    const section = state.sections[sectionId];
                    if (!folder || !section) return state;

                    // Remove section from folder
                    const newSections = folder.sections.filter(id => id !== sectionId);
                    
                    // Remove all pages in the section
                    const { [sectionId]: _, ...remainingSections } = state.sections;
                    const remainingPages = { ...state.pages };
                    section.pages.forEach(pageId => {
                        delete remainingPages[pageId];
                    });

                    let newActiveSectionId = state.activeSectionId;
                    let newActivePageId = state.activePageId;

                    if (state.activeSectionId === sectionId) {
                        newActiveSectionId = newSections.length > 0 ? newSections[0] : null;
                        if (newActiveSectionId) {
                            const nextSection = state.sections[newActiveSectionId];
                            newActivePageId = nextSection && nextSection.pages.length > 0 ? nextSection.pages[0] : null;
                        } else {
                            newActivePageId = null;
                        }
                    }

                    return {
                        folders: {
                            ...state.folders,
                            [folderId]: { ...folder, sections: newSections }
                        },
                        sections: remainingSections,
                        pages: remainingPages,
                        activeSectionId: newActiveSectionId,
                        activePageId: newActivePageId
                    };
                });
            },

            copySection: (sectionId, targetFolderId) => {
                get().saveHistory();
                set((state) => {
                    const sourceSection = state.sections[sectionId];
                    const targetFolder = state.folders[targetFolderId];
                    if (!sourceSection || !targetFolder) return state;

                    const newSectionId = uuidv4();
                    const newPages: Record<string, NotesPage> = {};

                    // Copy all pages
                    const newPageIds = sourceSection.pages.map(pid => {
                        const sourcePage = state.pages[pid];
                        const newId = uuidv4();
                        const now = Date.now();
                        newPages[newId] = {
                            ...JSON.parse(JSON.stringify(sourcePage)),
                            id: newId,
                            createdAt: now,
                            updatedAt: now
                        };
                        return newId;
                    });

                    const newSection: NotesSection = {
                        ...JSON.parse(JSON.stringify(sourceSection)),
                        id: newSectionId,
                        name: `${sourceSection.name} (Copy)`,
                        pages: newPageIds
                    };

                    return {
                        sections: {
                            ...state.sections,
                            [newSectionId]: newSection
                        },
                        pages: {
                            ...state.pages,
                            ...newPages
                        },
                        folders: {
                            ...state.folders,
                            [targetFolderId]: {
                                ...targetFolder,
                                sections: [...targetFolder.sections, newSectionId]
                            }
                        },
                        activeSectionId: newSectionId,
                        activePageId: newPageIds.length > 0 ? newPageIds[0] : null
                    };
                });
            },

            moveSection: (folderId, sectionId, direction) => {
                get().saveHistory();
                set((state) => {
                    const folder = state.folders[folderId];
                    if (!folder) return state;

                    const index = folder.sections.indexOf(sectionId);
                    if (index === -1) return state;

                    const newSections = [...folder.sections];
                    if (direction === 'left' && index > 0) {
                        [newSections[index], newSections[index - 1]] = [newSections[index - 1], newSections[index]];
                    } else if (direction === 'right' && index < newSections.length - 1) {
                        [newSections[index], newSections[index + 1]] = [newSections[index + 1], newSections[index]];
                    } else {
                        return state;
                    }

                    return {
                        folders: {
                            ...state.folders,
                            [folderId]: { ...folder, sections: newSections }
                        }
                    };
                });
            },

            reorderSections: (folderId, sectionIds) => {
                get().saveHistory();
                set((state) => {
                    const folder = state.folders[folderId];
                    if (!folder) return state;

                    return {
                        folders: {
                            ...state.folders,
                            [folderId]: { ...folder, sections: sectionIds }
                        }
                    };
                });
            },

            reorderPages: (sectionId, pageIds) => {
                get().saveHistory();
                set((state) => {
                    const section = state.sections[sectionId];
                    if (!section) return state;

                    return {
                        sections: {
                            ...state.sections,
                            [sectionId]: { ...section, pages: pageIds }
                        }
                    };
                });
            },

            copyPage: (pageId, targetSectionId) => {
                get().saveHistory();
                set((state) => {
                    const sourcePage = state.pages[pageId];
                    const targetSection = state.sections[targetSectionId];
                    if (!sourcePage || !targetSection) return state;

                    const newPageId = uuidv4();
                    const now = Date.now();
                    const newPage: NotesPage = {
                        ...JSON.parse(JSON.stringify(sourcePage)),
                        id: newPageId,
                        title: `${sourcePage.title} (Copy)`,
                        createdAt: now,
                        updatedAt: now
                    };

                    return {
                        pages: {
                            ...state.pages,
                            [newPageId]: newPage
                        },
                        sections: {
                            ...state.sections,
                            [targetSectionId]: {
                                ...targetSection,
                                pages: [...targetSection.pages, newPageId]
                            }
                        },
                        activePageId: newPageId
                    };
                });
            },

            renamePage: (id, title) => {
                const now = Date.now();
                const { lastSaveTime } = get();
                
                if (now - lastSaveTime > 1000) {
                    get().saveHistory();
                    set({ lastSaveTime: now });
                }

                set((state) => {
                    const page = state.pages[id];
                    if (!page) return state;
                    return {
                        pages: {
                            ...state.pages,
                            [id]: { ...page, title, updatedAt: Date.now() }
                        }
                    };
                });
            },

            setFullLineage: (folderId, sectionId, pageId) => {
                if (pageId) get().setActivePage(pageId);
                set((state) => {
                    const page = pageId ? state.pages[pageId] : null;
                    const audioBoxOnNewPage = page?.textBoxes?.find(b => b.type === 'audio');
                    
                    // Keep bar open if it's already open OR if audio is active (playing/recording)
                    const shouldKeepBar = state.isAudioStatusBarOpen || state.audioStatus !== 'idle';
                    
                    return { 
                        activeFolderId: folderId, 
                        activeSectionId: sectionId, 
                        activeAudioId: shouldKeepBar ? state.activeAudioId : (audioBoxOnNewPage ? audioBoxOnNewPage.id : null),
                        isAudioStatusBarOpen: shouldKeepBar
                    };
                });
            },

            setIsDictating: (isDictating) => set({ isDictating }),

            // Sketch actions
            setIsSketchActive: (active) => set({ isSketchActive: active }),
            setSketchTool: (tool) => {
                get().saveHistory();
                set({ sketchTool: tool });
            },
            setActiveTab: (tab) => {
                get().saveHistory();
                set({ activeTab: tab });
            },
            setInkColor: (color: string, skipHistory?: boolean) => {
                if (!skipHistory) get().saveHistory();
                set({ inkColor: color });
            },
            setHighlighterColor: (color: string, skipHistory?: boolean) => {
                if (!skipHistory) get().saveHistory();
                set({ highlighterColor: color });
            },
            setStrokeWidth: (width: number, skipHistory?: boolean) => {
                if (!skipHistory) get().saveHistory();
                set({ strokeWidth: width });
            },
            setIsHighlighterActive: (active: boolean, skipHistory?: boolean) => {
                if (!skipHistory) get().saveHistory();
                set({ isHighlighterActive: active });
            },
            setActiveStyles: (activeStyles: any) => set({ activeStyles }),
            setIsHeadingSticky: (isSticky: boolean, skipHistory?: boolean) => {
                if (!skipHistory) get().saveHistory();
                set({ isHeadingSticky: isSticky });
            },
            setStickyHeadingLevel: (level: string, skipHistory?: boolean) => {
                if (!skipHistory) get().saveHistory();
                set({ stickyHeadingLevel: level });
            },
            setTypographyFont: (font: string, skipHistory?: boolean) => {
                if (!skipHistory) get().saveHistory();
                set({ typographyFont: font });
            },
            setTypographySize: (size: string, skipHistory?: boolean) => {
                if (!skipHistory) get().saveHistory();
                set({ typographySize: size });
            },
            setActiveFloatingBoxId: (activeFloatingBoxId) => set({ activeFloatingBoxId }),
            setIsInsideTable: (isInsideTable) => set({ isInsideTable }),

            // Selection actions
            setSelectionRect: (selectionRect) => set({ selectionRect }),
            setSelectedBoxIds: (selectedBoxIds) => set({ selectedBoxIds }),
            setSelectedStrokeIds: (selectedStrokeIds) => set({ selectedStrokeIds }),
            setSelectionMode: (selectionMode) => set({ selectionMode }),
            setLassoPath: (lassoPath) => set({ lassoPath }),
            setCursorMode: (cursorMode) => {
                get().saveHistory();
                set({ cursorMode });
            },
            setPendingShape: (pendingShape) => set({ pendingShape }),
            clearSelection: () => set({ selectionRect: null, selectedBoxIds: [], selectedStrokeIds: [], lassoPath: [] }),

            // Audio actions
            setAudioStatus: (audioStatus) => set({ audioStatus }),
            setActiveAudioId: (activeAudioId) => set({ activeAudioId }),
            setAudioLevel: (audioLevel) => set({ audioLevel }),
            setAudioCurrentTime: (audioCurrentTime) => set({ audioCurrentTime }),
            setAudioTotalTime: (audioTotalTime) => set({ audioTotalTime }),
            addAudioBookmark: (pageId, boxId, time, label) => {
                set((state) => {
                    const page = state.pages[pageId];
                    if (!page) return state;
                    const boxes = page.textBoxes?.map(box => 
                        box.id === boxId 
                        ? { ...box, audioBookmarks: [...(box.audioBookmarks || []), { time, label }] }
                        : box
                    );
                    return {
                        ...state,
                        pages: { ...state.pages, [pageId]: { ...page, textBoxes: boxes } },
                        audioBookmarks: [...state.audioBookmarks, { time, label }]
                    };
                });
            },
            setIsAudioStatusBarOpen: (open) => set({ isAudioStatusBarOpen: open }),
            setIsDarkMode: (isDarkMode) => set({ isDarkMode }),
            setZoomLevel: (zoomLevel) => set({ zoomLevel }),
        }),
        {
            name: 'guaranti-memori-notes-storage-v2', // Updated key to avoid collision with old schema
            partialize: (state) => {
                const { undoStack, redoStack, navigationHistory, navigationHistoryIndex, ...rest } = state;
                return rest;
            },
        }

    )
);
