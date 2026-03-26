import React, { useState, useEffect } from 'react';

interface LLMInstructionsModalProps {
    open: boolean;
    onClose: () => void;
    instructions: string;
    onSave: (instructions: string) => void;
}

const LLMInstructionsModal: React.FC<LLMInstructionsModalProps> = ({ open, onClose, instructions, onSave }) => {
    const [localText, setLocalText] = useState(instructions);

    useEffect(() => {
        if (open) {
            setLocalText(instructions);
        }
    }, [open, instructions]);

    const handleSave = () => {
        onSave(localText);
        onClose();
    };

    if (!open) return null;

    return (
        <div style={styles.backdrop} onClick={onClose}>
            <div style={styles.modal} onClick={(e) => e.stopPropagation()}>
                <div style={styles.header}>
                    <h2 style={styles.title}>LLM Instructions</h2>
                    <button style={styles.closeBtn} onClick={onClose}>✕</button>
                </div>

                <div style={styles.body}>
                    <textarea
                        style={styles.textarea}
                        placeholder="Type in instructions for LLM on how to make flashcards"
                        value={localText}
                        onChange={(e) => setLocalText(e.target.value)}
                        rows={6}
                    />
                </div>

                <div style={styles.footer}>
                    <button style={styles.cancelBtn} onClick={onClose}>Cancel</button>
                    <button style={styles.saveBtn} onClick={handleSave}>Save</button>
                </div>
            </div>
        </div>
    );
};

const styles: Record<string, React.CSSProperties> = {
    backdrop: {
        position: 'fixed',
        inset: 0,
        background: 'rgba(0, 0, 0, 0.7)',
        backdropFilter: 'blur(8px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 1000,
        animation: 'fadeIn 0.2s ease',
    },
    modal: {
        width: '100%',
        maxWidth: 500,
        background: '#1a1a1e',
        borderRadius: 16,
        border: '1px solid rgba(255, 255, 255, 0.08)',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
        animation: 'slideUp 0.3s ease',
    },
    header: {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '18px 24px',
        borderBottom: '1px solid rgba(255, 255, 255, 0.06)',
    },
    title: {
        fontSize: 18,
        fontWeight: 600,
        color: '#f5f5f7',
        letterSpacing: '-0.02em',
    },
    closeBtn: {
        background: 'none',
        border: 'none',
        color: 'rgba(255, 255, 255, 0.4)',
        fontSize: 18,
        cursor: 'pointer',
        padding: '4px 8px',
        borderRadius: 6,
    },
    body: {
        padding: '24px',
        display: 'flex',
        flexDirection: 'column',
        gap: 16,
    },
    textarea: {
        width: '100%',
        padding: '12px',
        borderRadius: '8px',
        border: '1px solid rgba(255, 255, 255, 0.1)',
        background: '#111113',
        color: '#f5f5f7',
        fontSize: '14px',
        fontFamily: 'inherit',
        resize: 'vertical',
        outline: 'none',
        boxSizing: 'border-box'
    },
    footer: {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'flex-end',
        gap: 12,
        padding: '16px 24px',
        borderTop: '1px solid rgba(255, 255, 255, 0.06)',
    },
    cancelBtn: {
        padding: '8px 16px',
        borderRadius: 8,
        border: '1px solid rgba(255, 255, 255, 0.1)',
        background: 'transparent',
        color: 'rgba(255, 255, 255, 0.5)',
        fontSize: 14,
        fontWeight: 500,
        cursor: 'pointer',
    },
    saveBtn: {
        padding: '8px 24px',
        borderRadius: 8,
        border: 'none',
        background: '#3b82f6',
        color: '#fff',
        fontSize: 14,
        fontWeight: 600,
        cursor: 'pointer',
    },
};

export default LLMInstructionsModal;
