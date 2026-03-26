import React, { useEffect, useState } from 'react';
import MapLibreGlobeCanvas from './components/3d/MapLibreGlobeCanvas';
import SemanticCanvas from './components/3d/SemanticCanvas';

import TimelineHUD from './components/ui/TimelineHUD';
import TopNavBar from './components/ui/TopNavBar';
import ReadingListModal from './components/ui/ReadingListModal';
import AddLinkModal from './components/ui/AddLinkModal';
import AddCardModal from './components/ui/AddCardModal';
import BrowseModal from './components/ui/BrowseModal';
import LandingScreen from './components/ui/LandingScreen';
import NotesMode from './components/notes/NotesMode';
import ReviewOverlay from './components/ui/ReviewOverlay';
import { useAppStore } from './store/store';
import { State } from 'ts-fsrs';
import { isCardDueNow } from './utils/fsrs';

const App: React.FC = () => {
    const appMode = useAppStore(s => s.appMode);
    const setAppMode = useAppStore(s => s.setAppMode);
    const fetchMapData = useAppStore(s => s.fetchMapData);
    const reviewState = useAppStore(s => s.reviewState);
    const cards = useAppStore(s => s.cards);
    const startReview = useAppStore(s => s.startReview);
    const exitReview = useAppStore(s => s.exitReview);

    const [isReadingListOpen, setIsReadingListOpen] = useState(false);
    const [isAddCardOpen, setIsAddCardOpen] = useState(false);
    const [isBrowseOpen, setIsBrowseOpen] = useState(false);

    // Initial load simulation 
    useEffect(() => {
        fetchMapData();
    }, [fetchMapData]);

    const activeCard = cards.find(c => c.id === reviewState.currentCardId);
    const now = new Date();

    const counts = {
        new: cards.filter(c => c.fsrsData.state === State.New).length,
        learning: cards.filter(c => c.fsrsData.state === State.Learning || c.fsrsData.state === State.Relearning).length,
        review: cards.filter(c => c.fsrsData.state === State.Review && isCardDueNow(c.fsrsData, now)).length,
    };

    // Navigation Handlers
    const handleGoHome = () => {
        exitReview();
        setAppMode('landing');
    };

    const handleGoNotes = () => {
        setAppMode('notes');
    };

    const handleStartReviewClick = () => {
        const dueCards = cards.filter(c => isCardDueNow(c.fsrsData));
        if (dueCards.length > 0) {
            startReview(dueCards[0].id);
        } else if (cards.length > 0) {
            // If no cards are due, maybe start with New cards?
            const newCards = cards.filter(c => c.fsrsData.state === State.New);
            if (newCards.length > 0) {
                startReview(newCards[0].id);
            } else {
                startReview(cards[0].id);
            }
        }
    };

    // 1. Landing Screen
    if (appMode === 'landing') {
        return (
            <LandingScreen 
                onEnterNotes={() => setAppMode('notes')}
                onEnterReview={() => {
                    setAppMode('review');
                    // Do NOT auto-start review — user must press Start Review
                }}
            />
        );
    }

    // 2. Notes Mode
    if (appMode === 'notes') {
        return (
            <NotesMode 
                onGoHome={() => setAppMode('landing')}
                onGoMap={() => {
                    exitReview(); // Clear any stale review state
                    setAppMode('review');
                    // Do NOT auto-start review — user must press Start Review
                }}
            />
        );
    }

    // 3. Flashcard/Review Mode (Split Screen)
    return (
        <div 
            className="w-full h-[100dvh] flex flex-col overflow-hidden bg-black text-white relative" 
        >
            {/* Top Navigation & Timeline */}
            <div className="w-full pt-4 px-4 flex-none z-20 flex flex-col gap-2">
                <TopNavBar 
                    onAddCards={() => setIsAddCardOpen(true)}
                    onStartReview={handleStartReviewClick}
                    onReadingList={() => setIsReadingListOpen(true)}
                    onBrowse={() => setIsBrowseOpen(true)}
                    onNotes={handleGoNotes}
                    onHome={handleGoHome}
                    cardCounts={counts}
                />
                <TimelineHUD />
            </div>

            {/* Split Screen Area */}
            <div className="flex-1 flex flex-col min-h-0">
                {/* Top Half: Geographic Globe */}
                <div className="flex-1 w-full relative">
                    <MapLibreGlobeCanvas />
                </div>

                {/* Bottom Half: Semantic Canvas */}
                <div className="flex-1 w-full relative z-0">
                    <SemanticCanvas />
                    <ReviewOverlay />
                </div>
            </div>

            {/* Modals */}
            <ReadingListModal 
                open={isReadingListOpen} 
                onClose={() => setIsReadingListOpen(false)}
                onOpenReader={() => { /* Handle opening reader if needed */ }}
            />
            <AddCardModal 
                open={isAddCardOpen} 
                onClose={() => setIsAddCardOpen(false)} 
            />
            <BrowseModal 
                open={isBrowseOpen} 
                onClose={() => setIsBrowseOpen(false)} 
            />
        </div>
    );
};

export default App;
