import React from 'react';
import NotesRibbon from './NotesRibbon';
import NotesSidebar from './NotesSidebar';
import NotesEditor from './NotesEditor';
import AudioStatusBar from './AudioStatusBar';
import { Home, Map as MapIcon, Info as InfoIcon, X } from 'lucide-react';
import { useNotesStore } from '../../store/notesStore';

interface NotesModeProps {
    onGoHome: () => void;
    onGoMap: () => void;
}

const NotesMode: React.FC<NotesModeProps> = ({ onGoHome, onGoMap }) => {
    const [showShortcuts, setShowShortcuts] = React.useState(false);
    const { isAudioStatusBarOpen, activeAudioId, isDarkMode } = useNotesStore();
    const isAudioBarVisible = isAudioStatusBarOpen || activeAudioId;

    return (
        <div style={{
            ...styles.container,
            backgroundColor: isDarkMode ? '#1e1e1e' : '#ffffff',
            color: isDarkMode ? '#f3f2f1' : '#333333',
        }}>
            <NotesSidebar />
            <div style={styles.workspace}>
                <NotesRibbon onGoHome={onGoHome} onGoMap={onGoMap} onShowShortcuts={() => setShowShortcuts(true)} />
                <NotesEditor />
                <AudioStatusBar />
            </div>

            {/* Floating Navigation Buttons */}
            <div style={{
                ...styles.floatingActions,
                bottom: isAudioBarVisible ? '84px' : '24px'
            }}>
                <button style={styles.floatingBtn} onClick={onGoHome}>
                    <Home size={18} />
                    <span>Home</span>
                </button>
                <button style={styles.floatingBtn} onClick={onGoMap}>
                    <MapIcon size={18} />
                    <span>Flashcard Map</span>
                </button>
            </div>

            {/* Shortcuts Modal Overlay */}
            {showShortcuts && (
                <div style={styles.modalOverlay} onClick={() => setShowShortcuts(false)}>
                    <div style={styles.modalContent} onClick={e => e.stopPropagation()}>
                        <div style={styles.modalHeader}>
                            <h3 style={styles.modalTitle}>Keyboard Shortcut</h3>
                            <button style={styles.closeBtn} onClick={() => setShowShortcuts(false)}><X size={20} /></button>
                        </div>
                        <div style={styles.modalBody}>
                            <div style={styles.shortcutItem}><span>Bold</span> <kbd style={styles.kbd}>Ctrl+B / ⌘B</kbd></div>
                            <div style={styles.shortcutItem}><span>Italic</span> <kbd style={styles.kbd}>Ctrl+I / ⌘I</kbd></div>
                            <div style={styles.shortcutItem}><span>Underline</span> <kbd style={styles.kbd}>Ctrl+U / ⌘U</kbd></div>
                            <div style={styles.shortcutItem}><span>Strikethrough</span> <kbd style={styles.kbd}>Ctrl+Shift+S / ⌘⇧S</kbd></div>
                            <div style={styles.separator} />
                            <div style={styles.shortcutItem}><span>Heading 1</span> <kbd style={styles.kbd}>Alt+1 / ⌥1</kbd></div>
                            <div style={styles.shortcutItem}><span>Heading 2</span> <kbd style={styles.kbd}>Alt+2 / ⌥2</kbd></div>
                            <div style={styles.shortcutItem}><span>Heading</span> <kbd style={styles.kbd}>Ctrl+H / ⌘H</kbd></div>
                            <div style={styles.separator} />
                            <div style={styles.shortcutItem}><span>Table</span> <kbd style={styles.kbd}>Alt+N,T / ⌥⌘T</kbd></div>
                            <div style={styles.shortcutItem}><span>File</span> <kbd style={styles.kbd}>Alt+N,F / ⌥⌘F</kbd></div>
                            <div style={styles.shortcutItem}><span>Picture</span> <kbd style={styles.kbd}>Alt+G / ⌥⌘G</kbd></div>
                            <div style={styles.shortcutItem}><span>Link</span> <kbd style={styles.kbd}>Ctrl+K / ⌘K</kbd></div>
                            <div style={styles.shortcutItem}><span>Equation</span> <kbd style={styles.kbd}>Alt+= / ⌥⌘=</kbd></div>
                            <div style={styles.shortcutItem}><span>Shapes</span> <kbd style={styles.kbd}>Alt+N,S / ⌥⌘S</kbd></div>
                            <div style={styles.shortcutItem}><span>Audio</span> <kbd style={styles.kbd}>Alt+N,A / ⌥⌘A</kbd></div>
                            <div style={styles.separator} />
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

const styles: Record<string, React.CSSProperties> = {
    container: {
        display: 'flex',
        flexDirection: 'column',
        width: '100vw',
        height: '100vh',
        backgroundColor: '#ffffff',
        color: '#333333',
        fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif, "Apple Color Emoji", "Segoe UI Emoji", "Segoe UI Symbol"',
        overflow: 'hidden',
        position: 'relative',
    },
    workspace: {
        display: 'flex',
        flex: 1,
        overflow: 'hidden',
    },
    floatingActions: {
        position: 'absolute',
        bottom: '24px',
        right: '24px',
        display: 'flex',
        flexDirection: 'column',
        gap: '12px',
        zIndex: 1000,
    },
    floatingBtn: {
        display: 'flex',
        alignItems: 'center',
        gap: '10px',
        padding: '12px 20px',
        backgroundColor: '#ffffff',
        border: '1px solid #e1dfdd',
        borderRadius: '8px',
        boxShadow: '0 4px 12px rgba(0,0,0,0.08)',
        cursor: 'pointer',
        fontSize: '14px',
        fontWeight: 600,
        color: '#323130',
        transition: 'all 0.2s ease',
    },
    modalOverlay: {
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: 'rgba(0,0,0,0.4)',
        backdropFilter: 'blur(8px)',
        WebkitBackdropFilter: 'blur(8px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 2000,
    },
    modalContent: {
        backgroundColor: '#ffffff',
        borderRadius: '12px',
        width: '420px',
        maxWidth: '90%',
        boxShadow: '0 20px 40px rgba(0,0,0,0.15)',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
        border: '1px solid #e1dfdd',
    },
    modalHeader: {
        padding: '20px 24px',
        borderBottom: '1px solid #f3f3f3',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        backgroundColor: '#fafafa',
    },
    modalTitle: {
        margin: 0,
        fontSize: '18px',
        fontWeight: 600,
        color: '#323130',
    },
    modalBody: {
        padding: '12px 24px 24px',
        display: 'flex',
        flexDirection: 'column',
        gap: '8px',
        maxHeight: '400px',
        overflowY: 'auto',
    },
    shortcutItem: {
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: '8px 0',
        fontSize: '14px',
        color: '#323130',
        borderBottom: '1px solid #f9f9f9',
    },
    separator: {
        height: '1px',
        backgroundColor: '#eeeeee',
        margin: '8px 0',
    },
    closeBtn: {
        background: 'transparent',
        border: 'none',
        cursor: 'pointer',
        color: '#605e5c',
        padding: '4px',
        borderRadius: '4px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        transition: 'background 0.2s',
    },
    kbd: {
        backgroundColor: '#f3f2f1',
        padding: '4px 8px',
        borderRadius: '6px',
        border: '1px solid #d1cfd0',
        fontSize: '11px',
        fontWeight: 600,
        fontFamily: 'SFMono-Regular, Consolas, "Liberation Mono", Menlo, monospace',
        color: '#444',
        boxShadow: '0 1px 0 rgba(0,0,0,0.1)',
    }
};

export default NotesMode;
