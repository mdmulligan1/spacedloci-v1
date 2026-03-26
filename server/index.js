import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import rateLimit from 'express-rate-limit';
import fetch from 'node-fetch';

dotenv.config();

const app = express();
const PORT = 3001;

// Budget Guardrail: Rate Limiting (100 searches per minute)
const limiter = rateLimit({
    windowMs: 60 * 1000, // 1 minute
    max: 100, // limit each IP to 100 requests per windowMs
    message: { error: 'Too many requests. Please slow down to protect our API quotas.' }
});

app.use(cors());
app.use(express.json());
app.use('/api', limiter);

// Internal State for Billing Alerts (Mock)
let totalRequests = 0;
const BILLING_THRESHOLD = 1000; // Mock threshold for $1.00 alert

const checkBilling = () => {
    totalRequests++;
    if (totalRequests === BILLING_THRESHOLD) {
        console.warn('⚠️ BILLING ALERT: Estimated project cost has exceeded $1.00 based on request volume.');
    }
};

/**
 * Image Search API Proxy
 * Handles Unsplash, Pixabay, and Wikipedia.
 */
app.get('/api/search', async (req, res) => {
    const { q, source, offset = 0 } = req.query;
    
    if (!q) return res.status(400).json({ error: 'Query is required' });

    // Mock App Check / Security
    const appCheckToken = req.headers['x-app-check-token'];
    if (!appCheckToken && process.env.NODE_ENV === 'production') {
        return res.status(403).json({ error: 'Unauthorized: App Check token missing.' });
    }

    checkBilling();

    try {
        if (source === 'unsplash') {
            const key = process.env.VITE_UNSPLASH_ACCESS_KEY;
            // Vibe Settings: orientation=landscape, content_filter=high
            const url = `https://api.unsplash.com/search/photos?query=${encodeURIComponent(q)}&per_page=5&orientation=landscape&content_filter=high&client_id=${key}`;
            const response = await fetch(url);
            const data = await response.json();
            return res.json({ results: data.results?.map(r => r.urls.regular) || [] });

        } else if (source === 'pixabay') {
            const key = process.env.VITE_PIXABAY_API_KEY;
            // Vibe Settings: editors_choice=true, orientation=horizontal
            const url = `https://pixabay.com/api/?key=${key}&q=${encodeURIComponent(q)}&image_type=photo&orientation=horizontal&editors_choice=true&per_page=5`;
            const response = await fetch(url);
            const data = await response.json();
            return res.json({ results: data.hits?.map(h => h.webformatURL) || [] });

        } else {
            // Wikipedia (Default)
            const url = `https://en.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(q)}&gsrlimit=1&gsroffset=${offset}&prop=pageimages&pithumbsize=512&format=json&origin=*`;
            const response = await fetch(url);
            const data = await response.json();
            const pages = data.query?.pages;
            if (!pages) return res.json({ results: [] });
            const pageId = Object.keys(pages)[0];
            const img = pages[pageId]?.thumbnail?.source;
            return res.json({ results: img ? [img] : [] });
        }
    } catch (err) {
        console.error('Proxy Error:', err);
        res.status(500).json({ error: 'Failed to fetch from upstream API' });
    }
});

app.listen(PORT, () => {
    console.log(`🚀 Secure Proxy Server running on http://localhost:${PORT}`);
    console.log(`🛡️ Rate limiting active: 100 req/min`);
});
