import React from 'react';
import { Music } from 'lucide-react';
import { FloatingTextBox as FloatingTextBoxType } from '../../store/notesStore';

interface Props {
    box: FloatingTextBoxType;
}

const AudioBlock: React.FC<Props> = ({ box }) => {
    const formattedDate = box.audioTimestamp ? new Date(box.audioTimestamp).toLocaleDateString(undefined, {
        weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
    }) : '';
    const formattedTime = box.audioTimestamp ? new Date(box.audioTimestamp).toLocaleTimeString(undefined, {
        hour: '2-digit', minute: '2-digit'
    }) : '';

    return (
        <div style={styles.container}>
            <div style={styles.iconContainer}>
                <div style={styles.fileIcon}>
                    <Music size={18} color="#ef4444" />
                </div>
            </div>
        </div>
    );
};

const styles: Record<string, React.CSSProperties> = {
    container: {
        display: 'flex',
        flexDirection: 'column',
        padding: '4px',
        userSelect: 'none'
    },
    iconContainer: {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
    },
    fileIcon: {
        width: '36px',
        height: '36px',
        backgroundColor: '#fef2f2',
        border: '1px solid #fee2e2',
        borderRadius: '50%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        boxShadow: '0 2px 4px rgba(239, 68, 68, 0.1)',
        transition: 'all 0.2s ease',
    }
};

export default AudioBlock;
