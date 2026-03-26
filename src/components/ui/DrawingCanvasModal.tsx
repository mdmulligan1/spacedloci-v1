import React, { useState, useRef, useEffect } from 'react';
import { X, Eraser, Edit2, Trash2, CheckCircle2 } from 'lucide-react';

interface DrawingCanvasModalProps {
    open: boolean;
    onClose: () => void;
    onSave: (dataUrl: string) => void;
}

const DrawingCanvasModal: React.FC<DrawingCanvasModalProps> = ({ open, onClose, onSave }) => {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const [isDrawing, setIsDrawing] = useState(false);
    const [tool, setTool] = useState<'pen' | 'eraser'>('pen');
    const [brushSize, setBrushSize] = useState(4);
    const [color, setColor] = useState('#f5f5f7');
    
    const lastPos = useRef<{ x: number, y: number } | null>(null);

    const colors = [
        '#f5f5f7', // White
        '#ef4444', // Red
        '#10b981', // Green
        '#3b82f6', // Blue
        '#fbbf24', // Yellow
        '#8b5cf6', // Purple
        '#ec4899', // Pink
    ];

    // Initialize canvas with a clean background
    useEffect(() => {
        if (open && canvasRef.current) {
            const canvas = canvasRef.current;
            const ctx = canvas.getContext('2d');
            if (ctx) {
                ctx.lineCap = 'round';
                ctx.lineJoin = 'round';
            }
        }
    }, [open]);

    if (!open) return null;

    const getPos = (e: React.MouseEvent | React.TouchEvent) => {
        const canvas = canvasRef.current;
        if (!canvas) return { x: 0, y: 0 };
        const rect = canvas.getBoundingClientRect();
        
        let clientX, clientY;
        if ('touches' in e) {
            clientX = e.touches[0].clientX;
            clientY = e.touches[0].clientY;
        } else {
            clientX = (e as React.MouseEvent).clientX;
            clientY = (e as React.MouseEvent).clientY;
        }
        
        return {
            x: clientX - rect.left,
            y: clientY - rect.top
        };
    };

    const startDrawing = (e: React.MouseEvent | React.TouchEvent) => {
        setIsDrawing(true);
        lastPos.current = getPos(e);
    };

    const draw = (e: React.MouseEvent | React.TouchEvent) => {
        if (!isDrawing || !canvasRef.current) return;
        
        const canvas = canvasRef.current;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        const currentPos = getPos(e);
        
        ctx.beginPath();
        ctx.strokeStyle = tool === 'pen' ? color : '#1a1a1e';
        ctx.lineWidth = brushSize;
        
        if (lastPos.current) {
            ctx.moveTo(lastPos.current.x, lastPos.current.y);
            ctx.lineTo(currentPos.x, currentPos.y);
        }
        ctx.stroke();
        
        lastPos.current = currentPos;
    };

    const stopDrawing = () => {
        setIsDrawing(false);
        lastPos.current = null;
    };

    const handleClear = () => {
        if (!canvasRef.current) return;
        const ctx = canvasRef.current.getContext('2d');
        if (ctx) {
            ctx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
        }
    };

    const handleSave = () => {
        if (!canvasRef.current) return;
        const dataUrl = canvasRef.current.toDataURL('image/png');
        onSave(dataUrl);
        onClose();
    };

    return (
        <div style={styles.backdrop} onClick={onClose}>
            <div style={styles.modal} onClick={e => e.stopPropagation()}>
                <div style={styles.header}>
                    <div style={styles.titleInfo}>
                        <Edit2 size={18} color="#fbbf24" style={{ marginRight: 8 }} />
                        <span style={styles.title}>Drawing Canvas</span>
                    </div>
                    <button style={styles.closeBtn} onClick={onClose}><X size={20} /></button>
                </div>

                <div style={styles.toolbar}>
                    <div style={styles.toolGroup}>
                        <button 
                            style={{ ...styles.toolBtn, backgroundColor: tool === 'pen' ? '#b48600' : 'rgba(255,255,255,0.06)' }} 
                            onClick={() => setTool('pen')}
                            title="Pen"
                        >
                            <Edit2 size={16} color={tool === 'pen' ? '#fff' : '#aaa'} />
                        </button>
                        <button 
                            style={{ ...styles.toolBtn, backgroundColor: tool === 'eraser' ? '#b48600' : 'rgba(255,255,255,0.06)' }} 
                            onClick={() => setTool('eraser')}
                            title="Eraser"
                        >
                            <Eraser size={16} color={tool === 'eraser' ? '#fff' : '#aaa'} />
                        </button>
                        <button 
                            style={styles.toolBtn} 
                            onClick={handleClear}
                            title="Clear Canvas"
                        >
                            <Trash2 size={16} color="#ef4444" />
                        </button>
                    </div>

                    <div style={styles.toolGroup}>
                        <span style={styles.label}>Size:</span>
                        <input 
                            type="range" 
                            min="1" 
                            max="20" 
                            value={brushSize} 
                            onChange={e => setBrushSize(parseInt(e.target.value))}
                            style={styles.slider}
                        />
                        <span style={styles.value}>{brushSize}px</span>
                    </div>

                    {/* Color Palette */}
                    <div style={styles.toolGroup}>
                        {colors.map(c => (
                            <button
                                key={c}
                                onClick={() => {
                                    setColor(c);
                                    setTool('pen');
                                }}
                                style={{
                                    ...styles.colorCircle,
                                    backgroundColor: c,
                                    border: color === c && tool === 'pen' ? '2px solid #fff' : '1px solid rgba(255,255,255,0.1)',
                                    transform: color === c && tool === 'pen' ? 'scale(1.2)' : 'scale(1)',
                                }}
                                title={c}
                            />
                        ))}
                        <div style={styles.divider} />
                        <input 
                            type="color" 
                            value={color} 
                            onChange={(e) => {
                                setColor(e.target.value);
                                setTool('pen');
                            }}
                            style={styles.colorInput}
                            title="Custom Color"
                        />
                    </div>
                </div>

                <div style={styles.canvasContainer}>
                    <canvas
                        ref={canvasRef}
                        width={600}
                        height={400}
                        onMouseDown={startDrawing}
                        onMouseMove={draw}
                        onMouseUp={stopDrawing}
                        onMouseLeave={stopDrawing}
                        onTouchStart={startDrawing}
                        onTouchMove={draw}
                        onTouchEnd={stopDrawing}
                        style={styles.canvas}
                    />
                </div>

                <div style={styles.footer}>
                    <button style={styles.cancelBtn} onClick={onClose}>Cancel</button>
                    <button style={styles.saveBtn} onClick={handleSave}>
                        <CheckCircle2 size={16} style={{ marginRight: 6 }} />
                        Save Drawing
                    </button>
                </div>
            </div>
        </div>
    );
};

