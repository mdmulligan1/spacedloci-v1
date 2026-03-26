import React, { useEffect, useState, useRef } from 'react';
import type { ReadingItem } from '../../store/readingListStore';
import { X, Loader2 } from 'lucide-react';
import { Document, Page, pdfjs } from 'react-pdf';
import * as epubjs from 'epubjs';
import DOMPurify from 'dompurify';
import { Readability } from '@mozilla/readability';
import { generateCardsFromText } from '../../utils/ai';
import { useAppStore } from '../../store/store';

// Required for react-pdf worker
pdfjs.GlobalWorkerOptions.workerSrc = `//cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjs.version}/pdf.worker.min.js`;

interface ReaderModalProps {
    open: boolean;
    item: ReadingItem | null;
    onClose: () => void;
}

const ReaderModal: React.FC<ReaderModalProps> = ({ open, item, onClose }) => {
    const [contentHtml, setContentHtml] = useState<string>('');
    const [isLoading, setIsLoading] = useState(false);
    const [numPages, setNumPages] = useState<number | null>(null);
    const [pageNumber, setPageNumber] = useState(1);
    const [isGenerating, setIsGenerating] = useState(false);
    const [toastMessage, setToastMessage] = useState<string | null>(null);

    const epubContainerRef = useRef<HTMLDivElement>(null);
    const epubRenditionRef = useRef<any>(null);

    const levels = useAppStore((s: any) => s.levels);
    const addCard = useAppStore((s: any) => s.addCard);

    useEffect(() => {
        if (!open || !item) {
            setContentHtml('');
            setNumPages(null);
            setPageNumber(1);
            if (epubRenditionRef.current) {
                epubRenditionRef.current.destroy();
                epubRenditionRef.current = null;
            }
            return;
        }

        const fetchContent = async () => {
            setIsLoading(true);
            try {
                if (item.type === 'url') {
                    // Try multiple CORS proxies as fallback
                    const proxies = [
                        `https://corsproxy.io/?${encodeURIComponent(item.urlOrData)}`,
                        `https://api.allorigins.win/raw?url=${encodeURIComponent(item.urlOrData)}`,
                    ];

                    let htmlText = '';
                    let fetched = false;

                    for (const proxyUrl of proxies) {
                        try {
                            const res = await fetch(proxyUrl);
                            if (res.ok) {
                                htmlText = await res.text();
                                fetched = true;
                                break;
                            }
                        } catch {
                            continue;
                        }
                    }

                    if (!fetched) {
                        setContentHtml(`<div style="text-align:center;padding:60px 20px;"><p style="font-size:18px;margin-bottom:16px;">Could not load this page due to access restrictions.</p><a href="${item.urlOrData}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:12px 24px;background:#3b82f6;color:#fff;border-radius:8px;text-decoration:none;font-weight:600;">Open in new tab ↗</a></div>`);
                        setIsLoading(false);
                        return;
                    }

                    // Parse the HTML
                    const parser = new DOMParser();
                    const doc = parser.parseFromString(htmlText, 'text/html');

                    // Extract readable content using Readability
                    const reader = new Readability(doc);
                    const article = reader.parse();

                    if (article && article.content && article.textContent && article.textContent.trim().length > 100) {
                        const cleanHtml = DOMPurify.sanitize(article.content);
                        setContentHtml(`<h1>${DOMPurify.sanitize(article.title || '')}</h1>${cleanHtml}`);
                    } else {
                        // Content too short or couldn't be extracted - likely a CAPTCHA/block page
                        setContentHtml(`<div style="text-align:center;padding:60px 20px;"><p style="font-size:18px;margin-bottom:16px;">Could not extract readable content from this page. The site may require authentication or have CAPTCHA protection.</p><a href="${item.urlOrData}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:12px 24px;background:#3b82f6;color:#fff;border-radius:8px;text-decoration:none;font-weight:600;">Open in new tab ↗</a></div>`);
                    }
                } else if (item.type === 'epub') {
                    // ePub rendering is handled in the DOM directly below via epub.js
                    setTimeout(() => {
                        if (epubContainerRef.current) {
                            const book = epubjs.default(item.urlOrData);
                            const rendition = book.renderTo(epubContainerRef.current, {
                                width: '100%',
                                height: '100%',
                                spread: 'none'
                            });
                            rendition.display();
                            epubRenditionRef.current = rendition;

                            // Hook into iframe selection for epub
                            rendition.on('selected', (cfiRange: string, contents: any) => {
                                rendition.book.getRange(cfiRange).then((range: Range) => {
                                    const text = range.toString();
                                    handleHighlightedText(text);
                                });
                            });
                        }
                    }, 100);
                }
            } catch (err) {
                console.error("Failed to load content", err);
                setContentHtml('<p>Error loading content. Please check your connection or the URL.</p>');
            } finally {
                setIsLoading(false);
            }
        };

        fetchContent();
    }, [open, item]);

    // Helper: expand a selection range to cover the full sentence(s) it overlaps
    const expandToSentence = (range: Range): string => {
        // Get the text of the common ancestor container
        const container = range.commonAncestorContainer;
        const contextNode = container.nodeType === Node.TEXT_NODE ? container.parentElement : container as HTMLElement;
        if (!contextNode) return range.toString().trim();

        const fullText = contextNode.innerText || contextNode.textContent || '';
        const selected = range.toString().trim();
        if (!selected) return '';

        // Split into sentences (split on ., !, ?) 
        const sentences = fullText.match(/[^.!?]+[.!?]*/g) || [fullText];

        // Find all sentences that overlap with the selected text
        const overlapping: string[] = [];
        const selLower = selected.toLowerCase();
        for (const s of sentences) {
            const trimmed = s.trim();
            if (!trimmed) continue;
            // Include sentence if any part of selection appears in it
            if (fullText.toLowerCase().indexOf(selLower) >= 0) {
                // precise check: does this sentence contain any portion of the selection?
                const sentStart = fullText.indexOf(trimmed);
                const sentEnd = sentStart + trimmed.length;
                const selStart = fullText.toLowerCase().indexOf(selLower);
                const selEnd = selStart + selLower.length;
                if (sentStart <= selEnd && sentEnd >= selStart) {
                    overlapping.push(trimmed);
                }
            }
        }

        return overlapping.length > 0 ? overlapping.join(' ') : selected;
    };

    // Handle text selection via mouseup (fires even when cursor leaves viewport)
    useEffect(() => {
        const handleMouseUp = () => {
            if (!open) return;
            // Small delay to allow selection to settle after mouseup
            setTimeout(() => {
                const selection = window.getSelection();
                if (selection && selection.rangeCount > 0) {
                    const raw = selection.toString().trim();
                    if (raw && raw.length > 3) {
                        try {
                            const range = selection.getRangeAt(0);
                            const expanded = expandToSentence(range);
                            if (expanded && expanded.length > 3) {
                                handleHighlightedText(expanded);
                                selection.removeAllRanges();
                            }
                        } catch {
                            handleHighlightedText(raw);
                            selection.removeAllRanges();
                        }
                    }
                }
            }, 80);
        };

        // Also handle Enter key as alternative trigger
        const handleGlobalKeyDown = (e: KeyboardEvent) => {
            if (open && e.key === 'Enter') {
                const selection = window.getSelection();
                if (selection && selection.toString().trim()) {
                    handleHighlightedText(selection.toString().trim());
                    selection.removeAllRanges();
                }
            }
        };

        document.addEventListener('mouseup', handleMouseUp);
        window.addEventListener('keydown', handleGlobalKeyDown);
        return () => {
            document.removeEventListener('mouseup', handleMouseUp);
            window.removeEventListener('keydown', handleGlobalKeyDown);
        };
    }, [open, levels]);


    const handleHighlightedText = async (text: string) => {
        if (!text || isGenerating) return;
        setIsGenerating(true);
        setToastMessage('Generating flashcards...');

        try {
            // Retrieve AI settings — must match key used by AddCardModal ('SPACEDLOCI_AI_SETTINGS')
            const aiSettingsStr = localStorage.getItem('SPACEDLOCI_AI_SETTINGS');
            const aiSettings = aiSettingsStr ? JSON.parse(aiSettingsStr) : {
                provider: 'openrouter',
                apiKey: '',
            };

            if (!aiSettings.apiKey) {
                setToastMessage('Please configure your AI API key in the settings first.');
                setIsGenerating(false);
                setTimeout(() => setToastMessage(null), 3000);
                return;
            }

            const cards = await generateCardsFromText(text, levels, aiSettings);

            // Auto-commit the returned flashcards sequentially to the store
            const levelInputs = cards.map((c: any) => {
                // Try to match level by name intuitively or assign dynamically
                const existingLevel = levels.find((l: any) => l.name.toLowerCase() === c.level.toLowerCase());
                return {
                    levelNumber: existingLevel ? existingLevel.level : (levels.length + 1),
                    levelName: c.level,
                    content: c.value,
                    isNewLevel: !existingLevel,
                    existingLevel: existingLevel?.level,
                    wikiSearchTerm: c.imageSearchKeyword
                };
            });

            // Note: addCard accepts one hierarchical string but we can adapt our array for it
            // For now, we join them into a hierarchical string: Parent,Child,Grandchild
            // AddCard expects content separated by semicolons for groups and commas for children at the level.
            // Since AI gives us a linear array [ConceptLayer1, ConceptLayer2, ConceptLayer3]
            // We need to call addCard per level, connecting them implicitly by order.

            await addCard(levelInputs);

            setToastMessage('Successfully created flashcards!');

            // Clear selection so we don't accidentally double-submit
            window.getSelection()?.removeAllRanges();

        } catch (error) {
            console.error("Failed to generate cards", error);
            setToastMessage((error as Error).message || 'Failed to generate flashcards.');
        } finally {
            setIsGenerating(false);
            setTimeout(() => setToastMessage(null), 3000);
        }
    };

    if (!open || !item) return null;

    return (
        <div style={styles.overlay}>
            <div style={styles.modal}>
                <div style={styles.header}>
                    <h2 style={styles.title}>{item.title || item.urlOrData}</h2>
                    <span style={styles.instruction}>Highlight text + Enter to create flashcard</span>
                    <button style={styles.closeButton} onClick={onClose}>
                        <X size={24} />
                    </button>
                </div>

                <div style={styles.contentContainer}>
                    {isLoading ? (
                        <div style={styles.loaderContainer}>
                            <Loader2 size={40} color="#b48600" className="animate-spin" />
                        </div>
                    ) : (
                        <>
                            {item.type === 'url' && (
                                <div
                                    style={styles.htmlContent}
                                    dangerouslySetInnerHTML={{ __html: contentHtml }}
                                />
                            )}

                            {item.type === 'pdf' && (
                                <div style={styles.pdfContainer}>
                                    <Document
                                        file={item.urlOrData}
                                        onLoadSuccess={({ numPages }) => setNumPages(numPages)}
                                        loading={<div style={styles.loaderContainer}><Loader2 size={40} className="animate-spin" /></div>}
                                    >
                                        <Page
                                            pageNumber={pageNumber}
                                            renderTextLayer={true}
                                            renderAnnotationLayer={false}
                                            width={Math.min(window.innerWidth * 0.8, 800)}
                                        />
                                    </Document>
                                    {numPages && (
                                        <div style={styles.pdfControls}>
                                            <button
                                                disabled={pageNumber <= 1}
                                                onClick={() => setPageNumber(p => p - 1)}
                                                style={styles.pdfBtn}
                                            >
                                                Prev
                                            </button>
                                            <span style={styles.pdfPageText}>
                                                Page {pageNumber} of {numPages}
                                            </span>
                                            <button
                                                disabled={pageNumber >= numPages}
                                                onClick={() => setPageNumber(p => p + 1)}
                                                style={styles.pdfBtn}
                                            >
                                                Next
                                            </button>
                                        </div>
                                    )}
                                </div>
                            )}

                            {item.type === 'epub' && (
                                <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column' }}>
                                    <div ref={epubContainerRef} style={styles.epubContent} />
                                    <div style={styles.pdfControls}>
                                        <button onClick={() => epubRenditionRef.current?.prev()} style={styles.pdfBtn}>Prev</button>
                                        <button onClick={() => epubRenditionRef.current?.next()} style={styles.pdfBtn}>Next</button>
                                    </div>
                                </div>
                            )}
                        </>
                    )}
                </div>

                {toastMessage && (
                    <div style={styles.toast}>
                        {isGenerating && <Loader2 size={16} className="animate-spin" style={{ marginRight: 8 }} />}
                        {toastMessage}
                    </div>
                )}
            </div>
        </div>
    );
};

