import React, { useState, useEffect, useMemo } from 'react';
import {
    Scissors, Copy, Clipboard, Type as TypeIcon,
    ListTodo, Star, Grid, FileText, Image as ImageIcon,
    Eraser, PenTool, Palette, ZoomIn, ZoomOut,
    Moon, Eye, Home, Plus, Bold, Italic, Underline,
    Strikethrough, PaintBucket, Map, Mic2, Info, List, ListOrdered,
    Indent, Outdent, AlignLeft, AlignCenter, AlignRight, AlignJustify,
    Type, Baseline, Highlighter, CheckSquare, Info as InfoIcon,
    ChevronDown, Table, Paperclip, Printer, Pi, Shapes,
    Highlighter as HighlighterIcon, TableProperties, ArrowUpToLine, ArrowDownToLine,
    ArrowLeftToLine, ArrowRightToLine, Trash2, Frame,
    MousePointer2, Upload, MousePointer, Hash,
    Undo2, Redo2, ArrowLeft, ArrowRight
} from 'lucide-react';

import { useNotesStore } from '../../store/notesStore';
import { processFileForNotes } from '../../utils/fileProcessor';
import { SHAPE_TEMPLATES } from './ShapeTemplates';

// SHAPE_TEMPLATES removed (now imported)

interface NotesRibbonProps {
    onGoHome: () => void;
    onGoMap: () => void;
    onShowShortcuts: () => void;
}

const TABS = ['Text', 'Add', 'Sketch', 'Display', 'Layout'] as const;
type TabType = typeof TABS[number];

const DeleteRowIcon = ({ size = 18 }: { size?: number }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect x="2" y="9" width="14" height="6" rx="1" fill="#0078D4" stroke="white" strokeWidth="1" />
        <path d="M15 15L21 21M21 15L15 21" stroke="#EF4444" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
);

const DeleteColumnIcon = ({ size = 18 }: { size?: number }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect x="9" y="2" width="6" height="14" rx="1" fill="#0078D4" stroke="white" strokeWidth="1" />
        <path d="M15 15L21 21M21 15L15 21" stroke="#EF4444" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
);

const DeleteTableIcon = ({ size = 18 }: { size?: number }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect x="2" y="2" width="14" height="14" rx="1" stroke="#323130" strokeWidth="1.5" />
        <path d="M2 10H16M7 2V16" stroke="#323130" strokeWidth="1" />
        <path d="M15 15L21 21M21 15L15 21" stroke="#EF4444" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
);

const MergeCellsIcon = ({ size = 22 }: { size?: number }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
        {/* Two tall cells */}
        <rect x="5" y="2" width="6" height="12" rx="1" stroke="#323130" strokeWidth="2" />
        <rect x="13" y="2" width="6" height="12" rx="1" stroke="#323130" strokeWidth="2" />
        {/* Inward arrows below */}
        <path d="M4 18H9M9 18L7 16M9 18L7 20" stroke="#0078D4" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M20 18H15M15 18L17 16M15 18L17 20" stroke="#0078D4" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
);

const SplitCellsIcon = ({ size = 22 }: { size?: number }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
        {/* Two tall cells */}
        <rect x="5" y="2" width="6" height="12" rx="1" stroke="#323130" strokeWidth="2" />
        <rect x="13" y="2" width="6" height="12" rx="1" stroke="#323130" strokeWidth="2" />
        {/* Outward arrows below */}
        <path d="M9 18H4M4 18L6 16M4 18L6 20" stroke="#0078D4" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M15 18H20M20 18L18 16M20 18L18 20" stroke="#0078D4" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
);

const TAB_ICONS: Record<TabType, React.ElementType> = {
    Text: TypeIcon,
    Add: Plus,
    Sketch: MousePointer,
    Display: Eye,
    Layout: Hash
};

const THEME_COLORS = [
    ['#ffffff', '#000000', '#e1dfdd', '#4b5e7d', '#6facde', '#f69442', '#e95532', '#ffc519', '#8870ad', '#79b443'],
    ['#f2f2f2', '#7f7f7f', '#d0cece', '#d6dce4', '#d9e1f2', '#fbe5d5', '#ededed', '#fff2cc', '#deeaf6', '#e2efda'],
    ['#d8d8d8', '#595959', '#aeabab', '#acb9ca', '#b4c6e7', '#f7cbac', '#dbdbdb', '#fee599', '#bdd7ee', '#c5e0b3'],
    ['#bfbfbf', '#3f3f3f', '#757070', '#8496b0', '#8ea9db', '#f4b083', '#c9c9c9', '#ffd965', '#9bc2e6', '#a8d08d'],
    ['#a5a5a5', '#262626', '#3b3838', '#323e4f', '#2f5496', '#c45911', '#7b7b7b', '#bf8f00', '#1f4e78', '#538135'],
    ['#7b7b7b', '#0d0d0d', '#161616', '#222b35', '#1e3860', '#833c0b', '#525252', '#7f5f00', '#15395b', '#375623'],
];

const STANDARD_COLORS = [
    '#c00000', '#ff0000', '#ffc000', '#ffff00', '#92d050', '#00b050', '#00b0f0', '#0070c0', '#002060', '#7030a0'
];

const THICKNESS_OPTIONS = [0.25, 0.5, 0.75, 1.0, 1.25, 1.5, 1.75, 2.0];

const isDark = (color: string) => {
    const hex = color.replace('#', '');
    const r = parseInt(hex.substr(0, 2), 16);
    const g = parseInt(hex.substr(2, 2), 16);
    const b = parseInt(hex.substr(4, 2), 16);
    const brightness = (r * 299 + g * 587 + b * 114) / 1000;
    return brightness < 128;
};

