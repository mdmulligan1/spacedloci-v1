async function fetchNIHExpansion(query: string): Promise<string | null> {
    try {
        const url = `https://clinicaltables.nlm.nih.gov/api/conditions/v3/search?terms=${encodeURIComponent(query)}&df=primary_name`;
        const res = await fetch(url);
        const data = await res.json();
        if (data && data[3] && data[3].length > 0 && data[3][0] && data[3][0].length > 0) {
            return data[3][0][0];
        }
    } catch (err) {
        console.warn("Failed to hit NIH API", err);
    }
    return null;
}

async function performWikiSearch(query: string, offset: number = 0): Promise<{ imageUrl: string | null; pageTitle: string | null }> {
    const encodedQuery = encodeURIComponent(query);
    let url = `https://en.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodedQuery}&gsrlimit=1&prop=pageimages&pithumbsize=256&format=json&origin=*`;
    if (offset > 0) {
        url += `&gsroffset=${offset}`;
    }
    try {
        const res = await fetch(url);
        const data = await res.json();
        const pages = data.query?.pages;
        if (!pages) return { imageUrl: null, pageTitle: null };

        const pageId = Object.keys(pages)[0];
        const page = pages[pageId];
        return {
            imageUrl: page?.thumbnail?.source || null,
            pageTitle: page?.title || null
        };
    } catch (err) {
        console.warn("Wiki search failed", err);
        return { imageUrl: null, pageTitle: null };
    }
}

export const fetchWikipediaImage = async (query: string, offset?: number): Promise<{ imageUrl: string | null; pageTitle: string | null }> => {
    if (!query.trim()) return { imageUrl: null, pageTitle: null };

    try {
        const isAcronym = query === query.toUpperCase() && query.length <= 5 && query.length > 1 && !/\s/.test(query);

        // 1. If it's an acronym, try to expand it to a medical term first
        if (isAcronym) {
            const expansion = await fetchNIHExpansion(query);
            if (expansion) {
                const res = await performWikiSearch(expansion, offset);
                if (res.imageUrl) return res;
            }
        }

        // 2. Standard Wikipedia Search
        const directRes = await performWikiSearch(query, offset);
        if (directRes.imageUrl) return directRes;

        // 3. Fallback to NIH semantic expansion
        if (!isAcronym) {
            const expansion = await fetchNIHExpansion(query);
            if (expansion && expansion.toLowerCase() !== query.toLowerCase()) {
                const fallbackRes = await performWikiSearch(expansion, offset);
                if (fallbackRes.imageUrl) return fallbackRes;
            }
        }

        return { imageUrl: null, pageTitle: null };
    } catch (err) {
        console.error("Failed to fetch image for", query, err);
        return { imageUrl: null, pageTitle: null };
    }
};
