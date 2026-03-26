/**
 * Guaranti Memori - Background Service Worker
 * Handles AI API calls and card queuing.
 * Replicates the logic from SpacedLoci's ai.ts using raw fetch (no npm deps).
 */

// ── Prompt (identical to SpacedLoci's ai.ts) ────────────────────────────

const DEFAULT_PROMPT = `You are an expert hierarchical knowledge extractor.
Your goal is to parse the user's free text and break it down into perfectly ordered hierarchical flashcards.

Rules for Hierarchy conceptual depth (from top-level/largest to bottom-level/smallest):
1. Time: Decade > Year > Month > Day
2. Place: Earth > Continent > Country > State > City
3. Entities: People / Animals
4. Anatomy: Body Systems > Organs > Tissues
5. Medicine/Science: Diseases > Signs > Investigations > Symptoms

Instructions:
1. Identify all facts in the text.
2. Map them to levels ordered STRICTLY by conceptual size (largest concept at the top [index 0], smallest concept at the bottom).
3. Try to map facts to the "Existing Levels" provided below if they conceptually match. If they match, use the Existing Level name EXACTLY.
4. Provide a specific "imageSearchKeyword" for each item that will yield a highly accurate photo (e.g., for "1939", suggest "1939 World War II map").
5. Your output MUST be a valid JSON object containing a "cards" array.

Example Output format:
{
  "cards": [
    {"level": "Time", "value": "1939", "imageSearchKeyword": "1939 World War II map"},
    {"level": "Country", "value": "Poland", "imageSearchKeyword": "Poland map"},
    {"level": "Title/Role", "value": "Chancellor of Germany", "imageSearchKeyword": "Chancellor of Germany symbol"},
    {"level": "Person", "value": "Hitler", "imageSearchKeyword": "Adolf Hitler"}
  ]
}

Existing Levels context:
`;

// ── Dynamic Request Header Spoofing ──────────────────────────────────────

async function spoofOriginHeader(appOrigin) {
    if (!appOrigin || !appOrigin.startsWith('http')) return;

    await chrome.declarativeNetRequest.updateDynamicRules({
        removeRuleIds: [1],
        addRules: [{
            id: 1,
            priority: 1,
            action: {
                type: 'modifyHeaders',
                requestHeaders: [
                    { header: 'Origin', operation: 'set', value: appOrigin },
                    { header: 'Referer', operation: 'set', value: appOrigin }
                ]
            },
            condition: {
                urlFilter: '*',
                resourceTypes: ['xmlhttprequest']
            }
        }]
    });
}

// ── AI API call ─────────────────────────────────────────────────────────