const styles: Record<string, React.CSSProperties> = {
    ribbonSidebar: {
        height: '100%',
        backgroundColor: '#f3f2f1',
        borderRight: '1px solid #e1dfdd',
        display: 'flex',
        flexDirection: 'row',
        position: 'relative', // Relative anchor for popovers
    },
    tabsStrip: {
        width: '40px',
        height: '100%',
        backgroundColor: '#d4af37',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        paddingTop: '8px',
        paddingBottom: '8px',
        gap: '4px',
    },
    historyActions: {
        marginTop: 'auto',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: '4px',
        paddingBottom: '8px',
    },
    historyBtn: {
        width: '32px',
        height: '32px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'transparent',
        border: 'none',
        cursor: 'pointer',
        color: '#ffffff',
        borderRadius: '4px',
        opacity: 0.8,
    },

    tabBtn: {
        width: '32px',
        height: '32px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'transparent',
        border: 'none',
        cursor: 'pointer',
        fontSize: '12px',
        fontWeight: 700,
        color: '#ffffff',
        borderRadius: '4px',
    },
    activeTab: {
        backgroundColor: 'rgba(255,255,255,0.2)',
    },
    toolsMenu: {
        width: '180px',
        backgroundColor: '#ffffff',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
    },
    toolsHeader: {
        padding: '12px 16px',
        fontSize: '12px',
        fontWeight: 700,
        color: '#a19f9d',
        textTransform: 'uppercase',
        borderBottom: '1px solid #f3f3f3',
        letterSpacing: '0.05em',
    },
    verticalTools: {
        flex: 1,
        overflowY: 'auto',
        display: 'flex',
        flexDirection: 'column',
        padding: '8px',
        gap: '12px',
        scrollbarWidth: 'none',
    },
    toolGroup: {
        display: 'flex',
        flexDirection: 'column',
        gap: '2px',
    },
    groupLabel: {
        fontSize: '10px',
        fontWeight: 700,
        color: '#a19f9d',
        textTransform: 'uppercase',
        marginBottom: '6px',
        paddingLeft: '4px',
    },
    clipboardRow: {
        display: 'flex',
        gap: '8px',
        padding: '0 4px',
    },
    pasteBtn: {
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '4px',
        padding: '8px',
        background: '#ffffff',
        border: '1px solid #e1dfdd',
        borderRadius: '4px',
        cursor: 'pointer',
        fontSize: '11px',
        color: '#323130',
    },
    clipboardCol: {
        display: 'flex',
        flexDirection: 'column',
        gap: '4px',
    },
    fontControls: {
        display: 'flex',
        gap: '4px',
        padding: '0 4px',
        marginBottom: '4px',
    },
    select: {
        flex: 1,
        border: '1px solid #d1cfd0',
        borderRadius: '4px',
        padding: '2px 4px',
        fontSize: '11px',
    },
    selectSmall: {
        width: '45px',
        border: '1px solid #d1cfd0',
        borderRadius: '4px',
        padding: '2px',
        fontSize: '11px',
    },
    styleBtn: {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '8px 12px',
        background: '#ffffff',
        border: '1px solid #e1dfdd',
        borderRadius: '4px',
        cursor: 'pointer',
        textAlign: 'left',
    },
    h1Text: {
        fontSize: '16px',
        fontWeight: 700,
        color: '#323130',
        whiteSpace: 'nowrap',
    },
    h2Text: {
        fontSize: '14px',
        fontWeight: 600,
        color: '#323130',
        whiteSpace: 'nowrap',
    },
    h3Text: {
        fontSize: '13px',
        fontWeight: 600,
        color: '#323130',
        whiteSpace: 'nowrap',
    },
    h4Text: {
        fontSize: '12px',
        fontWeight: 600,
        color: '#323130',
        whiteSpace: 'nowrap',
    },
    h5Text: {
        fontSize: '11px',
        fontWeight: 600,
        color: '#323130',
        whiteSpace: 'nowrap',
    },
    tagBtn: {
        display: 'flex',
        alignItems: 'center',
        gap: '8px',
        padding: '6px 10px',
        background: 'transparent',
        border: '1px solid transparent',
        borderRadius: '4px',
        cursor: 'pointer',
        fontSize: '13px',
        color: '#323130',
        transition: 'background 0.1s',
    },
    dictateBtn: {
        display: 'flex',
        alignItems: 'center',
        gap: '8px',
        padding: '8px 12px',
        background: '#f8f8f8',
        border: '1px solid #e1dfdd',
        borderRadius: '4px',
        cursor: 'pointer',
        fontSize: '13px',
        fontWeight: 600,
        color: '#323130',
    },
    separator: {
        height: '1px',
        backgroundColor: '#f3f3f3',
        margin: '4px 0',
    },
    sidebarBtn: {
        display: 'flex',
        flexDirection: 'row',
        alignItems: 'center',
        gap: '12px',
        padding: '8px 12px',
        background: 'transparent',
        border: '1px solid transparent',
        borderRadius: '4px',
        cursor: 'pointer',
        color: '#323130',
        textAlign: 'left',
    },
    smallBtn: {
        display: 'flex',
        alignItems: 'center',
        gap: '8px',
        background: 'transparent',
        border: 'none',
        padding: '6px 12px',
        cursor: 'pointer',
        fontSize: '12px',
        color: '#323130',
        textAlign: 'left',
    },
    btnText: {
        fontSize: '13px',
    },
    gridStyles: {
        display: 'flex',
        flexWrap: 'wrap',
        gap: '4px',
        padding: '0 8px',
    },
    iconBtn: {
        width: '34px',
        height: '34px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'transparent',
        border: '1px solid transparent',
        borderRadius: '4px',
        cursor: 'pointer',
        color: '#323130',
    },
    infoTabBtn: {
        width: '40px',
        height: '40px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'transparent',
        border: 'none',
        cursor: 'pointer',
        color: '#ffffff',
        marginTop: 'auto',
        transition: 'background 0.2s',
        borderRadius: '4px',
    },
    bottomActions: {
        padding: '12px',
        borderTop: '1px solid #f3f3f3',
        display: 'flex',
        flexDirection: 'column',
        gap: '8px',
    },
    exitBtn: {
        display: 'flex',
        alignItems: 'center',
        gap: '8px',
        padding: '8px 12px',
        borderRadius: '4px',
        fontSize: '12px',
        cursor: 'pointer',
        border: '1px solid #e1dfdd',
        backgroundColor: '#f8f8f8',
        color: '#323130',
    },
    colorPickerPopover: {
        backgroundColor: '#ffffff',
        border: '1px solid #e1dfdd',
        boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
        borderRadius: '4px',
        padding: '12px',
        width: '240px',
    },
    colorPickerTitle: {
        fontSize: '13px',
        fontWeight: 600,
        color: '#323130',
        marginBottom: '8px',
        marginTop: '8px',
    },
    automaticBtn: {
        width: '100%',
        padding: '6px',
        backgroundColor: 'transparent',
        border: '1px solid #d1cfd0',
        borderRadius: '2px',
        fontSize: '12px',
        cursor: 'pointer',
        marginBottom: '4px',
        color: '#323130',
        textAlign: 'center',
    },
    moreColorsBtn: {
        display: 'flex',
        alignItems: 'center',
        gap: '8px',
        padding: '8px 4px',
        marginTop: '8px',
        borderTop: '1px solid #f3f3f3',
        fontSize: '12px',
        color: '#323130',
        cursor: 'pointer',
    },
    colorGrid: {
        display: 'grid',
        gridTemplateColumns: 'repeat(10, 1fr)',
        gap: '2px',
    },
    colorCell: {
        width: '20px',
        height: '20px',
        cursor: 'pointer',
        borderRadius: '2px',
    },
    thicknessPopover: {
        backgroundColor: '#ffffff',
        border: '1px solid #e1dfdd',
        boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
        borderRadius: '4px',
        padding: '8px',
        width: '140px',
    },
    thicknessItem: {
        display: 'flex',
        alignItems: 'center',
        padding: '8px',
        cursor: 'pointer',
        borderRadius: '4px',
        fontSize: '12px',
        color: '#323130',
    },
    tablePickerPopover: {
        backgroundColor: '#ffffff',
        border: '1px solid #e1dfdd',
        boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
        borderRadius: '4px',
        padding: '12px',
        width: 'auto',
    },
    tablePickerTitle: {
        fontSize: '13px',
        fontWeight: 600,
        color: '#323130',
        marginBottom: '4px',
        whiteSpace: 'nowrap',
    },
    tableGrid: {
        display: 'flex',
        flexDirection: 'column',
        gap: '2px',
        marginTop: '8px',
    },
    tableCell: {
        width: '18px',
        height: '18px',
        border: '1px solid #e1dfdd',
        margin: '1px',
        cursor: 'pointer',
        transition: 'all 0.1s',
    },
    headingsPopover: {
        backgroundColor: '#ffffff',
        border: '1px solid #e1dfdd',
        boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
        borderRadius: '4px',
        padding: '6px',
        width: '140px',
        display: 'flex',
        flexDirection: 'column',
    },
    headingItem: {
        display: 'flex',
        alignItems: 'center',
        padding: '8px 12px',
        cursor: 'pointer',
        borderRadius: '4px',
        border: 'none',
        background: 'transparent',
        textAlign: 'left',
        transition: 'background 0.1s',
    },
    stylesRow: {
        display: 'flex',
        flexDirection: 'row',
        alignItems: 'center',
        gap: '4px',
        padding: '0 4px',
    },
    checkboxWrapper: {
        display: 'flex',
        alignItems: 'center',
        position: 'relative',
    },
    checkbox: {
        opacity: 0,
        position: 'absolute',
        width: '20px',
        height: '20px',
        cursor: 'pointer',
        zIndex: 2,
    },
    checkboxLabel: {
        width: '20px',
        height: '20px',
        border: '2px solid #d4af37',
        borderRadius: '4px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        cursor: 'pointer',
        backgroundColor: '#ffffff',
    },
    shapesPopover: {
        backgroundColor: '#ffffff',
        border: '1px solid #e1dfdd',
        boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
        borderRadius: '4px',
        padding: '12px',
        width: '200px',
    },
    shapesGrid: {
        display: 'grid',
        gridTemplateColumns: 'repeat(4, 1fr)',
        gap: '8px',
    },
    shapeIconBtn: {
        width: '40px',
        height: '40px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'transparent',
        border: '1px solid transparent',
        borderRadius: '4px',
        cursor: 'pointer',
        color: '#323130',
        transition: 'background 0.1s',
        padding: 0,
    },
};

