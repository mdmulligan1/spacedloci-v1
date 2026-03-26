import { GoogleGenerativeAI } from '@google/generative-ai';
import OpenAI from 'openai';

export type AIProvider = 'gemini' | 'openai' | 'openrouter' | 'custom';

export interface AISettings {
    provider: AIProvider;
    apiKey: string;
    baseUrl?: string;
    model?: string;
    customInstructions?: string;
}

export interface AIGeneratedCard {
    frontText: string;
    backText?: string;
    timeInput?: string;
    locationInput?: string;
    notes?: string;
    frontWikiKeyword: string; // Shared keyword for the front image
    backWikiKeyword: string;  // Fact-specific keyword for the back image
    imageSearchKeyword: string; // Legacy field, kept for compatibility
    sentenceId?: string;
    frontImage?: string | null;
    backImage?: string | null;
    frontWikiTitle?: string | null;
    backWikiTitle?: string | null;
}

const DEFAULT_PROMPT = `You are a flashcard generator. Your ONLY job is to convert the user's input text into structured flashcard JSON using the "One Card Per Fact" strategy. Optimize for speed and conciseness.

GENERATION STRATEGY:
1. Extract ALL unique facts from the input text.
2. Identify the specific TIME (year/date) and LOCATION (place) from the text.
3. For EVERY unique fact identified, create a separate card object.
4. Each card must have a unique question (frontText) about that specific fact.
5. All cards in the generated set must have the EXACT SAME back-side content (timeInput, locationInput, and notes).

CARD STRUCTURE RULES:
1. FRONT (frontText): A concise question about ONE specific fact from the input.
2. TIME (timeInput): Extract the year/date verbatim. Leave as "" if no time is mentioned.
3. LOCATION (locationInput): Extract the physical place verbatim. Leave as "" if no location is mentioned.
4. NOTES (notes): A comprehensive bulleted list of ALL facts found in the text. 
   - Clean ALL filler words (e.g. "is a", "owned by", "licensed to").
   - Strip fluff for maximum speed-reading.
   - Every card in the set must have the IDENTICAL notes list.
5. FRONT IMAGE (frontWikiKeyword): A shared searchable noun for the whole batch (e.g., "Radio station").
6. BACK IMAGE (backWikiKeyword): A targeted searchable noun specific to the fact being tested (e.g., "University of Montana logo").
7. NO HALLUCINATIONS: Every word must come from the input. Never add outside facts.
8. SENTENCE GROUPING (sentenceId): Use a unique ID (e.g. "s1") to group all cards from the same input sentence.

Output ONLY valid JSON:
{
  "cards": [
    {
      "frontText": "<question about fact 1>",
      "timeInput": "<shared date or \"\">",
      "locationInput": "<shared place or \"\">",
      "notes": "- <fact 1>\n- <fact 2>\n- <fact 3>",
      "frontWikiKeyword": "<shared noun>",
      "backWikiKeyword": "<fact 1 specific noun>",
      "sentenceId": "s1"
    },
    {
      "frontText": "<question about fact 2>",
      "timeInput": "<shared date or \"\">",
      "locationInput": "<shared place or \"\">",
      "notes": "- <fact 1>\n- <fact 2>\n- <fact 3>",
      "frontWikiKeyword": "<shared noun>",
      "backWikiKeyword": "<fact 2 specific noun>",
      "sentenceId": "s1"
    }
  ]
}

EXAMPLE:
Input: "KDWG (90.9 FM) is a radio station licensed to serve Dillon, Montana. Owned by The University of Montana."
Output:
{
  "cards": [
    {
      "frontText": "What is the frequency of KDWG?",
      "timeInput": "",
      "locationInput": "Dillon, Montana",
      "notes": "- 90.9 FM\n- Radio station\n- Owned by University of Montana",
      "frontWikiKeyword": "Radio station",
      "backWikiKeyword": "FM broadcasting",
      "sentenceId": "s1"
    },
    {
      "frontText": "Who owns KDWG?",
      "timeInput": "",
      "locationInput": "Dillon, Montana",
      "notes": "- 90.9 FM\n- Radio station\n- Owned by University of Montana",
      "frontWikiKeyword": "Radio station",
      "backWikiKeyword": "University of Montana",
      "sentenceId": "s1"
    }
  ]
}
`;


