import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import ThreeCanvas from './src/components/3d/ThreeCanvas';
import { ReviewBar } from './src/components/ui';
import {
  ReviewRating,
  SessionCard,
  createSessionCards,
  formatDueMessage,
  getAnkiLikeQueue,
  isCardDueNow,
  previewIntervals,
  submitCardRating,
} from './src/services/fsrs/FSRSManager';
import {
  deserializeTopics,
  loadProgress,
  saveProgress,
} from './src/services/storage/ProgressStorage';

interface ParentTopic {
  name: string;
  children: string[];
  schedulerCard: SessionCard;
}

const TOPICS: Omit<ParentTopic, 'schedulerCard'>[] = [
  {
    name: 'Pneumonia',
    children: ['Cough', 'Sputum', 'Shortness of breath', 'CXR', 'Elevated WCC', 'Co-amoxiclav'],
  },
  {
    name: 'T2DM',
    children: ['Polydipsia', 'Polyuria', 'Polyphagia', 'HbA1c', 'OGTT', 'Insulin'],
  },
  {
    name: 'MI',
    children: ['Chest pain', 'Nausea', 'Sweating', 'Troponin', 'BNP', 'Angioplasty'],
  },
];

export default function App() {
  const [currentLevel, setCurrentLevel] = useState<number>(1);
  const [returnToLevel1Signal, setReturnToLevel1Signal] = useState(0);
  const [activeParentName, setActiveParentName] = useState<string | null>(null);
  const [topics, setTopics] = useState<ParentTopic[]>(() => {
    const cards = createSessionCards(TOPICS.map((topic) => topic.name));
    return TOPICS.map((topic, index) => ({
      ...topic,
      schedulerCard: cards[index],
    }));
  });
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    loadProgress().then((stored) => {
      if (stored?.length) {
        setTopics(deserializeTopics(stored, TOPICS));
      }
      setIsLoading(false);
    });
  }, []);

  useEffect(() => {
    if (!isLoading) {
      saveProgress(topics);
    }
  }, [topics, isLoading]);

  const now = useMemo(() => new Date(), [topics]);

  const queuedTopics = useMemo((): ParentTopic[] => {
    const queueSource = topics.map((topic) => ({
      sessionCard: topic.schedulerCard,
      meta: topic,
    }));
    return getAnkiLikeQueue(queueSource, now).map((item) => item.meta);
  }, [now, topics]);

  const nextDueTopic = useMemo(() => {
    if (!queuedTopics.length) return null;
    return queuedTopics[0];
  }, [queuedTopics]);

  const dueNowTopic = useMemo(() => {
    return (
      queuedTopics.find((topic) =>
        isCardDueNow(topic.schedulerCard.fsrsCard, now)
      ) ?? null
    );
  }, [now, queuedTopics]);

  const dueNowCount = useMemo(() => {
    if (!topics.length) return 0;
    return topics.filter((topic) =>
      isCardDueNow(topic.schedulerCard.fsrsCard, now)
    ).length;
  }, [now, topics]);

  const isDoneForToday = useMemo(() => {
    if (dueNowCount > 0) return false;
    if (!nextDueTopic) return false;
    const diffMs =
      nextDueTopic.schedulerCard.fsrsCard.due.getTime() - now.getTime();
    return diffMs >= 24 * 60 * 60 * 1000;
  }, [dueNowCount, nextDueTopic, now]);

  const activeTopic = useMemo(
    () => topics.find((topic) => topic.name === activeParentName) ?? null,
    [activeParentName, topics]
  );

  const intervals = useMemo(() => {
    if (!activeTopic) return null;
    return previewIntervals(activeTopic.schedulerCard.fsrsCard);
  }, [activeTopic]);

  const queuePreview = useMemo(() => {
    return queuedTopics.slice(0, 3).map((topic) => {
      return `${topic.name} (${formatDueMessage(topic.schedulerCard.fsrsCard.due, now)})`;
    });
  }, [now, queuedTopics]);

  const handleLevelChange = (level: number) => {
    if (level === -1) return;
    setCurrentLevel(level);
  };

  const handleParentSelect = (parentName: string) => {
    if (!dueNowTopic || parentName !== dueNowTopic.name) return;
    setActiveParentName(parentName);
  };

  const handleRate = (rating: ReviewRating) => {
    if (!activeParentName) return;

    setTopics((prev) =>
      prev.map((topic) => {
        if (topic.name !== activeParentName) return topic;
        const result = submitCardRating(topic.schedulerCard, rating);
        return {
          ...topic,
          schedulerCard: result.updatedCard,
        };
      })
    );

    setActiveParentName(null);
    setReturnToLevel1Signal((value) => value + 1);
  };

  if (isLoading) {
    return (
      <View style={[styles.container, styles.loadingContainer]}>
        <ActivityIndicator size="large" color="#388E3C" />
        <Text style={styles.loadingText}>Loading progress…</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ThreeCanvas 
        key="three-canvas-stable"
        onLevelChange={handleLevelChange}
        onParentSelect={handleParentSelect}
        dueParentName={dueNowTopic?.name}
        returnToLevel1Signal={returnToLevel1Signal}
      />
      {currentLevel === 1 && isDoneForToday && (
        <View style={styles.promptContainer}>
          <Text style={styles.promptTitle}>Session complete</Text>
          <Text style={styles.promptText}>Cards are done for today</Text>
          <Text style={styles.progressText}>
            Come back tomorrow to review next cards.
          </Text>
          <Text style={styles.queueText}>
            Next due:{' '}
            {nextDueTopic
              ? `${nextDueTopic.name} (${formatDueMessage(nextDueTopic.schedulerCard.fsrsCard.due, now)})`
              : 'None'}
          </Text>
        </View>
      )}
      {currentLevel === 1 && !isDoneForToday && nextDueTopic && (
        <View style={styles.promptContainer}>
          <Text style={styles.promptTitle}>Next card due</Text>
          <Text style={styles.promptText}>{nextDueTopic.name}</Text>
          <Text style={styles.progressText}>
            {formatDueMessage(nextDueTopic.schedulerCard.fsrsCard.due, now)} •
            Due now {dueNowCount}/{topics.length}
          </Text>
          <Text style={styles.queueText}>Queue: {queuePreview.join(' → ')}</Text>
        </View>
      )}
      {currentLevel === 2 && activeTopic && (
        <View style={styles.promptContainer}>
          <Text style={styles.promptTitle}>{activeTopic.name}</Text>
          <Text style={styles.promptText}>How well did you recall this topic?</Text>
          <Text style={styles.progressText}>Rate to schedule next due (FSRS)</Text>
        </View>
      )}
      <ReviewBar
        visible={currentLevel === 2 && !!activeTopic}
        onRate={handleRate}
        intervals={intervals}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F5F7',
  },
  loadingContainer: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: '#6b7280',
  },
  promptContainer: {
    position: 'absolute',
    top: 24,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  promptTitle: {
    fontSize: 12,
    fontWeight: '600',
    color: '#5f6b7a',
    marginBottom: 4,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  promptText: {
    fontSize: 24,
    fontWeight: '700',
    color: '#1f2937',
  },
  progressText: {
    marginTop: 6,
    fontSize: 12,
    color: '#6b7280',
    fontWeight: '600',
  },
  queueText: {
    marginTop: 6,
    fontSize: 11,
    color: '#7b8794',
    fontWeight: '500',
  },
});