const styles: Record<string, React.CSSProperties> = {
    backdrop: {
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(0,0,0,0.8)',
        backdropFilter: 'blur(4px)',
        zIndex: 2000,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 20,
    },
    modal: {
        backgroundColor: '#1c1c1e',
        border: '1px solid rgba(255,255,255,0.1)',
        borderRadius: 16,
        width: '100%',
        maxWidth: 640,
        display: 'flex',
        flexDirection: 'column',
        boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5)',
        overflow: 'hidden',
    },
    header: {
        padding: '16px 20px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        borderBottom: '1px solid rgba(255,255,255,0.06)',
    },
    titleInfo: {
        display: 'flex',
        alignItems: 'center',
    },
    title: {
        fontSize: 18,
        fontWeight: 700,
        color: '#f5f5f7',
    },
    closeBtn: {
        background: 'none',
        border: 'none',
        color: 'rgba(255,255,255,0.4)',
        cursor: 'pointer',
        padding: 4,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
    },
    toolbar: {
        padding: '12px 20px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        backgroundColor: 'rgba(255,255,255,0.02)',
        borderBottom: '1px solid rgba(255,255,255,0.06)',
    },
    toolGroup: {
        display: 'flex',
        alignItems: 'center',
        gap: 12,
    },
    toolBtn: {
        width: 32,
        height: 32,
        borderRadius: 8,
        border: 'none',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        cursor: 'pointer',
        transition: 'all 0.2s',
    },
    label: {
        fontSize: 12,
        color: 'rgba(255,255,255,0.5)',
        fontWeight: 600,
    },
    value: {
        fontSize: 12,
        color: '#f5f5f7',
        minWidth: 35,
    },
    slider: {
        width: 100,
        accentColor: '#b48600',
    },
    canvasContainer: {
        padding: 20,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#111',
    },
    canvas: {
        backgroundColor: '#1a1a1c',
        borderRadius: 8,
        boxShadow: '0 4px 12px rgba(0,0,0,0.3)',
        cursor: 'crosshair',
        touchAction: 'none',
        maxWidth: '100%',
        height: 'auto',
    },
    footer: {
        padding: '16px 20px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'flex-end',
        gap: 12,
        borderTop: '1px solid rgba(255,255,255,0.06)',
    },
    cancelBtn: {
        background: 'rgba(255,255,255,0.05)',
        border: '1px solid rgba(255,255,255,0.1)',
        color: '#f5f5f7',
        padding: '8px 16px',
        borderRadius: 8,
        fontSize: 14,
        fontWeight: 600,
        cursor: 'pointer',
    },
    saveBtn: {
        background: '#b48600',
        border: 'none',
        color: '#fff',
        padding: '8px 20px',
        borderRadius: 8,
        fontSize: 14,
        fontWeight: 700,
        cursor: 'pointer',
        display: 'flex',
        alignItems: 'center',
    },
    colorCircle: {
        width: 20,
        height: 20,
        borderRadius: '50%',
        cursor: 'pointer',
        padding: 0,
        transition: 'all 0.2s',
    },
    colorInput: {
        width: 24,
        height: 24,
        padding: 0,
        border: 'none',
        background: 'transparent',
        cursor: 'pointer',
    },
    divider: {
        width: 1,
        height: 20,
        backgroundColor: 'rgba(255,255,255,0.1)',
        margin: '0 4px',
    },
};

export default DrawingCanvasModal;