const NotesRibbon: React.FC<NotesRibbonProps> = ({ onGoHome, onGoMap, onShowShortcuts }) => {
    const {
        isDictating, setIsDictating,
        sketchTool, setSketchTool,
        setIsSketchActive,
        inkColor, setInkColor,
        highlighterColor, setHighlighterColor,
        isHighlighterActive, setIsHighlighterActive,
        strokeWidth, setStrokeWidth,
        activeStyles, setActiveStyles,
        isHeadingSticky, setIsHeadingSticky,
        stickyHeadingLevel, setStickyHeadingLevel,
        typographyFont, setTypographyFont,
        typographySize, setTypographySize,
        setAudioStatus, setActiveAudioId, isAudioStatusBarOpen, setIsAudioStatusBarOpen,
        isInsideTable,
        activeFloatingBoxId, activePageId, addTextBox, addTextBoxes,
        pages,
        selectionMode, setSelectionMode,
        cursorMode, setCursorMode,
        pendingShape, setPendingShape,
        isDarkMode, setIsDarkMode,
        zoomLevel, setZoomLevel,
        undo, redo, navigateBack, navigateForward,
        undoStack, redoStack, navigationHistory, navigationHistoryIndex,
        activeTab, setActiveTab
    } = useNotesStore();


    const [popover, setPopover] = useState<{ type: 'highlight' | 'font' | 'thickness' | 'table' | 'headings' | 'delete' | 'shapes' | 'fontName' | 'fontSize' | null, top: number, left: number }>({ type: null, top: 0, left: 0 });
    const [hoverSize, setHoverSize] = useState({ rows: 0, cols: 0 });
    const [isExpanded, setIsExpanded] = useState(true);
    
    const themedStyles = useMemo(() => ({
        ribbonSidebar: {
            ...styles.ribbonSidebar,
            backgroundColor: isDarkMode ? '#252423' : '#f3f2f1',
            borderRight: `1px solid ${isDarkMode ? '#333333' : '#e1dfdd'}`,
        },
        toolsMenu: {
            ...styles.toolsMenu,
            backgroundColor: isDarkMode ? '#1e1e1e' : '#ffffff',
            borderRight: `1px solid ${isDarkMode ? '#333333' : '#e1dfdd'}`,
        },
        toolsHeader: {
            ...styles.toolsHeader,
            borderBottom: `1px solid ${isDarkMode ? '#333333' : '#f3f3f3'}`,
            color: isDarkMode ? '#a19f9d' : '#a19f9d',
        },
        separator: {
            ...styles.separator,
            backgroundColor: isDarkMode ? '#333333' : '#f3f3f3',
        },
        sidebarBtn: {
            ...styles.sidebarBtn,
            color: isDarkMode ? '#f3f2f1' : '#323130',
        },
        smallBtn: {
            ...styles.smallBtn,
            color: isDarkMode ? '#f3f2f1' : '#323130',
        },
        groupLabel: {
            ...styles.groupLabel,
            color: isDarkMode ? '#a19f9d' : '#a19f9d',
        },
        btnText: {
            ...styles.btnText,
            color: isDarkMode ? '#f3f2f1' : '#323130',
        },
        iconBtn: {
            ...styles.iconBtn,
            color: isDarkMode ? '#f3f2f1' : '#323130',
        },
        pasteBtn: {
            ...styles.pasteBtn,
            backgroundColor: isDarkMode ? '#2d2c2b' : '#ffffff',
            borderColor: isDarkMode ? '#333333' : '#e1dfdd',
            color: isDarkMode ? '#f3f2f1' : '#323130',
        },
        select: {
            ...styles.select,
            backgroundColor: isDarkMode ? '#2d2c2b' : '#ffffff',
            borderColor: isDarkMode ? '#333333' : '#d1cfd0',
            color: isDarkMode ? '#f3f2f1' : '#323130',
        },
        tagBtn: {
            ...styles.tagBtn,
            color: isDarkMode ? '#f3f2f1' : '#323130',
        }
    }), [isDarkMode]);

    useEffect(() => {
        if (isInsideTable && activeTab !== 'Layout') {
            setActiveTab('Layout');
            setIsExpanded(true);
        } else if (!isInsideTable && activeTab === 'Layout') {
            setActiveTab('Text');
        }
    }, [isInsideTable]);

    useEffect(() => {
        const handleGlobalKeyDown = (e: KeyboardEvent) => {
            // Shortcut toggle for Sticky Heading
            if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'h') {
                e.preventDefault();
                const checked = !isHeadingSticky;
                setIsHeadingSticky(checked);
                
                // Instant feedback in ribbon
                setActiveStyles({
                    ...activeStyles,
                    blockType: checked ? stickyHeadingLevel : 'P'
                });

                window.dispatchEvent(new CustomEvent('notes-editor-command', {
                    detail: {
                        command: 'syncStickyState',
                        isSticky: checked,
                        level: stickyHeadingLevel,
                        font: typographyFont,
                        size: typographySize
                    }
                }));
            }
        };

        window.addEventListener('keydown', handleGlobalKeyDown);
        return () => window.removeEventListener('keydown', handleGlobalKeyDown);
    }, [isHeadingSticky, setIsHeadingSticky, stickyHeadingLevel, typographyFont, typographySize, activeStyles, setActiveStyles]);

    const togglePopover = (type: 'highlight' | 'font' | 'thickness' | 'table' | 'headings' | 'delete' | 'shapes' | 'fontName' | 'fontSize', event: React.MouseEvent) => {
        if (popover.type === type) {
            setPopover({ type: null, top: 0, left: 0 });
        } else {
            const buttonRect = event.currentTarget.getBoundingClientRect();
            const sidebarElement = event.currentTarget.closest('[data-ribbon-sidebar]');
            const sidebarRect = sidebarElement?.getBoundingClientRect() || { top: 0, left: 0, right: 0 };

            // Calculate top relative to the sidebar
            let topPosition = buttonRect.top - sidebarRect.top;

            // Calculate left relative to the sidebar (right side of the button)
            let leftPosition = buttonRect.right - sidebarRect.left + 8; // 8px gap

            // Safety check: ensure popover doesn't go off the bottom of the screen
            const approxHeights = { highlight: 350, font: 350, table: 250, thickness: 300, headings: 250, delete: 150, shapes: 200, fontName: 400, fontSize: 350 };
            const popoverHeight = approxHeights[type as keyof typeof approxHeights] || 350;

            const viewportTop = buttonRect.top;
            if (viewportTop + popoverHeight > window.innerHeight - 20) {
                topPosition = Math.max(10, (window.innerHeight - popoverHeight - 20) - sidebarRect.top);
            }

            setPopover({ type, top: topPosition, left: leftPosition });
        }
    };

    const handleTabClick = (tab: TabType) => {
        if (activeTab === tab) {
            setIsExpanded(!isExpanded);
        } else {
            setActiveTab(tab);
            setIsExpanded(true);
        }
    };

    const exec = (command: string, value?: string) => {
        window.dispatchEvent(new CustomEvent('notes-editor-command', { detail: { command, value } }));
    };

    const insertTable = (rows: number, cols: number) => {
        const createTableContent = () => {
            let tableHtml = '<table style="width: 100%; border-collapse: collapse; border: 1px solid #e1dfdd; margin: 8px 0;">';
            for (let r = 0; r < rows; r++) {
                tableHtml += '<tr>';
                for (let c = 0; c < cols; c++) {
                    tableHtml += '<td style="border: 1px solid #e1dfdd; padding: 8px; min-height: 1.5em;">&nbsp;</td>';
                }
                tableHtml += '</tr>';
            }
            tableHtml += '</table><p>&nbsp;</p>';
            return tableHtml;
        };

        const activeBox = activePageId && activeFloatingBoxId ? pages[activePageId]?.textBoxes?.find(b => b.id === activeFloatingBoxId) : null;

        if (!activeBox && activePageId) {
            // Create a new box at top-left automatically with initial content
            addTextBox(activePageId, 50, 50, createTableContent());
        } else {
            exec('insertHTML', createTableContent());
        }
        setPopover({ type: null, top: 0, left: 0 });
    };

    const renderColorPicker = (onSelect: (color: string) => void, onAutomatic: () => void) => (
        <div style={styles.colorPickerPopover}>
            <button style={styles.automaticBtn} onClick={onAutomatic}>
                Automatic
            </button>
            <div style={styles.colorPickerTitle}>Theme Colors</div>
            <div style={styles.colorGrid}>
                {THEME_COLORS.map((row, i) => (
                    row.map((color, j) => (
                        <div
                            key={`theme-${i}-${j}`}
                            style={{
                                ...styles.colorCell,
                                backgroundColor: color,
                            }}
                            onClick={() => onSelect(color)}
                        />
                    ))
                ))}
            </div>
            <div style={styles.colorPickerTitle}>Standard Colors</div>
            <div style={styles.colorGrid}>
                {STANDARD_COLORS.map((color, i) => (
                    <div
                        key={`std-${i}`}
                        style={{
                            ...styles.colorCell,
                            backgroundColor: color,
                        }}
                        onClick={() => onSelect(color)}
                    />
                ))}
            </div>
            <div style={styles.moreColorsBtn}>
                <Palette size={14} />
                <span>More Colors...</span>
            </div>
        </div>
    );

    const renderTabTools = () => {
        switch (activeTab) {
            case 'Text':
                return (
                    <div style={styles.verticalTools}>
                        <div style={styles.toolGroup}>
                            <div style={themedStyles.separator} />

                            <div style={styles.clipboardRow}>
                                <button style={themedStyles.pasteBtn} onClick={() => exec('paste')} title="Paste (Ctrl+V / ⌘V)">
                                    <Clipboard size={24} />
                                    <span>Paste</span>
                                </button>
                                <div style={styles.clipboardCol}>
                                    <button style={themedStyles.smallBtn} onClick={() => exec('cut')} title="Cut (Ctrl+X / ⌘X)">
                                        <Scissors size={14} /> Cut
                                    </button>
                                    <button style={themedStyles.smallBtn} onClick={() => exec('copy')} title="Copy (Ctrl+C / ⌘C)">
                                        <Copy size={14} /> Copy
                                    </button>
                                </div>
                            </div>
                        </div>

                        <div style={styles.toolGroup}>
                            <div style={themedStyles.separator} />

                            <div style={styles.fontControls}>
                                <button
                                    style={{ ...themedStyles.select, textAlign: 'left', display: 'flex', alignItems: 'center', justifyContent: 'space-between', height: '24px' }}
                                    onClick={(e) => togglePopover('fontName', e)}
                                >
                                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{typographyFont}</span>
                                    <ChevronDown size={12} />
                                </button>
                                <button
                                    style={{ ...themedStyles.select, width: '45px', padding: '2px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', height: '24px' }}
                                    onClick={(e) => togglePopover('fontSize', e)}
                                >
                                    <span>{typographySize}</span>
                                    <ChevronDown size={12} />
                                </button>
                            </div>
                             <div style={styles.gridStyles}>
                                <button style={themedStyles.iconBtn} onClick={() => exec('bold')} title="Bold (Ctrl+B / ⌘B)"><Bold size={16} /></button>
                                <button style={themedStyles.iconBtn} onClick={() => exec('italic')} title="Italic (Ctrl+I / ⌘I)"><Italic size={16} /></button>
                                <button style={themedStyles.iconBtn} onClick={() => exec('underline')} title="Underline (Ctrl+U / ⌘U)"><Underline size={16} /></button>
                                <button style={themedStyles.iconBtn} onClick={() => exec('strikeThrough')}><Strikethrough size={16} /></button>
                                <button
                                    style={{
                                        ...themedStyles.iconBtn,
                                        backgroundColor: isHighlighterActive ? 'rgba(212, 175, 55, 0.3)' : 'transparent',
                                        boxShadow: isHighlighterActive ? 'inset 0 2px 4px rgba(0,0,0,0.1)' : 'none',
                                        border: isHighlighterActive ? '1px solid #d4af37' : '1px solid transparent'
                                    }}
                                    onClick={() => {
                                        const newState = !isHighlighterActive;
                                        setIsHighlighterActive(newState);
                                        window.dispatchEvent(new CustomEvent('notes-editor-command', {
                                            detail: { command: 'toggleHighlighter', active: newState }
                                        }));
                                    }}
                                    title="Highlighter (Toggle)"
                                >
                                    <HighlighterIcon size={16} />
                                </button>
                                <button style={themedStyles.iconBtn} onClick={() => exec('subscript')}><Baseline size={16} transform="translate(0, 4) scale(0.7)" /></button>
                                <button style={themedStyles.iconBtn} onClick={() => exec('superscript')}><Baseline size={16} transform="translate(0, -4) scale(0.7)" /></button>
                            </div>
                        </div>



                        <div style={styles.toolGroup}>
                            <div style={themedStyles.separator} />

                            <div style={styles.gridStyles}>
                                <div style={{ position: 'relative' }}>
                                    <button
                                        style={{ ...themedStyles.iconBtn, position: 'relative' }}
                                        onClick={(e) => togglePopover('highlight', e)}
                                        title="Highlight Color"
                                    >
                                        <Highlighter size={16} />
                                        <div style={{
                                            position: 'absolute',
                                            bottom: 4,
                                            left: 6,
                                            right: 6,
                                            height: 3,
                                            backgroundColor: highlighterColor
                                        }} />
                                    </button>
                                </div>
                                <div style={{ position: 'relative' }}>
                                    <button
                                        style={themedStyles.iconBtn}
                                        onClick={(e) => togglePopover('font', e)}
                                        title="Font Color"
                                    >
                                        <Palette size={16} />
                                    </button>
                                </div>
                            </div>
                        </div>



                        <div style={styles.toolGroup}>
                            <div style={themedStyles.separator} />

                            <div style={styles.gridStyles}>
                                <button style={themedStyles.iconBtn} onClick={() => exec('insertUnorderedList')}><List size={16} /></button>
                                <button style={themedStyles.iconBtn} onClick={() => exec('insertOrderedList')}><ListOrdered size={16} /></button>
                                <button style={themedStyles.iconBtn} onClick={() => exec('outdent')}><Outdent size={16} /></button>
                                <button style={themedStyles.iconBtn} onClick={() => exec('indent')}><Indent size={16} /></button>
                            </div>
                            <div style={styles.gridStyles}>
                                <button style={themedStyles.iconBtn} onClick={() => exec('justifyLeft')}><AlignLeft size={16} /></button>
                                <button style={themedStyles.iconBtn} onClick={() => exec('justifyCenter')}><AlignCenter size={16} /></button>
                                <button style={themedStyles.iconBtn} onClick={() => exec('justifyRight')}><AlignRight size={16} /></button>
                                <button style={themedStyles.iconBtn} onClick={() => exec('justifyFull')}><AlignJustify size={16} /></button>
                            </div>
                        </div>



                        <div style={styles.toolGroup}>
                            <div style={themedStyles.separator} />

                            <div style={styles.stylesRow}>
                                <button
                                    style={{
                                        ...styles.styleBtn,
                                        backgroundColor: (activeStyles.blockType && activeStyles.blockType.startsWith('H')) ? (isDarkMode ? '#2d2c2b' : '#ffffff') : 'transparent',
                                        borderColor: (activeStyles.blockType && activeStyles.blockType.startsWith('H')) ? '#d4af37' : (isDarkMode ? '#333333' : '#e1dfdd'),
                                        flex: 1
                                    }}
                                    onClick={(e) => togglePopover('headings', e)}
                                    title="Headings (Alt+1-5)"
                                >
                                    <span style={{ 
                                        ...styles.h1Text, 
                                        color: isDarkMode ? '#f3f2f1' : '#323130' 
                                    }}>{(activeStyles.blockType && activeStyles.blockType.startsWith('H')) 
                                        ? `Heading ${activeStyles.blockType.substring(1)}` 
                                        : `Heading ${stickyHeadingLevel.substring(1)}`}</span>
                                    <ChevronDown size={14} color={isDarkMode ? '#a19f9d' : '#323130'} />
                                </button>
                                <div style={styles.checkboxWrapper} title="Sticky Heading (Cmd+H)">
                                    <input
                                        type="checkbox"
                                        id="sticky-heading-checkbox"
                                        checked={isHeadingSticky}
                                        onChange={(e) => {
                                            const checked = e.target.checked;
                                            setIsHeadingSticky(checked);
                                            window.dispatchEvent(new CustomEvent('notes-editor-command', {
                                                detail: {
                                                    command: 'syncStickyState',
                                                    isSticky: checked,
                                                    level: stickyHeadingLevel,
                                                    font: typographyFont,
                                                    size: typographySize
                                                }
                                            }));
                                        }}
                                        style={styles.checkbox}
                                    />
                                    <label htmlFor="sticky-heading-checkbox" style={{
                                        ...styles.checkboxLabel,
                                        backgroundColor: isDarkMode ? '#2d2c2b' : '#ffffff'
                                    }}>
                                        <span style={{ fontSize: '14px', fontWeight: 600, color: '#d4af37' }}>{isHeadingSticky ? '✓' : ''}</span>
                                    </label>
                                </div>
                            </div>
                        </div>



                        <div style={styles.toolGroup}>
                            <div style={themedStyles.separator} />

                            <button
                                style={themedStyles.tagBtn || themedStyles.sidebarBtn}
                                onClick={() => {
                                    window.dispatchEvent(new CustomEvent('notes-editor-command', { detail: { command: 'toggleToDo' } }));
                                }}
                            >
                                <CheckSquare size={16} color="#d4af37" />
                                <span style={themedStyles.btnText}>To Do</span>
                            </button>
                            <button
                                style={themedStyles.tagBtn || themedStyles.sidebarBtn}
                                onClick={() => {
                                    window.dispatchEvent(new CustomEvent('notes-editor-command', { detail: { command: 'applyHighlighter', color: highlighterColor } }));
                                }}
                            >
                                <HighlighterIcon size={16} color="#d4af37" />
                                <span style={themedStyles.btnText}>Highlight</span>
                            </button>
                            <button
                                style={themedStyles.tagBtn || themedStyles.sidebarBtn}
                                onClick={() => exec('insertHTML', '<span class="note-tag note-important" contenteditable="false">★</span>&nbsp;')}
                            >
                                <Star size={16} color="#eab308" />
                                <span style={themedStyles.btnText}>Important</span>
                            </button>
                        </div>



                        <div style={styles.toolGroup}>
                            <div style={themedStyles.separator} />

                            <button
                                style={{
                                    ...themedStyles.sidebarBtn,
                                    backgroundColor: isDictating ? (isDarkMode ? '#442b2b' : '#fee2e2') : 'transparent',
                                    borderColor: isDictating ? '#ef4444' : (isDarkMode ? '#333333' : '#e1dfdd'),
                                    boxShadow: isDictating ? '0 0 0 1px #ef4444' : 'none'
                                }}
                                onClick={() => setIsDictating(!isDictating)}
                                title={isDictating ? "Stop Dictation" : "Start Dictation"}
                            >
                                <Mic2 size={18} color={isDictating ? "#ef4444" : (isDarkMode ? "#4dabf7" : "#2563eb")} />
                                <span style={{ ...themedStyles.btnText, color: isDictating ? "#ef4444" : themedStyles.btnText.color }}>
                                    {isDictating ? 'Stop' : 'Dictate'}
                                </span>
                            </button>
                        </div>
                    </div>
                );
            case 'Add':
                return (
                    <div style={styles.verticalTools}>
                        <div style={styles.toolGroup}>
                            <div style={themedStyles.separator} />

                            <button
                                style={themedStyles.sidebarBtn}
                                onClick={() => {
                                    const selection = window.getSelection();
                                    const text = selection?.toString().trim() || '';
                                    window.dispatchEvent(new CustomEvent('open-add-card', {
                                        detail: { text }
                                    }));
                                }}
                                title="Generate Flashcards from Selection (Win: Ctrl+F | Mac: ⌘F)"
                            >
                                <Plus size={20} color="#d4af37" />
                                <span style={{ ...themedStyles.btnText, color: '#d4af37', fontWeight: 'bold' }}>✨ AI Cards</span>
                            </button>
                        </div>

                        <div style={styles.toolGroup}>
                            <div style={themedStyles.separator} />

                            <div style={{ position: 'relative' }}>
                                <button
                                    style={themedStyles.sidebarBtn}
                                    onClick={(e) => togglePopover('table', e)}
                                    title="Table (Win: Alt+N,T | Mac: ⌥⌘T)"
                                >
                                    <Table size={20} />
                                    <span style={themedStyles.btnText}>Table</span>
                                    <ChevronDown size={14} style={{ marginLeft: 'auto' }} />
                                </button>
                            </div>
                        </div>

                        <div style={styles.toolGroup}>
                            <div style={themedStyles.separator} />

                            <button 
                                style={themedStyles.sidebarBtn} 
                                title="File Upload (Win: Alt+N,F | Mac: ⌥⌘F)"
                                onClick={() => {
                                    const input = document.createElement('input');
                                    input.type = 'file';
                                    input.multiple = true;
                                    input.accept = '.pdf,.docx,.epub,.jpg,.jpeg,.png,.gif';
                                    input.onchange = async (e) => {
                                        const files = (e.target as HTMLInputElement).files;
                                        if (!files || !activePageId) return;
                                        
                                        for (const file of Array.from(files)) {
                                            const processed = await processFileForNotes(file);
                                            if (processed.type === 'printout' && processed.pages.length > 0) {
                                                const combinedContent = processed.pages.map((pageData, index) => 
                                                    `<img src="${pageData}" style="display: block; margin-bottom: 20px; max-width: 80vw; max-height: 80vh; object-fit: contain;" alt="${file.name} - Page ${index + 1}" />`
                                                ).join('');
                                                addTextBox(activePageId, 50, 100, combinedContent);
                                            } else if (processed.type === 'attachment') {
                                                // Handle as regular attachment (e.g. image link or file box)
                                                if (file.type.startsWith('image/')) {
                                                    const reader = new FileReader();
                                                    reader.onload = (re) => {
                                                        const content = `<img src="${re.target?.result}" style="display: block; max-width: 80vw; max-height: 80vh; object-fit: contain;" />`;
                                                        addTextBox(activePageId, 50, 100, content);
                                                    };
                                                    reader.readAsDataURL(file);
                                                } else {
                                                    const content = `<div style="padding: 10px; border: 1px solid ${isDarkMode ? '#333333' : '#e1dfdd'}; border-radius: 4px; display: flex; align-items: center; gap: 8px; background: ${isDarkMode ? '#2d2c2b' : '#faf9f8'}; color: ${isDarkMode ? '#f3f2f1' : '#323130'};">
                                                        <Paperclip size={16} />
                                                        <span>${file.name}</span>
                                                    </div>`;
                                                    addTextBox(activePageId, 50, 100, content);
                                                }
                                            }
                                        }
                                    };
                                    
                                    // Try modern API if available
                                    if ('showOpenFilePicker' in window) {
                                        try {
                                            (window as any).showOpenFilePicker({
                                                multiple: true,
                                                startIn: 'downloads',
                                                types: [
                                                    {
                                                        description: 'Documents',
                                                        accept: {
                                                            'application/pdf': ['.pdf'],
                                                            'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'],
                                                            'application/epub+zip': ['.epub'],
                                                            'image/*': ['.jpg', '.jpeg', '.png', '.gif']
                                                        }
                                                    }
                                                ]
                                            }).then(async (handles: any[]) => {
                                                if (!activePageId) return;
                                                for (const handle of handles) {
                                                    const file = await handle.getFile();
                                                    const processed = await processFileForNotes(file);
                                                    if (processed.type === 'printout' && processed.pages.length > 0) {
                                                        const combinedContent = processed.pages.map((pageData, index) => 
                                                            `<img src="${pageData}" style="display: block; margin-bottom: 20px; max-width: 80vw; max-height: 80vh; object-fit: contain;" alt="${file.name} - Page ${index + 1}" />`
                                                        ).join('');
                                                        addTextBox(activePageId, 50, 100, combinedContent);
                                                    } else {
                                                        // Fallback or non-printout
                                                        if (file.type.startsWith('image/')) {
                                                            const reader = new FileReader();
                                                            reader.onload = (re) => {
                                                                const content = `<img src="${re.target?.result}" style="display: block; max-width: 80vw; max-height: 80vh; object-fit: contain;" />`;
                                                                addTextBox(activePageId, 50, 100, content);
                                                            };
                                                            reader.readAsDataURL(file);
                                                        } else {
                                                            const content = `<div style="padding: 10px; border: 1px solid ${isDarkMode ? '#333333' : '#e1dfdd'}; border-radius: 4px; display: flex; align-items: center; gap: 8px; background: ${isDarkMode ? '#2d2c2b' : '#faf9f8'}; color: ${isDarkMode ? '#f3f2f1' : '#323130'};">
                                                                <Paperclip size={16} />
                                                                <span>${file.name}</span>
                                                            </div>`;
                                                            addTextBox(activePageId, 50, 100, content);
                                                        }
                                                    }
                                                }
                                            });
                                            return;
                                        } catch (err) {
                                            console.warn('showOpenFilePicker failed, falling back to input', err);
                                        }
                                    }
                                    input.click();
                                }}
                            >
                                <Paperclip size={20} />
                                <span style={themedStyles.btnText}>File</span>
                            </button>
                            <button style={themedStyles.sidebarBtn} title="Picture (Win: Alt+G | Mac: ⌥⌘G)" onClick={() => {
                                const input = document.createElement('input');
                                input.type = 'file';
                                input.accept = 'image/*';
                                input.onchange = (e) => {
                                    const file = (e.target as HTMLInputElement).files?.[0];
                                    if (file && activePageId) {
                                        const reader = new FileReader();
                                        reader.onload = (re) => {
                                            const content = `<img src="${re.target?.result}" style="max-width: 100%;" />`;
                                            addTextBox(activePageId, 50, 100, content);
                                        };
                                        reader.readAsDataURL(file);
                                    }
                                };
                                input.click();
                            }}>
                                <ImageIcon size={20} />
                                <span style={themedStyles.btnText}>Picture</span>
                            </button>
                        </div>

                        <div style={styles.toolGroup}>
                            <div style={themedStyles.separator} />

                            <button style={themedStyles.sidebarBtn} title="Equation (Win: Alt+= | Mac: ⌥⌘=)">
                                <Pi size={20} />
                                <span style={themedStyles.btnText}>Equation</span>
                            </button>
                        </div>

                        <div style={styles.toolGroup}>
                            <div style={themedStyles.separator} />

                            <button 
                                style={themedStyles.sidebarBtn} 
                                title="Shapes (Win: Alt+N,S | Mac: ⌥⌘S)"
                                onClick={(e) => togglePopover('shapes', e)}
                            >
                                <Shapes size={20} />
                                <span style={themedStyles.btnText}>Shapes</span>
                            </button>
                        </div>

                        <div style={styles.toolGroup}>
                            <div style={themedStyles.separator} />

                            <button 
                                style={themedStyles.sidebarBtn} 
                                title="Record Audio (Win: Alt+N,A | Mac: ⌥⌘A)"
                                onClick={() => setIsAudioStatusBarOpen(!isAudioStatusBarOpen)}
                            >
                                <Mic2 size={20} color="#ef4444" />
                                <span style={themedStyles.btnText}>Audio Recording</span>
                            </button>
                        </div>
                    </div>
                );
            case 'Sketch':
                const tools: ('ink' | 'dye' | 'highlighter' | 'rubber')[] = ['ink', 'dye', 'highlighter', 'rubber'];
                return (
                    <div style={styles.verticalTools}>
                        <div style={styles.toolGroup}>
                            <div style={themedStyles.separator} />

                            
                            <button
                                style={{
                                    ...themedStyles.sidebarBtn,
                                    backgroundColor: cursorMode === 'text' ? (isDarkMode ? 'rgba(255,255,255,0.1)' : '#e1dfdd') : 'transparent',
                                    border: cursorMode === 'text' ? (isDarkMode ? '1px solid #484644' : '1px solid #d1cfd0') : '1px solid transparent'
                                }}
                                onClick={() => {
                                    setCursorMode('text');
                                    setIsSketchActive(false);
                                    setSketchTool(null);
                                    setSelectionMode('square');
                                }}
                                title="Text Mode"
                            >
                                <TypeIcon size={20} color={isDarkMode ? '#f3f2f1' : '#323130'} />
                                <span style={themedStyles.btnText}>Text</span>
                            </button>

                            <button
                                style={{
                                    ...themedStyles.sidebarBtn,
                                    backgroundColor: cursorMode === 'lasso' ? (isDarkMode ? 'rgba(255,255,255,0.1)' : '#e1dfdd') : 'transparent',
                                    border: cursorMode === 'lasso' ? (isDarkMode ? '1px solid #484644' : '1px solid #d1cfd0') : '1px solid transparent'
                                }}
                                onClick={() => {
                                    setCursorMode('lasso');
                                    setSelectionMode('lasso');
                                    setIsSketchActive(false);
                                    setSketchTool(null);
                                }}
                                title="Draw Select (Lasso)"
                            >
                                <MousePointer2 size={20} color={isDarkMode ? '#4dabf7' : '#0078D4'} />
                                <span style={themedStyles.btnText}>Draw Select</span>
                            </button>

                            <button
                                style={{
                                    ...themedStyles.sidebarBtn,
                                    backgroundColor: cursorMode === 'ink' ? (isDarkMode ? 'rgba(255,255,255,0.1)' : '#e1dfdd') : 'transparent',
                                    border: cursorMode === 'ink' ? (isDarkMode ? '1px solid #484644' : '1px solid #d1cfd0') : '1px solid transparent'
                                }}
                                onClick={() => {
                                    setCursorMode('ink');
                                    setSketchTool('ink');
                                    setSelectionMode('square');
                                    setIsSketchActive(true);
                                }}
                            >
                                <PenTool size={20} color={isDarkMode ? (inkColor === '#000000' ? '#ffffff' : inkColor) : inkColor} />
                                <span style={themedStyles.btnText}>Ink</span>
                            </button>

                            <button
                                style={{
                                    ...themedStyles.sidebarBtn,
                                    backgroundColor: cursorMode === 'highlighter' ? (isDarkMode ? 'rgba(255,255,255,0.1)' : '#e1dfdd') : 'transparent',
                                    border: cursorMode === 'highlighter' ? (isDarkMode ? '1px solid #484644' : '1px solid #d1cfd0') : '1px solid transparent'
                                }}
                                onClick={() => {
                                    setCursorMode('highlighter');
                                    setSketchTool('highlighter');
                                    setSelectionMode('square');
                                    setIsSketchActive(true);
                                }}
                            >
                                <HighlighterIcon size={20} color={highlighterColor} />
                                <span style={themedStyles.btnText}>Highlighter</span>
                            </button>

                            <button
                                style={{
                                    ...themedStyles.sidebarBtn,
                                    backgroundColor: cursorMode === 'rubber' ? (isDarkMode ? 'rgba(255,255,255,0.1)' : '#e1dfdd') : 'transparent',
                                    border: cursorMode === 'rubber' ? (isDarkMode ? '1px solid #484644' : '1px solid #d1cfd0') : '1px solid transparent'
                                }}
                                onClick={() => {
                                    setCursorMode('rubber');
                                    setSketchTool('rubber');
                                    setSelectionMode('square');
                                    setIsSketchActive(true);
                                }}
                            >
                                <Eraser size={20} color={isDarkMode ? '#f3f2f1' : '#323130'} />
                                <span style={themedStyles.btnText}>Rubber</span>
                            </button>

                            {/* Dye (Color Picker Trigger) - Moved below Rubber */}
                            <div style={{ position: 'relative' }}>
                                <button
                                    style={themedStyles.sidebarBtn}
                                    onClick={(e) => {
                                        togglePopover('font', e);
                                    }}
                                >
                                    <div style={{
                                        width: 20,
                                        height: 20,
                                        borderRadius: '50%',
                                        backgroundColor: sketchTool === 'highlighter' ? highlighterColor : inkColor,
                                        border: `1px solid ${isDarkMode ? '#484644' : '#d1cfd0'}`,
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center'
                                    }}>
                                        <Palette size={14} color={isDarkMode ? '#fff' : (isDark(sketchTool === 'highlighter' ? highlighterColor : inkColor) ? '#fff' : '#000')} />
                                    </div>
                                    <span style={themedStyles.btnText}>Dye</span>
                                </button>
                            </div>
                        </div>



                        <div style={styles.toolGroup}>
                            <div style={themedStyles.separator} />

                            <div style={{ position: 'relative' }}>
                                <button
                                    style={themedStyles.sidebarBtn}
                                    onClick={(e) => togglePopover('thickness', e)}
                                >
                                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                                        <div style={{
                                            width: 24,
                                            height: strokeWidth * 6,
                                            backgroundColor: isDarkMode ? '#f3f2f1' : '#323130',
                                            borderRadius: 2,
                                            marginBottom: 2
                                        }} />
                                        <span style={{ fontSize: '10px', color: isDarkMode ? '#a19f9d' : '#323130' }}>{strokeWidth}mm</span>
                                    </div>
                                    <span style={themedStyles.btnText}>Line thickness</span>
                                </button>
                            </div>
                        </div>
                    </div>
                );
            case 'Display':
                return (
                    <div style={styles.verticalTools}>
                        <div style={styles.toolGroup}>
                            <div style={themedStyles.separator} />

                            <button 
                                style={{
                                    ...themedStyles.sidebarBtn,
                                    backgroundColor: isDarkMode ? 'rgba(255,255,255,0.1)' : 'transparent',
                                    border: isDarkMode ? '1px solid #484644' : '1px solid transparent'
                                }}
                                onClick={() => setIsDarkMode(!isDarkMode)}
                            >
                                <Moon size={20} color={isDarkMode ? '#ffeb3b' : '#323130'} />
                                <span style={themedStyles.btnText}>Dark Mode</span>
                            </button>
                        </div>

                        <div style={styles.toolGroup}>
                            <div style={themedStyles.separator} />

                            <button 
                                style={themedStyles.smallBtn}
                                onClick={() => setZoomLevel(Math.min(3, zoomLevel + 0.1))}
                            >
                                <ZoomIn size={14} /> Zoom In
                            </button>
                            <button 
                                style={themedStyles.smallBtn}
                                onClick={() => setZoomLevel(Math.max(0.1, zoomLevel - 0.1))}
                            >
                                <ZoomOut size={14} /> Zoom Out
                            </button>
                        </div>
                    </div>
                );
            case 'Layout':
                return (
                    <div style={styles.verticalTools}>

                        <div style={styles.toolGroup}>
                            <div style={themedStyles.separator} />

                            <div style={styles.gridStyles}>
                                <button style={themedStyles.iconBtn} onClick={() => exec('tableDeleteRow')} title="Delete Row">
                                    <DeleteRowIcon size={22} />
                                </button>
                                <button style={themedStyles.iconBtn} onClick={() => exec('tableDeleteColumn')} title="Delete Column">
                                    <DeleteColumnIcon size={22} />
                                </button>
                                <button style={themedStyles.iconBtn} onClick={() => exec('tableDeleteTable')} title="Delete Table">
                                    <DeleteTableIcon size={22} />
                                </button>
                            </div>
                        </div>



                        <div style={styles.toolGroup}>
                            <div style={themedStyles.separator} />

                            <div style={styles.gridStyles}>
                                <button style={themedStyles.iconBtn} onClick={() => exec('tableInsertRowAbove')} title="Insert Row Above"><ArrowUpToLine size={20} /></button>
                                <button style={themedStyles.iconBtn} onClick={() => exec('tableInsertRowBelow')} title="Insert Row Below"><ArrowDownToLine size={20} /></button>
                                <button style={themedStyles.iconBtn} onClick={() => exec('tableInsertColumnLeft')} title="Insert Column Left"><ArrowLeftToLine size={20} /></button>
                                <button style={themedStyles.iconBtn} onClick={() => exec('tableInsertColumnRight')} title="Insert Column Right"><ArrowRightToLine size={20} /></button>
                            </div>
                        </div>



                        <div style={styles.toolGroup}>
                            <div style={themedStyles.separator} />

                            <div style={styles.gridStyles}>
                                <button style={themedStyles.iconBtn} onClick={() => exec('tableMergeCells')} title="Merge Cells"><MergeCellsIcon size={22} /></button>
                                <button style={themedStyles.iconBtn} onClick={() => exec('tableSplitCells')} title="Split Cells"><SplitCellsIcon size={22} /></button>
                            </div>
                        </div>

                        <div style={themedStyles.separator} />

                        <div style={styles.toolGroup}>
                            <div style={themedStyles.separator} />

                            <div style={styles.gridStyles}>
                                <button style={themedStyles.iconBtn} onClick={(e) => togglePopover('highlight', e)} title="Cell Shading">
                                    <PaintBucket size={20} color={isDarkMode ? '#f3f2f1' : '#323130'} />
                                </button>
                            </div>
                        </div>
                    </div>
                );
            default:
                return null;
        }
    };

    return (
        <div style={themedStyles.ribbonSidebar} data-ribbon-sidebar>
            {/* Tabs Navigation (Vertical) */}
            <div style={{
                ...styles.tabsStrip,
                borderRight: `1px solid ${isDarkMode ? '#333333' : '#e1dfdd'}`
            }}>
                {TABS.map(tab => {
                    if (tab === 'Layout' && !isInsideTable) return null;
                    const Icon = TAB_ICONS[tab];
                    return (
                        <button
                            key={tab}
                            style={{
                                ...styles.tabBtn,
                                ...(activeTab === tab ? styles.activeTab : {})
                            }}
                            onClick={() => handleTabClick(tab)}
                            title={tab}
                        >
                            <Icon size={18} />
                        </button>
                    );
                })}

                <div style={styles.historyActions}>
                    <button
                        style={{ ...styles.historyBtn, opacity: undoStack.length > 0 ? 1 : 0.3 }}
                        onClick={undo}
                        disabled={undoStack.length === 0}
                        title="Undo (Cmd+Z)"
                    >
                        <Undo2 size={18} />
                    </button>
                    <button
                        style={{ ...styles.historyBtn, opacity: redoStack.length > 0 ? 1 : 0.3 }}
                        onClick={redo}
                        disabled={redoStack.length === 0}
                        title="Redo (Cmd+Shift+Z)"
                    >
                        <Redo2 size={18} />
                    </button>
                    <div style={{ height: '8px' }} />
                    <button
                        style={{ ...styles.historyBtn, opacity: navigationHistoryIndex > 0 ? 1 : 0.3 }}
                        onClick={navigateBack}
                        disabled={navigationHistoryIndex <= 0}
                        title="Back"
                    >
                        <ArrowLeft size={18} />
                    </button>
                    <button
                        style={{ ...styles.historyBtn, opacity: navigationHistoryIndex < navigationHistory.length - 1 ? 1 : 0.3 }}
                        onClick={navigateForward}
                        disabled={navigationHistoryIndex >= navigationHistory.length - 1}
                        title="Forward"
                    >
                        <ArrowRight size={18} />
                    </button>
                </div>

                <button
                    style={styles.infoTabBtn}
                    onClick={onShowShortcuts}
                    title="Keyboard Shortcuts"
                >
                    <Info size={20} />
                </button>
            </div>


            {/* Tools Area (Vertical) */}
            {isExpanded && (
                <div style={themedStyles.toolsMenu}>
                    <div style={themedStyles.toolsHeader}>
                        {activeTab} Tools
                    </div>
                    {renderTabTools()}
                </div>
            )}

            {/* Robustly Positioned Popovers */}
            {popover.type && (
                <div style={{
                    position: 'absolute',
                    left: popover.left,
                    top: popover.top,
                    zIndex: 2000,
                }}>
                    {popover.type === 'shapes' && (
                        <div style={{
                            ...styles.shapesPopover,
                            backgroundColor: isDarkMode ? '#2d2c2b' : '#ffffff',
                            border: `1px solid ${isDarkMode ? '#484644' : '#e1dfdd'}`
                        }} data-ribbon-popover>
                            <div style={styles.shapesGrid}>
                                {SHAPE_TEMPLATES.map(shape => (
                                    <button
                                        key={shape.id}
                                        style={styles.shapeIconBtn}
                                        onClick={() => {
                                            if (activePageId) {
                                                setPendingShape(shape.id);
                                            }
                                            setPopover({ type: null, top: 0, left: 0 });
                                        }}
                                        title={shape.id}
                                    >
                                        <svg width="24" height="24" viewBox="0 0 24 24" style={{ display: 'block' }}>
                                            {shape.icon(inkColor)}
                                        </svg>
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}
                    {popover.type === 'highlight' && (
                        <div style={{
                            ...styles.colorPickerPopover,
                            backgroundColor: isDarkMode ? '#2d2c2b' : '#ffffff',
                            border: `1px solid ${isDarkMode ? '#484644' : '#e1dfdd'}`
                        }} data-ribbon-popover>
                            {renderColorPicker((color) => {
                                if (activeTab === 'Layout') {
                                    exec('tableCellShading', color);
                                } else {
                                    setHighlighterColor(color);
                                    if (isHighlighterActive) {
                                        window.dispatchEvent(new CustomEvent('notes-editor-command', {
                                            detail: { command: 'applyHighlighter', color }
                                        }));
                                    }
                                }
                                setPopover({ type: null, top: 0, left: 0 });
                            }, () => {
                                if (activeTab === 'Layout') {
                                    exec('tableCellShading', 'transparent');
                                } else {
                                    setHighlighterColor('#ffff00');
                                }
                                setPopover({ type: null, top: 0, left: 0 });
                            })}
                        </div>
                    )}

                    {popover.type === 'font' && (
                        <div style={{
                            ...styles.colorPickerPopover,
                            backgroundColor: isDarkMode ? '#2d2c2b' : '#ffffff',
                            border: `1px solid ${isDarkMode ? '#484644' : '#e1dfdd'}`
                        }} data-ribbon-popover>
                            {renderColorPicker((color) => {
                                if (activeTab === 'Sketch') {
                                    if (sketchTool === 'highlighter') setHighlighterColor(color);
                                    else setInkColor(color);
                                } else {
                                    exec('foreColor', color);
                                }
                                setPopover({ type: null, top: 0, left: 0 });
                            }, () => {
                                if (activeTab === 'Sketch') {
                                    setInkColor('#000000');
                                    setHighlighterColor('#ffff00');
                                } else {
                                    exec('foreColor', '#323130');
                                }
                                setPopover({ type: null, top: 0, left: 0 });
                            })}
                        </div>
                    )}

                    {popover.type === 'thickness' && (
                        <div style={{
                            ...styles.thicknessPopover,
                            backgroundColor: isDarkMode ? '#2d2c2b' : '#ffffff',
                            border: `1px solid ${isDarkMode ? '#484644' : '#e1dfdd'}`
                        }} data-ribbon-popover>
                            {THICKNESS_OPTIONS.map(w => (
                                <div
                                    key={w}
                                    style={{
                                        ...styles.thicknessItem,
                                        backgroundColor: strokeWidth === w ? '#f3f2f1' : 'transparent'
                                    }}
                                    onClick={() => {
                                        setStrokeWidth(w);
                                        setPopover({ type: null, top: 0, left: 0 });
                                    }}
                                >
                                    <div style={{
                                        width: 40,
                                        height: w * 8,
                                        backgroundColor: '#323130',
                                        marginRight: 10,
                                        borderRadius: 1
                                    }} />
                                    <span>{w} mm</span>
                                </div>
                            ))}
                        </div>
                    )}

                    {popover.type === 'table' && (
                        <div style={styles.tablePickerPopover} data-ribbon-popover>
                            <div style={styles.tablePickerTitle}>
                                Insert Table {hoverSize.rows > 0 ? `(${hoverSize.cols}x${hoverSize.rows})` : ''}
                            </div>
                            <div
                                style={styles.tableGrid}
                                onMouseLeave={() => setHoverSize({ rows: 0, cols: 0 })}
                            >
                                {Array.from({ length: 8 }).map((_, r) => (
                                    <div key={r} style={{ display: 'flex' }}>
                                        {Array.from({ length: 10 }).map((_, c) => {
                                            const row = r + 1;
                                            const col = c + 1;
                                            const isHighlighted = row <= hoverSize.rows && col <= hoverSize.cols;
                                            return (
                                                <div
                                                    key={c}
                                                    style={{
                                                        ...styles.tableCell,
                                                        backgroundColor: isHighlighted ? 'rgba(212, 175, 55, 0.4)' : 'transparent',
                                                        borderColor: isHighlighted ? '#d4af37' : '#e1dfdd'
                                                    }}
                                                    onMouseEnter={() => setHoverSize({ rows: row, cols: col })}
                                                    onClick={() => insertTable(row, col)}
                                                />
                                            );
                                        })}
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {popover.type === 'delete' && (
                        <div style={styles.headingsPopover} data-ribbon-popover>
                            <button style={styles.headingItem} onClick={() => { exec('tableDeleteRow'); setPopover({ type: null, top: 0, left: 0 }); }}>
                                <DeleteRowIcon size={18} />
                                <span style={{ marginLeft: '8px', fontSize: '12px' }}>Delete Row</span>
                            </button>
                            <button style={styles.headingItem} onClick={() => { exec('tableDeleteColumn'); setPopover({ type: null, top: 0, left: 0 }); }}>
                                <DeleteColumnIcon size={18} />
                                <span style={{ marginLeft: '8px', fontSize: '12px' }}>Delete Column</span>
                            </button>
                            <button style={styles.headingItem} onClick={() => { exec('tableDeleteTable'); setPopover({ type: null, top: 0, left: 0 }); }}>
                                <DeleteTableIcon size={18} />
                                <span style={{ marginLeft: '8px', fontSize: '12px' }}>Delete Table</span>
                            </button>
                        </div>
                    )}

                    {popover.type === 'headings' && (
                        <div style={styles.headingsPopover} data-ribbon-popover>
                            {[1, 2, 3, 4, 5].map(level => {
                                const tag = `H${level}`;
                                return (
                                    <button
                                        key={level}
                                        style={{
                                            ...styles.headingItem,
                                            backgroundColor: activeStyles.blockType === tag ? '#f3f2f1' : 'transparent'
                                        }}
                                        onClick={() => {
                                            exec('formatBlock', tag);
                                            setIsHeadingSticky(true);
                                            setStickyHeadingLevel(tag);
                                            setActiveStyles({
                                                ...activeStyles,
                                                blockType: tag
                                            });
                                            setPopover({ type: null, top: 0, left: 0 });
                                        }}
                                    >
                                        <span style={styles[`h${level}Text` as keyof typeof styles]}>Heading {level}</span>
                                    </button>
                                );
                            })}
                        </div>
                    )}
                    {popover.type === 'fontName' && (
                        <div style={{
                            ...styles.headingsPopover,
                            width: '180px',
                            maxHeight: '400px',
                            overflowY: 'auto',
                            backgroundColor: isDarkMode ? '#2d2c2b' : '#ffffff',
                            border: `1px solid ${isDarkMode ? '#484644' : '#e1dfdd'}`
                        }} data-ribbon-popover>
                            {['Calibri', 'Arial', 'Times New Roman', 'Inter', 'Roboto', 'Open Sans', 'Lato', 'Montserrat', 'Oswald', 'Source Sans 3', 'Raleway', 'PT Sans', 'Merriweather', 'Noto Sans', 'Nunito', 'Playfair Display', 'Ubuntu', 'Lora', 'Poppins', 'Rubik', 'Inconsolata', 'Comic Neue'].map(font => (
                                <button
                                    key={font}
                                    style={{
                                        ...styles.headingItem,
                                        justifyContent: 'space-between',
                                        backgroundColor: typographyFont === font ? (isDarkMode ? '#333333' : '#f3f2f1') : 'transparent',
                                        color: isDarkMode ? '#f3f2f1' : '#323130'
                                    }}
                                    onClick={() => {
                                        setTypographyFont(font);
                                        exec('fontName', font);
                                        setPopover({ type: null, top: 0, left: 0 });
                                    }}
                                >
                                    <span style={{ fontFamily: font, fontSize: '12px' }}>{font}</span>
                                    {typographyFont === font && <span style={{ color: '#d4af37', fontWeight: 'bold' }}>✓</span>}
                                </button>
                            ))}
                        </div>
                    )}

                    {popover.type === 'fontSize' && (
                        <div style={{
                            ...styles.headingsPopover,
                            width: '80px',
                            backgroundColor: isDarkMode ? '#2d2c2b' : '#ffffff',
                            border: `1px solid ${isDarkMode ? '#484644' : '#e1dfdd'}`
                        }} data-ribbon-popover>
                            {[8, 9, 10, 11, 12, 14, 16, 18, 20, 24, 28, 36].map(s => (
                                <button
                                    key={s}
                                    style={{
                                        ...styles.headingItem,
                                        justifyContent: 'space-between',
                                        backgroundColor: typographySize === s.toString() ? (isDarkMode ? '#333333' : '#f3f2f1') : 'transparent',
                                        color: isDarkMode ? '#f3f2f1' : '#323130'
                                    }}
                                    onClick={() => {
                                        setTypographySize(s.toString());
                                        exec('fontSize', s.toString());
                                        setPopover({ type: null, top: 0, left: 0 });
                                    }}
                                >
                                    <span style={{ fontSize: '12px' }}>{s}</span>
                                    {typographySize === s.toString() && <span style={{ color: '#d4af37', fontWeight: 'bold' }}>✓</span>}
                                </button>
                            ))}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};


export default NotesRibbon;
