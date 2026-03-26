import React from 'react';
import { X } from 'lucide-react';

interface ImagePreviewModalProps {
    open: boolean;
    onClose: () => void;
    imageUrl: string | null;
}

const ImagePreviewModal: React.FC<ImagePreviewModalProps> = ({ open, onClose, imageUrl }) => {
    if (!open || !imageUrl) return null;

    return (
        <div style={styles.backdrop} onClick={(e) => { e.stopPropagation(); onClose(); }}>
            <div style={styles.modal} onClick={(e) => e.stopPropagation()}>
                <button style={styles.closeBtn} onClick={onClose}>
                    <X size={24} />
                </button>
                <div style={styles.content}>
                    <img src={imageUrl} alt="Preview" style={styles.image} />
                </div>
            </div>
        </div>
    );
};

const styles: Record<string, React.CSSProperties> = {
    backdrop: {
        position: 'fixed',
        inset: 0,
        background: 'rgba(0, 0, 0, 0.85)',
        backdropFilter: 'blur(12px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 3000,
        animation: 'fadeIn 0.2s ease',
    },
    modal: {
        position: 'relative',
        maxWidth: '90vw',
        maxHeight: '90vh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        animation: 'scaleUp 0.3s cubic-bezier(0.34, 1.56, 0.64, 1)',
    },
    closeBtn: {
        position: 'absolute',
        top: -48,
        right: 0,
        background: 'rgba(255, 255, 255, 0.1)',
        border: '1px solid rgba(255, 255, 255, 0.2)',
        color: '#fff',
        borderRadius: '50%',
        width: 40,
        height: 40,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        cursor: 'pointer',
        transition: 'all 0.2s',
        zIndex: 3001,
    },
    content: {
        width: '100%',
        height: '100%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 16,
        overflow: 'hidden',
        boxShadow: '0 24px 48px rgba(0, 0, 0, 0.5)',
        border: '1px solid rgba(255, 255, 255, 0.1)',
    },
    image: {
        maxWidth: '100%',
        maxHeight: '85vh',
        objectFit: 'contain',
        display: 'block',
    },
};

export default ImagePreviewModal;
