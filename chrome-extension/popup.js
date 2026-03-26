/**
 * Guaranti Memori - Popup Script
 * Shows extension status and provides a sync button.
 */

document.addEventListener('DOMContentLoaded', () => {
    refreshStatus();

    document.getElementById('syncBtn').addEventListener('click', async () => {
        // Try to find a SpacedLoci tab and read its localStorage
        const tabs = await chrome.tabs.query({});
        const spacedLociTab = tabs.find(t =>
            t.url && (
                t.url.includes('localhost:5173') ||
                t.url.includes('spacedloci')
            )
        );

        if (!spacedLociTab) {
            document.getElementById('statusLabel').textContent = 'SpacedLoci tab not found!';
            document.getElementById('statusDot').className = 'dot red';
            return;
        }

        try {
            const results = await chrome.scripting.executeScript({
                target: { tabId: spacedLociTab.id },
                func: () => {
                    return {
                        aiSettings: localStorage.getItem('SPACEDLOCI_AI_SETTINGS'),
                        levels: localStorage.getItem('spacedloci:levels'),
                        appOrigin: window.location.origin,
                    };
                }
            });

            const data = results[0]?.result;
            if (data?.aiSettings) {
                await chrome.storage.local.set({
                    aiSettings: JSON.parse(data.aiSettings),
                    existingLevels: data.levels ? JSON.parse(data.levels) : [],
                    appOrigin: data.appOrigin || 'https://spacedloci.app',
                });
                refreshStatus();
            } else {
                document.getElementById('statusLabel').textContent = 'No AI settings found in SpacedLoci';
                document.getElementById('statusDot').className = 'dot red';
            }
        } catch (err) {
            document.getElementById('statusLabel').textContent = 'Sync failed: ' + err.message;
            document.getElementById('statusDot').className = 'dot red';
        }
    });
});

function refreshStatus() {
    chrome.runtime.sendMessage({ type: 'GET_STATUS' }, (response) => {
        if (!response) return;

        const dot = document.getElementById('statusDot');
        const label = document.getElementById('statusLabel');
        const modelEl = document.getElementById('modelName');
        const queueEl = document.getElementById('queueInfo');

        if (response.hasSettings) {
            dot.className = 'dot green';
            label.textContent = 'Ready';
        } else {
            dot.className = 'dot red';
            label.textContent = 'Not configured';
        }

        // Show a friendly model name
        modelEl.textContent = response.model || 'Unknown';

        const q = response.queuedBatches || 0;
        queueEl.textContent = q > 0
            ? `📦 ${q} batch${q > 1 ? 'es' : ''} of cards queued (will import on next SpacedLoci load)`
            : '✅ No queued cards — all synced!';
    });
}
