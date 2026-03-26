import React from 'react';
import { useAppStore } from '../../store/store';

const TimelineHUD: React.FC = () => {
    const timelineYear = useAppStore((s) => s.cameraSync?.timelineYear);

    // Dummy decades for visualization (could be derived from 'cards' in the future)
    const decades = [1900, 1920, 1940, 1960, 1980, 2000, 2020];

    return (
        <div style={styles.pointerWrapper}>
            <div style={styles.timelineContainer}>
                <div style={styles.timelineRow}>
                    <div style={styles.rowLabel}>TIMELINE</div>
                    <div style={styles.scrollArea}>
                        {decades.map(year => {
                            // Highlight if the current review card's year falls roughly in this decade constraint
                            const isActive = timelineYear !== null && timelineYear >= year && timelineYear < year + 20;
                            
                            // Dormant style if nothing is active overall
                            const isDormant = timelineYear === null;

                            return (
                                <div
                                    key={year}
                                    style={{
                                        ...styles.card,
                                        border: isActive ? '2px solid #3b82f6' : '1px solid rgba(255,255,255,0.2)',
                                        background: isActive ? 'rgba(59, 130, 246, 0.4)' : 'rgba(255,255,255,0.05)',
                                        opacity: isDormant ? 0.3 : 1,
                                    }}
                                >
                                    {year}s
                                </div>
                            );
                        })}
                    </div>
                </div>
            </div>
        </div>
    );
};

const styles = {
    pointerWrapper: {
        width: '100%',
        display: 'flex',
        justifyContent: 'center',
        pointerEvents: 'none' as const, // Wrapper doesn't block globe panning
    },
    timelineContainer: {
        width: 'calc(100% - 32px)',
        maxWidth: '1000px',
        display: 'flex',
        flexDirection: 'column' as const,
        gap: '4px',
        padding: '12px',
        backgroundColor: 'rgba(20, 20, 24, 0.5)',
        backdropFilter: 'blur(16px)',
        borderRadius: '16px',
        border: '1px solid rgba(255, 255, 255, 0.1)',
        pointerEvents: 'auto' as const, // Actual UI elements catch clicks
    },
    timelineRow: {
        display: 'flex',
        alignItems: 'center',
        gap: '12px',
        width: '100%',
    },
    rowLabel: {
        fontSize: '9px',
        fontWeight: 'bold' as const,
        color: 'rgba(255, 255, 255, 0.4)',
        letterSpacing: '0.1em',
        width: '60px',
        textAlign: 'right' as const,
        flexShrink: 0,
    },
    scrollArea: {
        display: 'flex',
        gap: '8px',
        overflowX: 'auto' as const,
        padding: '4px 0',
        flex: 1,
        scrollbarWidth: 'none' as const,
    },
    card: {
        padding: '4px 12px',
        borderRadius: '6px',
        fontSize: '13px',
        fontWeight: 500,
        color: '#fff',
        whiteSpace: 'nowrap' as const,
        transition: 'all 0.2s ease',
        cursor: 'default',
        textAlign: 'center' as const,
    },
};

export default TimelineHUD;
