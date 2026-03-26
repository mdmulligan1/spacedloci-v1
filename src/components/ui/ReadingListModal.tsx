import React, { useEffect, useState } from 'react';
import { useReadingListStore, type ReadingItem } from '../../store/readingListStore';
import AddLinkModal from './AddLinkModal';
import { GripVertical, X } from 'lucide-react';

interface ReadingListModalProps {
    open: boolean;
    onClose: () => void;
    onOpenReader: (item: ReadingItem) => void;
}

const ReadingListModal: React.FC<ReadingListModalProps> = ({ open, onClose, onOpenReader }) => {
    const { items, loadList, reorderItems, removeItem } = useReadingListStore();
    const [addLinkOpen, setAddLinkOpen] = useState(false);
    const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
    const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);

    useEffect(() => {
        if (open) {
            loadList();
        }
    }, [open, loadList]);

    if (!open) return null;

    const handleDragStart = (e: React.DragEvent, index: number) => {
        setDraggedIndex(index);
        e.dataTransfer.effectAllowed = 'move';
        // Make the drag image transparent or subtle if desired
        const crt = e.currentTarget.cloneNode(true) as HTMLElement;
        crt.style.opacity = '0.5';
        document.body.appendChild(crt);
        e.dataTransfer.setDragImage(crt, 0, 0);
        setTimeout(() => document.body.removeChild(crt), 0);
    };

    const handleDragOver = (e: React.DragEvent, index: number) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        setDragOverIndex(index);
    };

    const handleDrop = (e: React.DragEvent, dropIndex: number) => {
        e.preventDefault();
        if (draggedIndex === null || draggedIndex === dropIndex) return;
        reorderItems(draggedIndex, dropIndex);
        setDraggedIndex(null);
        setDragOverIndex(null);
    };

    return (
        <div style={styles.overlay}>
            <div style={styles.modal}>
                <div style={styles.header}>
                    <h2 style={styles.title}>Reading list</h2>
                    <div style={styles.headerActions}>
                        <button style={styles.addLinkButton} onClick={() => setAddLinkOpen(true)}>
                            Add link
                        </button>
                        <button style={styles.closeButton} onClick={onClose}>
                            <X size={20} />
                        </button>
                    </div>
                </div>

                <div style={styles.listContainer}>
                    {items.length === 0 ? (
                        <div style={styles.emptyState}>
                            Your reading list is empty. Add a link or document to get started.
                        </div>
                    ) : (
                        items.map((item: ReadingItem, index: number) => (
                            <div
                                key={item.id}
                                draggable
                                onDragStart={(e) => handleDragStart(e, index)}
                                onDragOver={(e) => handleDragOver(e, index)}
                                onDrop={(e) => handleDrop(e, index)}
                                onDragEnd={() => { setDraggedIndex(null); setDragOverIndex(null); }}
                                style={{
                                    ...styles.listItem,
                                    opacity: draggedIndex === index ? 0.4 : 1,
                                    borderBottom: index < items.length - 1 ? '1px solid rgba(255,255,255,0.05)' : 'none',
                                    borderTop: dragOverIndex === index && draggedIndex !== index ? '2px solid #3b82f6' : '2px solid transparent',
                                }}
                            >
                                <div style={styles.dragHandle}>
                                    <GripVertical size={16} color="rgba(255,255,255,0.3)" />
                                </div>
                                <div style={styles.priorityColumn}>{item.priority}.</div>
                                <div
                                    style={styles.itemTitle}
                                    onClick={() => {
                                        if (item.type === 'url') {
                                            window.open(item.urlOrData, '_blank');
                                        } else {
                                            onOpenReader(item);
                                        }
                                    }}
                                >
                                    {item.title || item.urlOrData}
                                </div>
                                <button
                                    style={{ background: 'transparent', border: 'none', color: 'rgba(255,255,255,0.3)', cursor: 'pointer', padding: 4, display: 'flex' }}
                                    onClick={(e) => { e.stopPropagation(); removeItem(item.id); }}
                                    title="Remove from list"
                                >
                                    <X size={14} />
                                </button>
                            </div>
                        ))
                    )}
                </div>
            </div>

            <AddLinkModal
                open={addLinkOpen}
                onClose={() => setAddLinkOpen(false)}
            />
        </div>
    );
};

const styles: Record<string, React.CSSProperties> = {
    overlay: {
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: 'rgba(0, 0, 0, 0.7)',
        backdropFilter: 'blur(5px)',
        zIndex: 500,
        display: 'flex',
        alignItems: 'flex-start',
        justifyContent: 'center',
        paddingTop: '80px',
    },
    modal: {
        background: '#1a1a1c',
        borderRadius: 16,
        border: '1px solid rgba(255, 255, 255, 0.1)',
        width: 600,
        maxWidth: '90%',
        maxHeight: '80vh',
        display: 'flex',
        flexDirection: 'column',
        boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5)',
    },
    header: {
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        padding: '24px',
        borderBottom: '1px solid rgba(255, 255, 255, 0.05)',
        position: 'relative',
    },
    title: {
        margin: 0,
        color: '#f5f5f7',
        fontSize: 18,
        fontWeight: 600,
        letterSpacing: '-0.01em',
    },
    headerActions: {
        position: 'absolute',
        right: 24,
        display: 'flex',
        alignItems: 'center',
        gap: 16,
    },
    addLinkButton: {
        background: '#4a4411', // brownish-yellow from screenshot
        color: '#e2d784',
        border: 'none',
        padding: '6px 12px',
        borderRadius: 4,
        fontSize: 14,
        fontWeight: 600,
        cursor: 'pointer',
    },
    closeButton: {
        background: 'transparent',
        border: 'none',
        color: 'rgba(255, 255, 255, 0.6)',
        cursor: 'pointer',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 4,
    },
    listContainer: {
        padding: '16px 24px',
        overflowY: 'auto',
        flex: 1,
    },
    emptyState: {
        color: 'rgba(255, 255, 255, 0.5)',
        textAlign: 'center',
        padding: '40px 0',
        fontSize: 14,
    },
    listItem: {
        display: 'flex',
        alignItems: 'center',
        padding: '12px 0',
        cursor: 'grab',
        gap: 12,
    },
    dragHandle: {
        cursor: 'grab',
        display: 'flex',
        alignItems: 'center',
    },
    priorityColumn: {
        color: '#f5f5f7',
        fontSize: 16,
        fontWeight: 600,
        minWidth: '24px',
    },
    itemTitle: {
        color: '#60a5fa', // Link blue color
        fontSize: 16,
        textDecoration: 'underline',
        cursor: 'pointer',
        whiteSpace: 'nowrap',
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        flex: 1,
    }
};

export default ReadingListModal;
