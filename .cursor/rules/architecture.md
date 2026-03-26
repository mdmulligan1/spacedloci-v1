# Ankation - Architecture Rules

## Project Overview
Medical spaced repetition app combining Anki + Method of Loci in 3D hierarchical space.
Semantic proximity = geometric proximity in vector space.

## Tech Stack (NON-NEGOTIABLE)
- React Native + Expo (iOS/Android/Web from single codebase)
- Three.js via @react-three/fiber + @react-three/drei for 3D
- Supabase (auth, postgres database, vector embeddings, edge functions)
- OpenAI text-embedding-3-small (1536D embeddings)
- ts-fsrs for FSRS-6 algorithm
- Zustand for state management
- react-native-google-mobile-ads for monetization

## File Structure
/src
  /components
    /3d (CardNode, ThreeScene, CameraController)
    /ui (Buttons, Badges, Modal)
  /services
    /ai (SemanticPositioner, OpenAIService)
    /fsrs (FSRSManager, ScheduleCalculator)
    /supabase (SupabaseClient, CardRepository)
  /screens
    /DeckOverview
    /ReviewSession
    /AddCard
  /utils
    /math (cosineSimilarity, vectorUtils)
    /graph (CardGraph, hierarchyUtils)
  /types (Card.ts, Deck.ts, FSRSState.ts)
  /hooks (useCards, useFSRS, useSemanticPosition)

## Code Standards
- TypeScript strict mode enabled
- Functional components with hooks only
- Named exports (no default exports except screens)
- Max 250 lines per file - split if longe

cat .cursor/rules/architecture.md


cat .cursor/rules/architecture.md
cat .cursor/rules/architecture.md
