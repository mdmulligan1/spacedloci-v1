import React, { useState, useEffect } from 'react';
import { X, Sparkles, Settings2, ChevronLeft, ChevronRight } from 'lucide-react';
import { generateCardsFromText, streamCardsFromText, type AISettings, type AIGeneratedCard } from '../../utils/ai';
import { useAppStore } from '../../store/store';
import { ALL_MODELS } from '../../constants/models';
import LLMInstructionsModal from './LLMInstructionsModal';
import ImagePickerBox from './ImagePickerBox';

interface AddCardModalProps {
    open: boolean;
    onClose: () => void;
}

const STORAGE_KEY = 'SPACEDLOCI_AI_SETTINGS';

const getStoredSettings = (): AISettings => {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) return JSON.parse(raw);
    } catch { /* ignore */ }
    return { provider: 'gemini', apiKey: '', model: 'gemini-3.1-flash-lite-preview' };
};

const AddCardModal: React.FC<AddCardModalProps> = ({ open, onClose }) => {
    const levels = useAppStore((s: any) => s.levels);
    const addCard = useAppStore((s: any) => s.addCard);

    const [text, setText] = useState('');
    const [isGenerating, setIsGenerating] = useState(false);
    const [generatedCards, setGeneratedCards] = useState<AIGeneratedCard[]>([]);
    const [editIndex, setEditIndex] = useState(0);
    const [statusMsg, setStatusMsg] = useState<string | null>(null);

    // Always-visible card fields — filled by AI or typed manually
    const [manualFront, setManualFront] = useState('');
    const [manualBack, setManualBack] = useState('');
    const [manualLocation, setManualLocation] = useState('');
    const [manualNotes, setManualNotes] = useState('');
    const [manualFrontWikiKeyword, setManualFrontWikiKeyword] = useState('');
    const [manualBackWikiKeyword, setManualBackWikiKeyword] = useState('');
    const [manualFrontImage, setManualFrontImage] = useState<string | null>(null);
    const [manualFrontWikiTitle, setManualFrontWikiTitle] = useState<string | null>(null);
    const [manualBackImage, setManualBackImage] = useState<string | null>(null);
    const [manualBackWikiTitle, setManualBackWikiTitle] = useState<string | null>(null);

    // AI Settings
    const [aiSettings, setAiSettings] = useState<AISettings>(getStoredSettings);
    const [isApiReady, setIsApiReady] = useState(false);
    const [showInstructions, setShowInstructions] = useState(false);
    const [showSetup, setShowSetup] = useState(false);

    useEffect(() => {
        if (open) {
            const s = getStoredSettings();
            setAiSettings(s);
            setIsApiReady(!!s.apiKey && s.apiKey.trim().length > 5);
            setGeneratedCards([]);
            setEditIndex(0);
            setStatusMsg(null);
            setManualFront('');
            setManualBack('');
            setManualLocation('');
            setManualNotes('');
            setManualFrontWikiKeyword('');
            setManualBackWikiKeyword('');
            setManualFrontImage(null);
            setManualFrontWikiTitle(null);
            setManualBackImage(null);
            setManualBackWikiTitle(null);
        }
    }, [open]);

    if (!open) return null;

    const selectedModel = ALL_MODELS.find(m => m.id === aiSettings.model) ?? ALL_MODELS.find(m => m.provider === 'gemini');

    const handleModelChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
        const model = ALL_MODELS.find(m => m.id === e.target.value);
        if (!model) return;
        const updated: AISettings = {
            ...aiSettings,
            model: model.id,
            provider: model.provider,
            baseUrl: model.defaultBaseUrl,
        };
        setAiSettings(updated);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
        setIsApiReady(!!updated.apiKey && updated.apiKey.trim().length > 5);
    };

    const handleGenerate = async () => {
        if (!text.trim() || isGenerating) return;
        if (!isApiReady) {
            setStatusMsg('Set up your API key first (click Set Up).');
            setTimeout(() => setStatusMsg(null), 3000);
            return;
        }
        setIsGenerating(true);
        setStatusMsg('Generating cards...');
        setGeneratedCards([]);
        setEditIndex(-1); // Indicate no card is currently loaded for editing

        try {
            const stream = streamCardsFromText(text, levels, aiSettings);
            let firstCard = true;
            let cardCount = 0;

            for await (const card of stream) {
                setGeneratedCards(prev => {
                    const next = [...prev, card];
                    if (firstCard) {
                        loadCard(0, next); // Load the first card as soon as it's available
                        firstCard = false;
                    }
                    return next;
                });
                cardCount++;
            }
            setStatusMsg(cardCount > 0 ? `Generated ${cardCount} card(s). Review and click Add.` : 'No cards generated.');
            setTimeout(() => setStatusMsg(null), 3000);
        } catch (error: any) {
            console.error('AI Generation error:', error);
            setStatusMsg(error.message || 'Failed to generate cards. Check console/API settings.');
            setTimeout(() => setStatusMsg(null), 5000);
        } finally {
            setIsGenerating(false);
        }
    };

    // Save current manual edits back into the generatedCards array
    const saveCurrentCard = () => {
        if (editIndex < 0 || editIndex >= generatedCards.length) return;
        setGeneratedCards(prev => {
            const next = [...prev];
            next[editIndex] = {
                ...next[editIndex],
                frontText: manualFront,
                timeInput: manualBack,
                locationInput: manualLocation,
                notes: manualNotes,
                frontWikiKeyword: manualFrontWikiKeyword,
                backWikiKeyword: manualBackWikiKeyword,
                frontImage: manualFrontImage,
                backImage: manualBackImage,
                frontWikiTitle: manualFrontWikiTitle,
                backWikiTitle: manualBackWikiTitle,
            };
            return next;
        });
        return {
            frontText: manualFront,
            timeInput: manualBack,
            locationInput: manualLocation,
            notes: manualNotes,
            frontWikiKeyword: manualFrontWikiKeyword,
            backWikiKeyword: manualBackWikiKeyword,
            frontImage: manualFrontImage,
            backImage: manualBackImage,
            frontWikiTitle: manualFrontWikiTitle,
            backWikiTitle: manualBackWikiTitle,
        };
    };

    // Navigate to a specific generated card index and populate fields
    const loadCard = (index: number, cards: AIGeneratedCard[]) => {
        const c = cards[index];
        if (!c) return;
        setManualFront(c.frontText || '');
        setManualBack(c.timeInput || '');
        setManualLocation(c.locationInput || '');
        setManualNotes(c.notes || '');
        setManualFrontWikiKeyword(c.frontWikiKeyword || '');
        setManualBackWikiKeyword(c.backWikiKeyword || '');
        setManualFrontImage(c.frontImage || null);
        setManualFrontWikiTitle(c.frontWikiTitle || null);
        setManualBackImage(c.backImage || null);
        setManualBackWikiTitle(c.backWikiTitle || null);
        setEditIndex(index);
    };

    const handlePrevious = () => {
        if (editIndex > 0) {
            saveCurrentCard();
            loadCard(editIndex - 1, generatedCards);
        }
    };

    const handleNext = () => {
        if (editIndex < generatedCards.length - 1) {
            saveCurrentCard();
            loadCard(editIndex + 1, generatedCards);
        }
    };

    const handleAdd = async () => {
        if (!manualFront.trim()) {
            setStatusMsg('Please enter something for the Front side.');
            setTimeout(() => setStatusMsg(null), 2500);
            return;
        }
        
        // Ensure current edits are saved into the generatedCards array if we're reviewing AI cards
        if (generatedCards.length > 0) {
            saveCurrentCard();
        }

        await addCard([{
            levelNumber: 1,
            levelName: 'Thought',
            content: manualFront.trim(),
            back: manualBack.trim(),
            location: manualLocation.trim(),
            notes: manualNotes.trim(),
            front_image_url: manualFrontImage,
            back_image_url: manualBackImage,
            wikiPageTitle: manualFrontWikiTitle || manualBackWikiTitle || undefined,
            isNewLevel: false,
            wikiSearchTerm: manualFrontWikiKeyword || manualFront,
        }]);

        // If we have more AI-generated cards to review, advance; otherwise clear for next manual entry
        if (generatedCards.length > 0 && editIndex < generatedCards.length - 1) {
            const next = editIndex + 1;
            loadCard(next, generatedCards);
        } else {
            // Reset for next manual entry
            resetForm();
            setStatusMsg('Card added! Type another or close.');
            setTimeout(() => setStatusMsg(null), 2000);
        }
    };

    const handleAddAll = async () => {
        if (generatedCards.length === 0) return;
        
        setIsGenerating(true);
        setStatusMsg(`Adding ${generatedCards.length} cards...`);

        // 1. Sync current edits to the state
        const updatedCurrent = saveCurrentCard();
        const allCards = [...generatedCards];
        if (editIndex >= 0 && editIndex < allCards.length) {
            allCards[editIndex] = { ...allCards[editIndex], ...updatedCurrent };
        }

        // 2. Map all generated cards to the input format
        const batchInputs = allCards.map(c => ({
            levelNumber: 1,
            levelName: 'Thought',
            content: (c.frontText || '').trim(),
            back: (c.timeInput || '').trim(),
            location: (c.locationInput || '').trim(),
            notes: (c.notes || '').trim(),
            front_image_url: c.frontImage,
            back_image_url: c.backImage,
            wikiPageTitle: c.frontWikiTitle || c.backWikiTitle || undefined,
            isNewLevel: false,
            wikiSearchTerm: c.frontWikiKeyword || c.frontText,
        }));

        try {
            await addCard(batchInputs);
            resetForm();
            setStatusMsg(`Successfully added ${batchInputs.length} cards!`);
            setTimeout(() => setStatusMsg(null), 3000);
        } catch (err) {
            setStatusMsg('Failed to add cards. Check console.');
        } finally {
            setIsGenerating(false);
        }
    };

    const resetForm = () => {
        setManualFront('');
        setManualBack('');
        setManualLocation('');
        setManualNotes('');
        setManualFrontWikiKeyword('');
        setManualBackWikiKeyword('');
        setManualFrontImage(null);
        setManualFrontWikiTitle(null);
        setManualBackImage(null);
        setManualBackWikiTitle(null);
        setGeneratedCards([]);
        setEditIndex(0);
        setText('');
    };

    const handleDeleteCard = () => {
        if (generatedCards.length > 0) {
            const newCards = generatedCards.filter((_, i) => i !== editIndex);
            setGeneratedCards(newCards);

            if (newCards.length === 0) {
                resetForm();
            } else {
                // Adjust editIndex if we deleted the last card
                const nextIndex = editIndex >= newCards.length ? newCards.length - 1 : editIndex;
                loadCard(nextIndex, newCards);
            }
        } else {
            onClose();
        }
    };

    const showCounter = generatedCards.length > 1;

    return (
        <>
            <div style={styles.overlay} onClick={onClose}>
                <div style={styles.modal} onClick={e => e.stopPropagation()}>
                    {/* Header */}
                    <div style={styles.header}>
                        <span style={styles.title}>Add Cards</span>
                        <button style={styles.editLevelsBtn}>Edit Levels</button>
                        <button style={styles.closeBtn} onClick={onClose}><X size={16} /></button>
                    </div>

                    {/* AI Generator Row */}
                    <div style={styles.aiRow}>
                        <div style={styles.aiLabel}>
                            <Sparkles size={14} color="#fbbf24" style={{ marginRight: 6 }} />
                            <span style={{ color: '#f5f5f7', fontSize: 13, fontWeight: 700 }}>AI Generator</span>
                        </div>
                        <button style={styles.infoBtn} onClick={() => setShowInstructions(true)}>
                            <Sparkles size={12} color="#fbbf24" style={{ marginRight: 4 }} />
                            Info on model selection
                        </button>
                        <button style={styles.tagBtn}>Choose #tag</button>
                    </div>

                    {/* Model row */}
                    <div style={styles.modelRow}>
                        <span style={styles.modelLabel}>Model:</span>
                        <div style={styles.selectWrapper}>
                            <select
                                style={styles.modelSelect}
                                value={aiSettings.model ?? ''}
                                onChange={handleModelChange}
                            >
                                {ALL_MODELS.map(m => (
                                    <option key={m.id} value={m.id}>{m.name}</option>
                                ))}
                            </select>
                        </div>
                        <div style={{ ...styles.indicator, background: isApiReady ? '#10b981' : '#4b5563' }} title={isApiReady ? 'API key set' : 'No API key'} />
                        <button style={styles.setupBtn} onClick={() => setShowSetup(v => !v)}>Set Up</button>
                        <button style={styles.customLLMBtn} onClick={() => setShowInstructions(true)}>
                            <Settings2 size={12} style={{ marginRight: 4 }} />
                            Custom LLM instructions
                        </button>
                    </div>

                    {/* Setup panel */}
                    {showSetup && selectedModel && (
                        <div style={styles.setupPanel}>
                            <div style={styles.setupHeader}>
                                <span style={{ color: '#fbbf24', fontWeight: 700, fontSize: 13 }}>Set up {selectedModel.name}</span>
                                <button style={styles.closeBtn} onClick={() => setShowSetup(false)}><X size={14} /></button>
                            </div>
                            <p style={styles.setupDesc}>{selectedModel.setupInstructions.description}</p>
                            <div style={{ marginBottom: 10 }}>
                                {selectedModel.setupInstructions.steps.map((s, i) => (
                                    <div key={i} style={styles.setupStep}>
                                        <span style={styles.stepNum}>{i + 1}.</span>
                                        <span style={{ color: '#ccc', fontSize: 12 }}>
                                            {s.text}{s.link && <> <a href={s.link} target="_blank" rel="noopener noreferrer" style={{ color: '#60a5fa' }}>{s.linkText}</a></>}
                                        </span>
                                    </div>
                                ))}
                            </div>
                            <input
                                style={styles.apiKeyInput}
                                type="password"
                                placeholder="Paste API key here..."
                                value={aiSettings.apiKey ?? ''}
                                onChange={e => {
                                    const updated = { ...aiSettings, apiKey: e.target.value };
                                    setAiSettings(updated);
                                    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
                                    setIsApiReady(e.target.value.trim().length > 5);
                                }}
                            />
                        </div>
                    )}

                    {/* Text area for AI */}
                    <div style={styles.textAreaWrapper}>
                        <textarea
                            style={styles.textArea}
                            value={text}
                            onChange={e => setText(e.target.value)}
                            onKeyDown={e => {
                                if (e.key === 'Enter' && !e.shiftKey) {
                                    e.preventDefault();
                                    handleGenerate();
                                }
                                // Shift+Enter: default behavior (newline)
                            }}
                            placeholder="Paste sentences or paragraphs here... e.g., 'Hitler, chancellor of Germany invaded poland in 1939.'"
                            rows={3}
                        />
                    </div>

                    {/* Generate button */}
                    <button
                        style={{ ...styles.generateBtn, opacity: isGenerating ? 0.6 : 1 }}
                        onClick={handleGenerate}
                        disabled={isGenerating}
                    >
                        <Sparkles size={14} style={{ marginRight: 8 }} />
                        {isGenerating ? 'Generating...' : 'Generate Cards from Text'}
                    </button>

                    {statusMsg && <div style={styles.status}>{statusMsg}</div>}

                    {/* ── Always-visible manual card entry ── */}
                    <div style={styles.divider} />

                    <div style={styles.sectionLabel}>FRONT SIDE</div>
                    <div style={styles.cardFieldRow}>
                        <input
                            style={styles.cardField}
                            value={manualFront}
                            onChange={e => setManualFront(e.target.value)}
                            onKeyDown={e => {
                                if (e.key === 'Enter') handleAdd();
                            }}
                            placeholder="Front of the card (e.g. concept or question)"
                        />
                        <ImagePickerBox 
                            watchText={manualFrontWikiKeyword || manualFront} 
                            initialImageUrl={manualFrontImage}
                            onImageChange={setManualFrontImage}
                            onWikiTitleChange={setManualFrontWikiTitle}
                        />
                    </div>

                    <div style={styles.sectionLabel}>BACK SIDE</div>
                    <div style={styles.cardFieldRow}>
                        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 6 }}>
                            <input
                                style={styles.cardField}
                                value={manualBack}
                                onChange={e => setManualBack(e.target.value)}
                                onKeyDown={e => {
                                    if (e.key === 'Enter') handleAdd();
                                }}
                                placeholder="Time (e.g 1827)"
                            />
                            <input
                                style={styles.cardField}
                                value={manualLocation}
                                onChange={e => setManualLocation(e.target.value)}
                                onKeyDown={e => {
                                    if (e.key === 'Enter') handleAdd();
                                }}
                                placeholder="Location"
                            />
                            <textarea
                                style={{ ...styles.cardField, resize: 'vertical' }}
                                value={manualNotes}
                                onChange={e => setManualNotes(e.target.value)}
                                rows={2}
                                placeholder="Back notes, explanations, or additional details..."
                            />
                        </div>
                        <ImagePickerBox 
                            watchText={manualBackWikiKeyword || manualNotes} 
                            initialImageUrl={manualBackImage}
                            onImageChange={setManualBackImage}
                            onWikiTitleChange={setManualBackWikiTitle}
                        />
                    </div>

                    {/* Card navigation (only shown when cycling through AI generated cards) */}
                    {generatedCards.length > 0 && (
                        <div style={styles.navContainer}>
                            <button 
                                style={{ ...styles.navBtn, opacity: editIndex <= 0 ? 0.3 : 1 }} 
                                onClick={handlePrevious}
                                disabled={editIndex <= 0}
                            >
                                <ChevronLeft size={20} color="#ef4444" />
                            </button>
                            
                            <div style={styles.cardCounter}>
                                Card {editIndex + 1} of {generatedCards.length}
                            </div>

                            <button 
                                style={{ ...styles.navBtn, opacity: editIndex >= generatedCards.length - 1 ? 0.3 : 1 }} 
                                onClick={handleNext}
                                disabled={editIndex >= generatedCards.length - 1}
                            >
                                <ChevronRight size={20} color="#ef4444" />
                            </button>
                        </div>
                    )}

                    {/* Action buttons */}
                    <div style={styles.actionRow}>
                        <button style={styles.cancelBtn} onClick={handleDeleteCard}>
                            {generatedCards.length > 0 ? 'Delete' : 'Cancel'}
                        </button>
                        {generatedCards.length > 1 && (
                            <button 
                                style={{ ...styles.addBtn, background: '#1c2d1c', border: '1px solid #22c55e', color: '#22c55e' }} 
                                onClick={handleAddAll}
                                disabled={isGenerating}
                            >
                                Add All ({generatedCards.length})
                            </button>
                        )}
                        <button style={styles.addBtn} onClick={handleAdd}>Add</button>
                    </div>
                </div>
            </div>

            {showInstructions && (
                <LLMInstructionsModal
                    open={showInstructions}
                    onClose={() => setShowInstructions(false)}
                    instructions={aiSettings.customInstructions ?? ''}
                    onSave={(newInstructions: string) => {
                        const updated = { ...aiSettings, customInstructions: newInstructions };
                        setAiSettings(updated);
                        localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
                        setShowInstructions(false);
                    }}
                />
            )}
        </>
    );
};

