/**
 * Guaranti Memori - Content Script
 * Injected into every page. Listens for Enter key when text is selected.
 * Sends the selected text to the background service worker for AI processing.
 */

(function () {
    'use strict';

    // Avoid double-injection
    if (window.__guaranTimemoriLoaded) return;
    window.__guaranTimemoriLoaded = true;

    // ── Toast UI ──────────────────────────────────────────────────────────
    let toastEl = null;

    function showToast(message, isError = false, duration = 3000) {
        if (toastEl) toastEl.remove();

        toastEl = document.createElement('div');
        toastEl.id = 'guaranti-memori-toast';
        toastEl.textContent = message;
        Object.assign(toastEl.style, {
            position: 'fixed',
            bottom: '32px',
            right: '32px',
            zIndex: '2147483647',
            padding: '14px 24px',
            borderRadius: '12px',
            fontSize: '14px',
            fontWeight: '600',
            fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
            color: '#fff',
            background: isError ? '#ef4444' : '#10b981',
            boxShadow: '0 10px 30px rgba(0,0,0,0.3)',
            transition: 'opacity 0.3s ease, transform 0.3s ease',
            opacity: '0',
            transform: 'translateY(10px)',
            pointerEvents: 'none',
        });

        document.body.appendChild(toastEl);

        // Animate in
        requestAnimationFrame(() => {
            toastEl.style.opacity = '1';
            toastEl.style.transform = 'translateY(0)';
        });

        if (duration > 0) {
            setTimeout(() => {
                if (toastEl) {
                    toastEl.style.opacity = '0';
                    toastEl.style.transform = 'translateY(10px)';
                    setTimeout(() => { if (toastEl) toastEl.remove(); toastEl = null; }, 300);
                }
            }, duration);
        }
    }

    // ── SpacedLoci page detection: auto-sync AI settings ──────────────────

    function isSpacedLociPage() {
        // Detect SpacedLoci dev server or production deployment
        return document.title.includes('SpacedLoci') ||
            window.location.href.includes('localhost:5173') ||
            window.location.href.includes('spacedloci');
    }

    function syncSettingsFromApp() {
        if (!isSpacedLociPage()) return;
        try {
            const raw = localStorage.getItem('SPACEDLOCI_AI_SETTINGS');
            if (raw) {
                const settings = JSON.parse(raw);
                chrome.storage.local.set({
                    aiSettings: settings,
                    appOrigin: window.location.origin
                });
                console.log('[Guaranti Memori] Synced AI settings from SpacedLoci');
            }

            // Also sync existing levels for proper card generation
            const levelsRaw = localStorage.getItem('spacedloci:levels');
            if (levelsRaw) {
                chrome.storage.local.set({ existingLevels: JSON.parse(levelsRaw) });
            }
        } catch (e) {
            console.warn('[Guaranti Memori] Failed to sync settings', e);
        }
    }

    // Auto-sync on page load if we're on SpacedLoci
    syncSettingsFromApp();

    // Watch for localStorage changes on SpacedLoci page
    if (isSpacedLociPage()) {
        // Intercept localStorage.setItem to catch real-time settings updates
        const originalSetItem = localStorage.setItem.bind(localStorage);
        localStorage.setItem = function (key, value) {
            originalSetItem(key, value);
            if (key === 'SPACEDLOCI_AI_SETTINGS') {
                try {
                    chrome.storage.local.set({
                        aiSettings: JSON.parse(value),
                        appOrigin: window.location.origin
                    });
                } catch (e) { /* ignore */ }
            }
            if (key === 'spacedloci:levels') {
                try {
                    chrome.storage.local.set({ existingLevels: JSON.parse(value) });
                } catch (e) { /* ignore */ }
            }
        };

        // Check for queued cards immediately on load
        chrome.storage.local.get('cardQueue', (data) => {
            const queue = data.cardQueue || [];
            if (queue.length > 0) {
                console.log(`[Guaranti Memori] Importing ${queue.length} queued card batches`);
                window.postMessage({ type: 'SPACEDLOCI_IMPORT_CARDS', cards: queue }, '*');
                chrome.storage.local.set({ cardQueue: [] });
            }
        });

        // Listen for new cards added while SpacedLoci tab is already open
        chrome.storage.onChanged.addListener((changes, area) => {
            if (area === 'local' && changes.cardQueue) {
                const newQueue = changes.cardQueue.newValue || [];
                if (newQueue.length > 0) {
                    console.log(`[Guaranti Memori] Importing new card batches from extension`);
                    window.postMessage({ type: 'SPACEDLOCI_IMPORT_CARDS', cards: newQueue }, '*');
                    chrome.storage.local.set({ cardQueue: [] });
                }
            }
        });
    }

    // ── Main: text selection + Enter ──────────────────────────────────────

    document.addEventListener('keydown', (e) => {
        // Only trigger on Enter, not inside text inputs/textareas
        if (e.key !== 'Enter') return;

        const activeEl = document.activeElement;
        const tag = activeEl ? activeEl.tagName.toLowerCase() : '';
        if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
        if (activeEl && activeEl.isContentEditable) return;

        const selection = window.getSelection();
        const text = selection ? selection.toString().trim() : '';
        if (!text || text.length < 5) return; // Must have meaningful selection

        e.preventDefault();
        e.stopPropagation();

        showToast('⏳ Generating flashcards...', false, 0);

        chrome.runtime.sendMessage(
            { type: 'GENERATE_CARDS', text: text },
            (response) => {
                if (chrome.runtime.lastError) {
                    showToast('❌ Extension error: ' + chrome.runtime.lastError.message, true);
                    return;
                }
                if (response && response.success) {
                    const count = response.cardCount || 0;
                    showToast(`✅ Created ${count} flashcard${count !== 1 ? 's' : ''}!`, false);
                    window.getSelection()?.removeAllRanges();
                } else {
                    showToast('❌ ' + (response?.error || 'Unknown error'), true);
                }
            }
        );
    }, true); // Use capture phase so we get it before other handlers

})();
