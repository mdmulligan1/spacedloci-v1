open -e .cursor/rules/ai-positioning.md
```

Press Enter.

TextEdit will open. **Copy ALL of this text** and paste it:
```
# Ankation - AI & Semantic Positioning Rules

## Core Principle
Semantic proximity = Geometric proximity in 3D space.
Cards with similar meanings lie close together in vector space.

## Embedding Pipeline
1. User adds card with front + back
2. Extract key concepts from front text
3. Generate OpenAI embedding (text-embedding-3-small, 1536D)
4. Search existing cards using cosine similarity
5. Calculate 3D position using UMAP + hierarchy rules
6. Store embedding + position in Supabase

## Position Calculation Algorithm
Input: front_text, back_items[], existing_cards[]
Output: position [x, y, z], hierarchy_level

Step 1: Generate embedding
embedding = await openai.embeddings.create({
  model: 'text-embedding-3-small',
  input: front_text
})

Step 2: Find similar cards
similarities = existing_cards.map(card => ({
  card,
  score: cosineSimilarity(embedding, card.embedding)
})).sort((a,b) => b.score - a.score)

Step 3: Determine hierarchy level
top_match = similarities[0]
if (top_match.score > 0.85) {
  // Very similar - probably duplicate or sibling
  hierarchy_level = top_match.card.hierarchy_level
} else if (top_match.score > 0.65) {
  // Related - same category level
  hierarchy_level = top_match.card.hierarchy_level
} else {
  // New category - create at root or one level down
  hierarchy_level = Math.min(top_match.card.hierarchy_level + 1, 0)
}

Step 4: Calculate X/Y using UMAP
all_embeddings = [...existing_cards.map(c => c.embedding), embedding]
umap = new UMAP({ nComponents: 2, nNeighbors: 15, minDist: 0.1 })
projected_2d = umap.fit(all_embeddings)
[x, y] = projected_2d[projected_2d.length - 1]

x = x * 10 + (Math.random() - 0.5) * 0.3
y = y * 10 + (Math.random() - 0.5) * 0.3

Step 5: Calculate Z (hierarchy depth)
z = hierarchy_level * 5 + (Math.random() - 0.5) * 0.2

Return: { position: [x, y, z], hierarchy_level }

## Duplicate Detection
Before creating new card, check for duplicates:
- If similarity > 0.85 → Ask user "Card similar to '{existing.front}' exists. Add as child?"
- If user confirms → Add new back items as children of existing card
- Never auto-create duplicates

## Parent-Child Relationships
Example: "Vaginal bleeding DDx" → ["Miscarriage", "Period", "Ectropion", ...]

When adding card:
1. Front becomes parent node at hierarchy_level N
2. Each back item becomes child node at hierarchy_level N+1
3. Children positioned radially around parent (circle pattern)
4. Draw connection lines between parent and all children

If back item matches existing card (similarity > 0.85):
- Don't create new node
- Create edge from new parent to existing card
- Update existing card's parent_ids[] array

## Error Handling
- If OpenAI API fails → Use random position, queue for retry
- If UMAP fails → Use simple PCA fallback
- If no existing cards → Place at origin [0, 0, 0]
- Always validate embeddings are 1536D before storing