const styles: Record<string, React.CSSProperties> = {
    overlay: {
        position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
        backgroundColor: 'rgba(0,0,0,0.6)',
        zIndex: 700,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
    },
    modal: {
        background: '#1c1c1e',
        border: '1px solid rgba(255,255,255,0.08)',
        borderRadius: 14,
        padding: '18px 20px',
        width: 420,
        maxWidth: '95vw',
        maxHeight: '90vh',
        overflowY: 'auto',
        boxShadow: '0 30px 60px rgba(0,0,0,0.6)',
        color: '#f5f5f7',
        fontFamily: 'system-ui, sans-serif',
    },
    header: {
        display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14,
    },
    title: {
        fontSize: 18, fontWeight: 800, flex: 1, color: '#f5f5f7',
    },
    editLevelsBtn: {
        background: 'rgba(255,255,255,0.04)',
        border: '1px solid #b48600',
        color: '#fcd34d',
        borderRadius: 8, padding: '4px 12px',
        fontSize: 12, fontWeight: 700, cursor: 'pointer',
    },
    closeBtn: {
        background: 'transparent', border: 'none',
        color: 'rgba(255,255,255,0.5)', cursor: 'pointer',
        display: 'flex', alignItems: 'center',
    },
    aiRow: {
        display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10,
    },
    aiLabel: {
        display: 'flex', alignItems: 'center', flex: 1,
    },
    infoBtn: {
        background: '#b48600',
        border: 'none', borderRadius: 8,
        color: '#fff', fontSize: 11, fontWeight: 700,
        padding: '5px 10px', cursor: 'pointer',
        display: 'flex', alignItems: 'center',
    },
    tagBtn: {
        background: 'rgba(255,255,255,0.04)',
        border: '1px solid rgba(255,255,255,0.12)',
        color: '#f5f5f7', borderRadius: 8,
        fontSize: 11, fontWeight: 600,
        padding: '5px 10px', cursor: 'pointer',
    },
    modelRow: {
        display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14, flexWrap: 'wrap',
    },
    modelLabel: {
        fontSize: 13, color: 'rgba(255,255,255,0.6)', fontWeight: 500,
    },
    selectWrapper: {
        background: '#2a2a2d',
        border: '1px solid rgba(255,255,255,0.1)',
        borderRadius: 8, overflow: 'hidden',
    },
    modelSelect: {
        background: 'transparent', border: 'none',
        color: '#f5f5f7', fontSize: 12, fontWeight: 600,
        padding: '5px 10px', cursor: 'pointer', outline: 'none',
    },
    indicator: {
        width: 8, height: 8, borderRadius: '50%',
    },
    setupBtn: {
        background: '#1d4ed8',
        border: 'none', borderRadius: 8,
        color: '#fff', fontSize: 12, fontWeight: 700,
        padding: '5px 12px', cursor: 'pointer',
    },
    customLLMBtn: {
        background: '#b48600',
        border: 'none', borderRadius: 8,
        color: '#fff', fontSize: 11, fontWeight: 700,
        padding: '5px 10px', cursor: 'pointer',
        display: 'flex', alignItems: 'center',
    },
    setupPanel: {
        background: '#232325',
        border: '1px solid rgba(255,255,255,0.08)',
        borderRadius: 10, padding: '14px',
        marginBottom: 14,
    },
    setupHeader: {
        display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8,
    },
    setupDesc: {
        color: '#aaa', fontSize: 12, marginBottom: 10,
    },
    setupStep: {
        display: 'flex', gap: 6, marginBottom: 6,
    },
    stepNum: {
        color: '#fbbf24', fontSize: 12, fontWeight: 700, minWidth: 16,
    },
    apiKeyInput: {
        width: '100%', boxSizing: 'border-box',
        background: '#1a1a1c',
        border: '1px solid rgba(255,255,255,0.12)',
        borderRadius: 8, padding: '8px 12px',
        color: '#f5f5f7', fontSize: 13, outline: 'none',
        marginTop: 10,
    },
    textAreaWrapper: {
        border: '1px solid rgba(255,255,255,0.1)',
        borderRadius: 10, overflow: 'hidden', marginBottom: 12,
    },
    textArea: {
        width: '100%', boxSizing: 'border-box',
        background: '#232325',
        border: 'none', outline: 'none',
        color: '#f5f5f7', fontSize: 13,
        padding: '12px', resize: 'vertical',
        fontFamily: 'system-ui, sans-serif',
    },
    generateBtn: {
        width: '100%',
        background: '#1c2d1c',
        border: '1px solid #22c55e',
        color: '#22c55e',
        borderRadius: 10, padding: '10px',
        fontSize: 13, fontWeight: 700, cursor: 'pointer',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        transition: 'all 0.2s',
    },
    status: {
        textAlign: 'center', fontSize: 12,
        color: 'rgba(255,255,255,0.5)', marginTop: 8,
    },
    divider: {
        height: 1, background: 'rgba(255,255,255,0.07)', margin: '14px 0',
    },
    sectionLabel: {
        fontSize: 11, fontWeight: 800,
        color: 'rgba(255,255,255,0.35)',
        letterSpacing: '0.08em', marginBottom: 6,
    },
    cardFieldRow: {
        display: 'flex', gap: 10, marginBottom: 12, alignItems: 'flex-start',
    },
    cardField: {
        flex: 1, width: '100%', boxSizing: 'border-box',
        background: '#2a2a2d',
        border: '1px solid rgba(255,255,255,0.08)',
        borderRadius: 8, padding: '8px 10px',
        color: '#f5f5f7', fontSize: 12, outline: 'none',
        fontFamily: 'system-ui, sans-serif',
    },

    cardCounter: {
        textAlign: 'center', fontSize: 12,
        color: 'rgba(255,255,255,0.4)', marginBottom: 10,
    },
    actionRow: {
        display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 4,
    },
    cancelBtn: {
        background: 'rgba(255,255,255,0.05)',
        border: '1px solid rgba(255,255,255,0.1)',
        color: '#f5f5f7', borderRadius: 8,
        padding: '8px 20px', fontSize: 13, fontWeight: 600, cursor: 'pointer',
    },
    addBtn: {
        background: '#b48600',
        border: 'none', borderRadius: 8,
        color: '#fff', padding: '8px 24px',
        fontSize: 13, fontWeight: 700, cursor: 'pointer',
    },
    navContainer: {
        display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 20, marginBottom: 10,
    },
    navBtn: {
        background: 'transparent', border: 'none', cursor: 'pointer', padding: 4,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
    },
};

export default AddCardModal;