export async function* streamCardsFromText(
    text: string,
    existingLevels: any[],
    settings: AISettings
): AsyncGenerator<AIGeneratedCard> {
    const systemPrompt = DEFAULT_PROMPT;
    const userInstructionsContext = settings.customInstructions?.trim()
        ? `\n\nUSER'S CUSTOM STYLE OVERRIDES:\n${settings.customInstructions.trim()}`
        : '';
    const userPrompt = `Input Text: "${text}"\n${userInstructionsContext}\n\nCRITICAL: Output JSON strictly matching the { "cards": [...] } format.`;

    let buffer = '';
    const yieldedIndices = new Set<number>();

    const extractAndYield = function* (fullText: string) {
        // Find the start of the cards array
        const cardsStart = fullText.indexOf('"cards"');
        if (cardsStart === -1) return;

        // Extract objects between { } within the [ ] array
        const arrayStart = fullText.indexOf('[', cardsStart);
        if (arrayStart === -1) return;

        let depth = 0;
        let objStart = -1;
        
        for (let i = arrayStart; i < fullText.length; i++) {
            if (fullText[i] === '{') {
                if (depth === 0) objStart = i;
                depth++;
            } else if (fullText[i] === '}') {
                depth--;
                if (depth === 0 && objStart !== -1) {
                    const objText = fullText.substring(objStart, i + 1);
                    if (!yieldedIndices.has(objStart)) {
                        try {
                            const parsed = JSON.parse(objText);
                            const normalized = normalizeCard(parsed);
                            if (normalized.frontText) {
                                yield normalized;
                                yieldedIndices.add(objStart);
                            }
                        } catch (e) {
                            // Incomplete or invalid JSON object yet
                        }
                    }
                }
            }
        }
    };

    if (settings.provider === 'gemini') {
        const genAI = new GoogleGenerativeAI(settings.apiKey);
        const model = genAI.getGenerativeModel({
            model: settings.model || 'gemini-1.5-flash',
            systemInstruction: systemPrompt,
            generationConfig: { responseMimeType: 'application/json' }
        });
        const result = await model.generateContentStream(userPrompt);
        for await (const chunk of result.stream) {
            buffer += chunk.text();
            yield* extractAndYield(buffer);
        }
    } else {
        const client = new OpenAI({
            apiKey: settings.apiKey,
            baseURL: settings.provider === 'openrouter' ? 'https://openrouter.ai/api/v1' : (settings.baseUrl || undefined),
            dangerouslyAllowBrowser: true,
            defaultHeaders: settings.provider === 'openrouter' ? {
                "HTTP-Referer": window.location.origin,
                "X-Title": "SpacedLoci",
            } : undefined
        });

        const stream = await client.chat.completions.create({
            model: settings.model || (settings.provider === 'openrouter' ? 'google/gemini-2.0-flash-lite-preview-02-05:free' : 'gpt-4o-mini'),
            messages: [
                { role: 'system', content: systemPrompt },
                { role: 'user', content: userPrompt }
            ],
            temperature: 0.2,
            stream: true,
            response_format: settings.provider === 'openrouter' ? undefined : { type: "json_object" }
        });

        for await (const chunk of stream) {
            const content = chunk.choices[0]?.delta?.content || '';
            buffer += content;
            yield* extractAndYield(buffer);
        }
    }
}

function normalizeCard(c: any): AIGeneratedCard {
    return {
        frontText: (c.frontText || c.content || c.value || c.FrontText || '').toString(),
        backText: '',
        timeInput: (c.timeInput || c.TimeInput || '').toString(),
        locationInput: (c.locationInput || c.LocationInput || '').toString(),
        notes: (c.notes || c.Notes || '').toString(),
        frontWikiKeyword: (c.frontWikiKeyword || c.imageSearchKeyword || '').toString(),
        backWikiKeyword: (c.backWikiKeyword || '').toString(),
        imageSearchKeyword: (c.imageSearchKeyword || c.frontWikiKeyword || '').toString(),
        sentenceId: (c.sentenceId || c.SentenceId || '').toString()
    };
}

export async function generateCardsFromText(
    text: string,
    existingLevels: any[],
    settings: AISettings
): Promise<AIGeneratedCard[]> {
    const cards: AIGeneratedCard[] = [];
    for await (const card of streamCardsFromText(text, existingLevels, settings)) {
        cards.push(card);
    }
    return cards;
}

/**
 * Adaptive Learning: Updates custom instructions based on a user manual action.
 * It appends a concise one-line rule to the "Updates:" section of the text.
 */
export async function adaptInstructionsFromAction(
    observation: string,
    currentInstructions: string,
    settings: AISettings
): Promise<string> {

    const systemPrompt = `You are a meta-instruction generator for a flashcard AI.
TASK:
1. Infer the general rule or preference the user is demonstrating based on their action.
2. Formulate a concise, one-line instruction.
3. DO NOT repeat existing rules.
4. Output ONLY the new one-line instruction.`;

    const userPrompt = `The user just made a manual correction to an AI-generated flashcard.
OBSERVATION: "${observation}"

Current Custom Instructions:
${currentInstructions}

New instruction to add to 'Updates:' section:`;

    let newRule = '';

    if (settings.provider === 'gemini') {
        const genAI = new GoogleGenerativeAI(settings.apiKey);
        const model = genAI.getGenerativeModel({
            model: settings.model || 'gemini-2.5-flash',
            systemInstruction: systemPrompt
        });
        const result = await model.generateContent(userPrompt);
        newRule = result.response.text().trim();
    } else {
        const client = new OpenAI({
            apiKey: settings.apiKey,
            baseURL: settings.provider === 'openrouter' ? 'https://openrouter.ai/api/v1' : (settings.baseUrl || undefined),
            dangerouslyAllowBrowser: true,
            defaultHeaders: settings.provider === 'openrouter' ? {
                "HTTP-Referer": window.location.origin,
                "X-Title": "SpacedLoci",
            } : undefined
        });

        const response = await client.chat.completions.create({
            model: settings.model || (settings.provider === 'openrouter' ? 'google/gemini-2.0-flash-lite-preview-02-05:free' : 'gpt-4o-mini'),
            messages: [
                { role: 'system', content: systemPrompt },
                { role: 'user', content: userPrompt }
            ],
            temperature: 0.1,
        });

        newRule = response.choices[0]?.message?.content?.trim() || '';
    }

    newRule = newRule.replace(/^["']|["']$/g, '');

    let updatedInstructions = currentInstructions.trim();
    if (!updatedInstructions.includes('Updates:')) {
        updatedInstructions += '\n\nUpdates:';
    }

    const safeInstructions = (updatedInstructions || "").toLowerCase();
    const safeRule = (newRule || "").toLowerCase();

    if (safeRule && !safeInstructions.includes(safeRule)) {
        updatedInstructions += `\n- ${newRule}`;
    }

    return updatedInstructions;
}