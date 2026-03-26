import React from 'react';

interface LandingScreenProps {
    onEnterReview: () => void;
    onEnterNotes: () => void;
}

const LandingScreen: React.FC<LandingScreenProps> = ({ onEnterReview, onEnterNotes }) => {
    return (
        <div style={styles.container}>
            <div style={styles.content}>
                <div style={styles.logoContainer}>
                    <img
                        src="/logo.png"
                        alt="Guaranti Memori Logo"
                        style={styles.logo}
                    />
                </div>

                <div style={styles.buttonGroup}>
                    <button
                        style={styles.modeButton}
                        onClick={onEnterNotes}
                    >
                        <span style={styles.buttonText}>Notes mode</span>
                        <div style={styles.buttonSubtext}>Organize your thoughts</div>
                    </button>

                    <button
                        style={{ ...styles.modeButton, ...styles.primaryButton }}
                        onClick={onEnterReview}
                    >
                        <span style={styles.buttonText}>Flashcard/Review mode</span>
                        <div style={styles.buttonSubtext}>Master your memory</div>
                    </button>
                </div>
            </div>

            <div style={styles.footer}>
                Powered by Accelerated Learning
            </div>
        </div>
    );
};

const styles: Record<string, React.CSSProperties> = {
    container: {
        width: '100vw',
        height: '100vh',
        background: 'radial-gradient(circle at center, #1a1a2e 0%, #0d0d0d 100%)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        color: '#f5f5f7',
        fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
        zIndex: 10000,
        position: 'fixed',
        top: 0,
        left: 0,
    },
    content: {
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: '60px',
        animation: 'fadeIn 1s ease-out',
    },
    logoContainer: {
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: '20px',
    },
    logo: {
        width: '400px',
        height: 'auto',
        filter: 'drop-shadow(0 0 20px rgba(184, 134, 11, 0.3))',
    },
    buttonGroup: {
        display: 'flex',
        gap: '30px',
        marginTop: '20px',
    },
    modeButton: {
        width: '240px',
        height: '120px',
        background: 'rgba(255, 255, 255, 0.05)',
        border: '1px solid rgba(255, 255, 255, 0.1)',
        borderRadius: '16px',
        cursor: 'pointer',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
        backdropFilter: 'blur(10px)',
        outline: 'none',
    },
    primaryButton: {
        background: 'rgba(184, 134, 11, 0.1)',
        border: '1px solid rgba(184, 134, 11, 0.3)',
    },
    buttonText: {
        fontSize: '18px',
        fontWeight: 600,
        color: '#f5f5f7',
        marginBottom: '8px',
    },
    buttonSubtext: {
        fontSize: '13px',
        color: 'rgba(245, 245, 247, 0.5)',
    },
    footer: {
        position: 'absolute',
        bottom: '40px',
        fontSize: '14px',
        color: 'rgba(245, 245, 247, 0.3)',
        letterSpacing: '0.1em',
        textTransform: 'uppercase',
    },
};

export default LandingScreen;
