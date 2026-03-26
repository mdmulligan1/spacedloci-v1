import React, { useState, useRef } from 'react';
import { useReadingListStore } from '../../store/readingListStore';
import { Paperclip, X } from 'lucide-react';

interface AddLinkModalProps {
    open: boolean;
    onClose: () => void;
}

const AddLinkModal: React.FC<AddLinkModalProps> = ({ open, onClose }) => {
    const [url, setUrl] = useState('');
    const [position, setPosition] = useState('');
    const [isUploading, setIsUploading] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const addItem = useReadingListStore((s: any) => s.addItem);

    if (!open) return null;

    const handleSubmit = async (e?: React.FormEvent) => {
        if (e) e.preventDefault();

        if (!url.trim()) return;

        let priority = position.trim() === '' ? undefined : parseInt(position, 10);
        if (priority !== undefined && isNaN(priority)) {
            priority = undefined;
        }

        await addItem({
            type: 'url',
            title: url, // For simple URLs, title is the URL initially until fetched
            urlOrData: url.trim(),
            priority: priority as any // The store handles undefined to place at end
        });

        setUrl('');
        setPosition('');
        onClose();
    };

    const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        setIsUploading(true);
        const reader = new FileReader();

        reader.onload = async (event) => {
            const dataUrl = event.target?.result as string;

            let type: 'pdf' | 'epub' | 'url' = 'url';
            if (file.type === 'application/pdf' || file.name.endsWith('.pdf')) {
                type = 'pdf';
            } else if (file.type === 'application/epub+zip' || file.name.endsWith('.epub')) {
                type = 'epub';
            } else {
                alert("Only PDF and ePub files are supported for file upload.");
                setIsUploading(false);
                return;
            }

            let priority = position.trim() === '' ? undefined : parseInt(position, 10);
            if (priority !== undefined && isNaN(priority)) {
                priority = undefined;
            }

            await addItem({
                type,
                title: file.name,
                urlOrData: dataUrl,
                priority: priority as any
            });

            setIsUploading(false);
            setUrl('');
            setPosition('');
            onClose();
        };

        reader.onerror = () => {
            alert("Error reading file.");
            setIsUploading(false);
        };

        reader.readAsDataURL(file);

        if (fileInputRef.current) {
            fileInputRef.current.value = '';
        }
    };

    return (
        <div style={styles.overlay} onClick={onClose}>
            <div style={styles.modal} onClick={e => e.stopPropagation()}>
                <form onSubmit={handleSubmit} style={styles.form}>
                    <div style={styles.inputWrapper}>
                        <div style={styles.urlInputContainer}>
                            <input
                                style={styles.urlInput}
                                value={url}
                                onChange={e => setUrl(e.target.value)}
                                placeholder="Write URL"
                                autoFocus
                            />
                        </div>

                        <button
                            type="button"
                            style={styles.clipButton}
                            onClick={() => fileInputRef.current?.click()}
                            disabled={isUploading}
                            title="Attach PDF or ePub"
                        >
                            <Paperclip size={20} color="rgba(255, 255, 255, 0.8)" style={{ transform: 'rotate(-45deg)' }} />
                        </button>

                        <input
                            type="file"
                            ref={fileInputRef}
                            style={{ display: 'none' }}
                            accept=".pdf,.epub,application/pdf,application/epub+zip"
                            onChange={handleFileUpload}
                        />

                        <input
                            type="number"
                            style={styles.positionInput}
                            value={position}
                            onChange={(e) => setPosition(e.target.value)}
                            placeholder="Type position number"
                            min="1"
                        />
                    </div>
                </form>
                {isUploading && <div style={{ color: 'rgba(255,255,255,0.5)', fontSize: 12, marginTop: 8 }}>Processing file...</div>}

                {/* Invisible submit button to allow Enter key submission */}
                <button type="submit" onClick={handleSubmit} style={{ display: 'none' }}>Submit</button>
            </div>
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
        backgroundColor: 'rgba(0, 0, 0, 0.5)',
        zIndex: 600,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
    },
    modal: {
        background: '#1a1a1c',
        borderRadius: 8,
        padding: '24px 32px',
        boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.5)',
    },
    form: {
        display: 'flex',
    },
    inputWrapper: {
        display: 'flex',
        alignItems: 'center',
        gap: '16px',
    },
    urlInputContainer: {
        border: '2px solid #b48600', // mustard yellow outline from screenshot
        borderRadius: '6px',
        padding: '6px 12px',
        display: 'flex',
        alignItems: 'center',
        background: '#232325',
    },
    urlInput: {
        background: 'transparent',
        border: 'none',
        color: '#f5f5f7',
        fontSize: '14px',
        outline: 'none',
        width: '200px',
    },
    clipButton: {
        background: 'transparent',
        border: 'none',
        cursor: 'pointer',
        padding: '4px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
    },
    positionInput: {
        background: 'transparent',
        border: 'none',
        color: '#f5f5f7',
        fontSize: '14px',
        outline: 'none',
        width: '180px', // wide enough for placeholder
    }
};

export default AddLinkModal;
