import React, { useState } from 'react';

interface FloatingReviewCardProps {
    frontContent: string;
    backContent: string;
}

const FloatingReviewCard: React.FC<FloatingReviewCardProps> = ({ frontContent, backContent }) => {
    const [isFlipped, setIsFlipped] = useState(false);

    return (
        <div 
            style={{ 
                position: 'absolute', 
                top: '50%', 
                left: '50%', 
                transform: 'translate(-50%, -50%)', 
                perspective: '1000px',
                zIndex: 100 // High z-index to sit perfectly over the 50/50 screen divider
            }}
            onClick={() => setIsFlipped(!isFlipped)}
        >
            <div 
                className="transition-transform duration-600"
                style={{
                    width: '320px',
                    height: '240px',
                    transformStyle: 'preserve-3d',
                    transform: isFlipped ? 'rotateY(180deg)' : 'rotateY(0deg)',
                    transitionDuration: '0.6s'
                }}
            >
                {/* Front Side */}
                <div 
                    className="bg-white/30 dark:bg-black/40 backdrop-blur-md border border-white/20 shadow-2xl"
                    style={{
                        position: 'absolute',
                        width: '100%',
                        height: '100%',
                        backfaceVisibility: 'hidden',
                        borderRadius: '16px',
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'center',
                        alignItems: 'center',
                        padding: '24px',
                        color: 'white',
                        cursor: 'pointer'
                    }}
                >
                    <p style={{ textAlign: 'center', fontSize: '18px', fontWeight: '500' }}>{frontContent}</p>
                    <span style={{ position: 'absolute', bottom: '16px', fontSize: '12px', opacity: 0.6 }}>Tap to flip</span>
                </div>

                {/* Back Side */}
   <div 
                    className="bg-white/30 dark:bg-black/40 backdrop-blur-md border border-white/20 shadow-2xl"
                    style={{
                        position: 'absolute',
                        width: '100%',
                        height: '100%',
                        backfaceVisibility: 'hidden',
                        borderRadius: '16px',
                        transform: 'rotateY(180deg)',
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'center',
                        alignItems: 'center',
                        padding: '24px',
                        color: 'white',
                        cursor: 'pointer'
                    }}
                >
                    <p style={{ textAlign: 'center', fontSize: '16px' }}>{backContent}</p>
                </div>
            </div>
        </div>
    );
};

export default FloatingReviewCard;