async function generateCards(text, aiSettings, existingLevels) {
    const levelsContext = existingLevels && existingLevels.length > 0
        ? existingLevels.map(l => `- Level ${l.level}: ${l.name}`).join('\n')
        : 'None yet.';

    const userInstructions = aiSettings.customInstructions?.trim()
        ? `\n\nUSER'S CUSTOM FLASHCARD GENERATION INSTRUCTIONS:\n${aiSettings.customInstructions.trim()}`
        : '';

    const fullPrompt = `${DEFAULT_PROMPT}\n${levelsContext}${userInstructions}\n\nInput Text: "${text}"\nOutput JSON strictly matching the { "cards": [...] } format:`;

    let responseText = '';

    if (aiSettings.provider === 'gemini') {
        // Google Gemini API (direct REST, no SDK needed)
        const model = aiSettings.model || 'gemini-2.5-flash';
        // Strip the "google/" prefix if present
        const modelName = model.replace('google/', '');
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${aiSettings.apiKey}`;

        const res = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                contents: [{ parts: [{ text: fullPrompt }] }],
                generationConfig: { responseMimeType: 'application/json' }
            })
        });

        if (!res.ok) {
            const err = await res.text();
            throw new Error(`Gemini API error (${res.status}): ${err}`);
        }

        const data = await res.json();
        responseText = data.candidates?.[0]?.content?.parts?.[0]?.text || '';

    } else {
        // OpenAI-compatible API (OpenAI, OpenRouter, Ollama/custom)
        let baseUrl = 'https://api.openai.com/v1';
        if (aiSettings.provider === 'openrouter') {
            baseUrl = 'https://openrouter.ai/api/v1';
        } else if (aiSettings.provider === 'custom' && aiSettings.baseUrl) {
            baseUrl = aiSettings.baseUrl;
        }

        const model = aiSettings.model ||
            (aiSettings.provider === 'openrouter' ? 'google/gemini-2.0-flash-lite-preview-02-05:free' : 'gpt-4o-mini');

        const headers = {
            'Content-Type': 'application/json',
        };

        // Only add Authorization header for non-local models (Ollama doesn't need it)
        if (aiSettings.apiKey && aiSettings.provider !== 'custom') {
            headers['Authorization'] = `Bearer ${aiSettings.apiKey}`;
        }

        if (aiSettings.provider === 'openrouter') {
            headers['HTTP-Referer'] = aiSettings._appOrigin || 'https://spacedloci.app';
            headers['X-Title'] = 'SpacedLoci';
        }

        const body = {
            model: model,
            messages: [{ role: 'user', content: fullPrompt }],
            temperature: 0.2,
        };

        // Add response_format for providers that support it
        if (aiSettings.provider !== 'openrouter' && aiSettings.provider !== 'custom') {
            body.response_format = { type: 'json_object' };
        }

        const res = await fetch(`${baseUrl}/chat/completions`, {
            method: 'POST',
            headers,
            body: JSON.stringify(body)
        });

        if (!res.ok) {
            const err = await res.text();
            throw new Error(`API error (${res.status}): ${err}`);
        }

        const data = await res.json();
        responseText = data.choices?.[0]?.message?.content || '{ "cards": [] }';
    }

    // Clean up response
    let cleanText = responseText.trim();
    if (cleanText.startsWith('```json')) {
        cleanText = cleanText.replace(/```json/g, '').replace(/```/g, '').trim();
    }
    if (cleanText.startsWith('```')) {
        cleanText = cleanText.replace(/```/g, '').trim();
    }

    const parsed = JSON.parse(cleanText);
    if (parsed.cards && Array.isArray(parsed.cards)) {
        return parsed.cards;
    }

    throw new Error("AI did not return the expected { cards: [] } JSON format.");
}

// ── Card queue management ───────────────────────────────────────────────

async function queueCards(cards, existingLevels) {
    // Read existing queue
    const data = await chrome.storage.local.get('cardQueue');
    const queue = data.cardQueue || [];

    // Convert AI cards to the CardLevelInput format SpacedLoci expects
    const newEntries = cards.map((c, idx) => {
        const match = existingLevels?.find(l =>
            l.name.toLowerCase() === c.level.toLowerCase()
        );
        return {
            levelNumber: match ? match.level : (idx + 1), // Assign sequential number based on hierarchy depth
            levelName: c.level,
            content: c.value,
            isNewLevel: !match,
            existingLevel: match ? match.level : undefined,
            wikiSearchTerm: c.imageSearchKeyword,
        };
    });

    queue.push({
        id: `ext_${Date.now()}`,
        cards: newEntries,
        createdAt: Date.now(),
    });

    await chrome.storage.local.set({ cardQueue: queue });
    return newEntries.length;
}

// ── Message handler ─────────────────────────────────────────────────────

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    if (msg.type === 'GENERATE_CARDS') {
        handleGenerateCards(msg.text)
            .then(result => sendResponse(result))
            .catch(err => sendResponse({ success: false, error: err.message }));
        return true; // Keep channel open for async response
    }

    if (msg.type === 'GET_STATUS') {
        chrome.storage.local.get(['aiSettings', 'cardQueue'], (data) => {
            sendResponse({
                hasSettings: !!data.aiSettings?.apiKey || data.aiSettings?.provider === 'custom',
                model: data.aiSettings?.model || 'Not configured',
                provider: data.aiSettings?.provider || 'unknown',
                queuedBatches: (data.cardQueue || []).length,
            });
        });
        return true;
    }

    if (msg.type === 'CLEAR_QUEUE') {
        chrome.storage.local.set({ cardQueue: [] }, () => {
            sendResponse({ success: true });
        });
        return true;
    }
});

async function handleGenerateCards(text) {
    // Get settings
    const data = await chrome.storage.local.get(['aiSettings', 'existingLevels', 'appOrigin']);
    const aiSettings = data.aiSettings;
    const existingLevels = data.existingLevels || [];

    if (!aiSettings) {
        return {
            success: false,
            error: 'No AI settings configured. Open SpacedLoci to sync your model settings.'
        };
    }

    // Attach appOrigin for OpenRouter referer
    aiSettings._appOrigin = data.appOrigin;

    // Spoof origin so Ollama/OpenRouter accept the request from the extension
    await spoofOriginHeader(data.appOrigin);

    // For local models (Ollama), we don't need an API key
    if (aiSettings.provider !== 'custom' && !aiSettings.apiKey) {
        return {
            success: false,
            error: 'No API key configured. Open SpacedLoci and set up your AI model.'
        };
    }

    try {
        const cards = await generateCards(text, aiSettings, existingLevels);
        const cardCount = await queueCards(cards, existingLevels);
        return { success: true, cardCount };
    } catch (err) {
        return { success: false, error: err.message };
    }
}
