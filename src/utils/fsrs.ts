import { FSRS, createEmptyCard, Card, State } from 'ts-fsrs';

export const fsrsEngine = new FSRS({});

export function generateNewCard(): Card {
    return createEmptyCard();
}

/**
 * Anki-like: a card is "due now" if it's overdue, or if it's New/Learning/Relearning
 */
export const isCardDueNow = (card: Card, now: Date = new Date()): boolean => {
    if (
        card.state === State.New ||
        card.state === State.Learning ||
        card.state === State.Relearning
    ) {
        return true;
    }
    return card.due.getTime() <= now.getTime();
};

export const previewIntervals = (card: Card) => {
    const options = fsrsEngine.repeat(card, new Date());
    return {
        again: formatInterval(options[1].card.scheduled_days),
        hard: formatInterval(options[2].card.scheduled_days),
        good: formatInterval(options[3].card.scheduled_days),
        easy: formatInterval(options[4].card.scheduled_days),
    };
};

const formatInterval = (days: number): string => {
    if (days <= 0) return '<1m';
    if (days === 1) return '1d';
    if (days < 30) return `${days}d`;

    const months = Math.round(days / 30);
    if (months < 12) return `${months}mo`;

    const years = Math.round(days / 365);
    return `${years}y`;
};
