import React from 'react';

interface TopNavBarProps {
    onAddCards: () => void;
    onStartReview: () => void;
    onReadingList: () => void;
    onBrowse: () => void;
    onNotes: () => void;
    onHome: () => void;
    cardCounts?: { new: number, learning: number, review: number };
}

const TopNavBar: React.FC<TopNavBarProps> = ({ 
    onAddCards, 
    onStartReview, 
    onReadingList, 
    onBrowse, 
    onNotes, 
    onHome,
    cardCounts = { new: 10, learning: 8, review: 0 }
}) => {
    return (
        <div style={styles.navOuter}>
            <div style={styles.navBar}>
                {/* Left Section: Add Cards */}
                <div style={styles.section}>
                    <button style={styles.addBtn} onClick={onAddCards}>
                        <span style={{ fontSize: '18px', marginRight: '6px', fontWeight: 'bold' }}>+</span> Add Cards
                    </button>
                    {/* Notes & Home now beside the other buttons as requested */}
                    <button style={styles.outlineBtn} onClick={onNotes}>
                        <span style={{ color: '#fbbf24', marginRight: '8px', fontSize: '10px' }}>●</span> Notes
                    </button>
                    <button style={styles.outlineBtn} onClick={onHome}>
                        <span style={{ marginRight: '8px' }}>🏠</span> Home
                    </button>
                </div>

                {/* Middle Section: Review Operations */}
                <div style={styles.section}>
                    <button style={styles.outlineBtn} onClick={onStartReview}>
                        Start Review
                    </button>
                    <div style={styles.statusBadge}>
                        Reviewing #all
                    </div>
                </div>

                {/* Right Section: Reading List, Browse */}
                <div style={styles.section}>
                    <button style={styles.outlineBtn} onClick={onReadingList}>
                        Reading list
                    </button>
                    
                    <div style={styles.browseBlock} onClick={onBrowse}>
                        <div style={styles.countsRow}>
                            <span style={{ color: '#60a5fa' }}>{cardCounts.new}</span>
                            <span style={{ color: '#f5f5f7', margin: '0 4px', fontSize: '14px', opacity: 0.6 }}>+</span>
                            <span style={{ color: '#f87171' }}>{cardCounts.learning}</span>
                            <span style={{ color: '#f5f5f7', margin: '0 4px', fontSize: '14px', opacity: 0.6 }}>+</span>
                            <span style={{ color: '#4ade80' }}>{cardCounts.review}</span>
                        </div>
                        <div style={styles.browseLabel}>BROWSE</div>
                    </div>
                </div>
            </div>
        </div>
    );
};

const styles: Record<string, React.CSSProperties> = {
    navOuter: {
        width: '100%',
        display: 'flex',
        justifyContent: 'center',
        padding: '0 16px',
        marginBottom: '4px',
    },
    navBar: {
        width: '100%',
        maxWidth: '1000px',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        backgroundColor: 'rgba(20, 20, 24, 0.4)',
        backdropFilter: 'blur(16px)',
        padding: '10px 16px',
        borderRadius: '16px',
        border: '1px solid rgba(255, 255, 255, 0.05)',
    },
    section: {
        display: 'flex',
        alignItems: 'center',
        gap: '12px',
    },
    addBtn: {
        backgroundColor: 'rgba(6, 78, 59, 0.3)', // Deep green background
        border: '1px solid #10b981', // Emerald border
        color: '#10b981',
        borderRadius: '10px',
        padding: '6px 14px',
        fontWeight: 700,
        cursor: 'pointer',
        display: 'flex',
        alignItems: 'center',
        fontSize: '13px',
        transition: 'all 0.2s ease',
        boxShadow: '0 2px 8px rgba(16, 185, 129, 0.1)',
        outline: 'none',
    },
    outlineBtn: {
        backgroundColor: 'rgba(255, 255, 255, 0.05)',
        border: '1px solid #b48600', // Gold/Yellow border
        color: '#f5f5f7',
        borderRadius: '10px',
        padding: '6px 14px',
        fontWeight: 600,
        cursor: 'pointer',
        fontSize: '13px',
        transition: 'all 0.2s ease',
        outline: 'none',
        display: 'flex',
        alignItems: 'center',
    },
    statusBadge: {
        backgroundColor: 'rgba(180, 134, 0, 0.15)',
        border: '1px solid rgba(180, 134, 0, 0.5)',
        color: '#fcd34d',
        borderRadius: '10px',
        padding: '6px 14px',
        fontSize: '13px',
        fontWeight: 700,
        whiteSpace: 'nowrap',
    },
    browseBlock: {
        border: '1px solid #b48600',
        borderRadius: '12px',
        padding: '4px 16px',
        backgroundColor: 'rgba(20, 20, 22, 0.8)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        cursor: 'pointer',
        minWidth: '110px',
        transition: 'all 0.2s ease',
    },
    countsRow: {
        fontSize: '20px',
        fontWeight: 800,
        display: 'flex',
        alignItems: 'center',
        fontFamily: 'SF Mono, Menlo, monospace',
    },
    browseLabel: {
        fontSize: '9px',
        color: 'rgba(255, 255, 255, 0.4)',
        fontWeight: 800,
        marginTop: '-1px',
        letterSpacing: '0.1em',
    },
};

export default TopNavBar;
