# Ankation - FSRS Spaced Repetition Rules

## Library
Use ts-fsrs package (FSRS-6 algorithm)

## Card States
- New: Never reviewed
- Learning: First few reviews
- Review: Graduated to long-term intervals
- Relearning: Failed after graduating

## Review Flow
1. Show card front (question)
2. User attempts recall
3. Show card back (answer = child nodes)
4. User rates difficulty: Again / Hard / Good / Easy
5. FSRS calculates next review date + new state
6. Update card in database
7. Zoom back to overview, find next due card

## Rating Buttons
- Again (<1m): Complete failure, restart learning
- Hard (<10m): Difficult but eventually recalled
- Good (2d): Normal difficulty, good recall
- Easy (4d): Effortless recall

Intervals shown are approximate - actual intervals calculated by FSRS.

## Scheduling Priority
When multiple cards due:
1. Cards in "Learning" state (prioritize new learning)
2. Cards overdue by most days
3. Cards with highest difficulty rating
4. Random tiebreaker

## Daily Limits
- New cards per day: 20 (configurable)
- Review cards per day: 200 (configurable)
- If limit reached, show completion screen

## FSRS Parameters (FSRS-6)
- request_retention: 0.9 (90% target retention)
- maximum_interval: 36500 (100 years)
- enable_fuzz: true (interval randomization)
- enable_short_term: true (same-day review formula)

## Review Session State
Track current session:
- deckId
- dueCards array
- currentIndex
- reviewedToday count
- newToday count

Session methods:
- nextCard(): Returns next card or null
- submitRating(rating): Updates card and advances
- skipCard(): Moves to next without rating
- endSession(): Returns stats (cards reviewed, time, next due date)