// Simple global CSS animation injection for the spinner
const styleSheet = document.createElement("style");
styleSheet.innerText = `
  @keyframes spin { 100% { transform: rotate(360deg); } }
  .animate-spin { animation: spin 1s linear infinite; }
`;
document.head.appendChild(styleSheet);


const styles: Record<string, React.CSSProperties> = {
    overlay: {
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: '#0d0d0d', // Match main background
        zIndex: 1000,
        display: 'flex',
        flexDirection: 'column',
    },
    modal: {
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        background: '#1a1a1c',
    },
    header: {
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: '16px 24px',
        borderBottom: '1px solid rgba(255, 255, 255, 0.05)',
        background: '#0d0d0d',
    },
    title: {
        margin: 0,
        color: '#f5f5f7',
        fontSize: 16,
        fontWeight: 600,
        maxWidth: '50%',
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        whiteSpace: 'nowrap',
    },
    instruction: {
        color: '#10b981',
        fontSize: 14,
        fontWeight: 500,
    },
    closeButton: {
        background: 'transparent',
        border: 'none',
        color: 'rgba(255, 255, 255, 0.6)',
        cursor: 'pointer',
    },
    contentContainer: {
        flex: 1,
        overflowY: 'auto',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        background: '#fcfcfc', // Light background for reading
        position: 'relative'
    },
    loaderContainer: {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        flex: 1,
        width: '100%',
        height: '100%',
    },
    htmlContent: {
        width: '100%',
        maxWidth: '800px',
        margin: '0 auto',
        padding: '40px 20px',
        color: '#1a1a1a',
        fontFamily: 'serif',
        fontSize: '18px',
        lineHeight: 1.6,
        wordWrap: 'break-word',
    },
    pdfContainer: {
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        padding: '24px 0',
        width: '100%',
    },
    pdfControls: {
        display: 'flex',
        alignItems: 'center',
        gap: '16px',
        marginTop: '16px',
        marginBottom: '24px',
        background: '#232325',
        padding: '8px 16px',
        borderRadius: '8px',
    },
    pdfBtn: {
        background: '#333',
        color: '#fff',
        border: 'none',
        padding: '6px 16px',
        borderRadius: '4px',
        cursor: 'pointer',
    },
    pdfPageText: {
        color: '#f5f5f7',
        fontSize: '14px',
    },
    epubContent: {
        flex: 1,
        width: '100%',
        maxWidth: '800px',
        margin: '0 auto',
        padding: '20px',
    },
    toast: {
        position: 'absolute',
        bottom: 40,
        left: '50%',
        transform: 'translateX(-50%)',
        background: '#10b981',
        color: '#fff',
        padding: '12px 24px',
        borderRadius: '30px',
        fontSize: '14px',
        fontWeight: 600,
        display: 'flex',
        alignItems: 'center',
        boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.3)',
        zIndex: 1010,
    }
};

export default ReaderModal;
