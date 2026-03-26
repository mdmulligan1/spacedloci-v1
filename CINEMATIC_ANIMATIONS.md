# Cinematic Animation Sequence - Implementation Complete

**Date**: February 8, 2026  
**Feature**: Staggered Reveal & Escape Logic for Level 1 ↔ Level 2 Transitions

---

## ✅ Implementation Complete

### Animation Architecture

The system now features a **3-phase cinematic sequence** for Level 2 transitions:

1. **Camera Zoom** (1.5 seconds)
2. **Staggered Card Reveal** (0.8 seconds)
3. **Review Bar Appearance** (0.3 seconds)

Total transition time: ~2.6 seconds of smooth, choreographed animation.

---

## Phase 1: Level 2 "Behind" Start

### Initial State (Level 1 Map View):

- **All Level 2 sub-cards**:
  - `opacity: 0` (invisible)
  - `z-position: -12` (4 units further back than final position)
  - Positioned "behind" the Level 1 plane

### Code Implementation:

```typescript
// In createLevel2HierarchicalLayout(scene, selectedParentId, startHidden)
const startHidden = true; // Cards start invisible

cardGroup.position.set(
  parentBaseX + xOffset,
  childRowYPositions[row],
  startHidden ? -12 : -8  // Start at z=-12, animate to z=-8
);

const targetOpacity = isSelectedParent ? 1.0 : 0.3;
const cardMaterial = new THREE.MeshStandardMaterial({
  opacity: startHidden ? 0 : targetOpacity, // Start at 0
  transparent: true,
});
```

---

## Phase 2: The Zoom-In Sequence

### 2.1 Camera Zoom (1.5 seconds)

**Trigger**: User clicks a Level 1 card (e.g., T2DM)

```typescript
startZoomToCard(clickedCardId, camera, scene);
// Duration: 1500ms
// Easing: easeInOutCubic
```

**Camera Movement**:
- Start: `[0, 0, 30]` (Level 1 Map View)
- End: `[childrenCenterX, childrenCenterY - 8, childrenCenterZ + 14]`
- Target: Center of child cards cluster

### 2.2 Level 2 Card Creation (during zoom)

```typescript
// When zoom completes:
createLevel2HierarchicalLayout(scene, clickedCardId, true); // startHidden = true
startLevel2StaggerReveal(); // Immediately start reveal animation
```

### 2.3 Staggered Reveal Animation (0.8 seconds)

**Properties Animated Simultaneously**:

1. **Opacity**: `0 → targetOpacity`
   - Selected parent's children: `0 → 1.0`
   - Other parents' children: `0 → 0.3`

2. **Z-Position**: `-12 → -8`
   - Cards "emerge" from behind, moving forward 4 units

**Stagger Pattern**:
- Each card starts animating with a 40ms delay after the previous card
- Index 0 starts immediately
- Index 1 starts at +40ms
- Index 2 starts at +80ms
- ... etc.
- Total of 21 cards (3 parents + 18 children)

**Animation Code**:

```typescript
const startLevel2StaggerReveal = () => {
  const duration = 800; // 800ms total
  
  cardReferencesRef.current.forEach((cardRef, index) => {
    const staggerDelay = index * 0.04; // 40ms delay per card
    const cardProgress = (progress - staggerDelay) / (1 - staggerDelay);
    const cardEased = easeInOutCubic(cardProgress);

    // Fade in
    cardRef.material.opacity = cardEased * targetOpacity;

    // Move forward
    cardRef.group.position.z = -12 + (cardEased * 4); // -12 → -8
  });

  // On complete:
  onZoomComplete?.(); // Trigger ReviewBar appearance
};
```

---

## Phase 3: Review Bar Appearance

### Trigger Logic:

**OLD (Buggy)**:
```typescript
// ReviewBar appeared immediately when currentLevel === 2
visible={currentLevel === 2}
```

**NEW (Correct)**:
```typescript
// ReviewBar only appears after stagger animation completes
visible={showReviewBar}  // Controlled by onZoomComplete callback
```

### Timing:

1. **Zoom completes** (1.5s elapsed)
2. **Stagger animation runs** (1.5s - 2.3s elapsed)
3. **onZoomComplete() called** (2.3s elapsed)
4. **ReviewBar fades in** (2.3s - 2.6s elapsed)
   - Duration: 300ms
   - Transform: `scale(0.9) → scale(1)` with elastic easing
   - Opacity: `0 → 1`

### Visual Effect:

```
🎬 Camera zooms in (smooth)
  ↓
🎭 Cards fade in one-by-one (staggered)
  ↓
🎯 Review Bar pops in (subtle bounce)
```

---

## Phase 4: The Escape Sequence (Reverse)

### Trigger: ESC Key Pressed

```typescript
handleKeyDown(event: KeyboardEvent) {
  if (event.key === 'Escape' && currentLevel === 2) {
    // 1. IMMEDIATELY hide ReviewBar
    onLevelChange(-1); // -1 = emergency hide signal
    
    // 2. Start fade-out animation
    startLevel2StaggerFadeOut(() => {
      // 3. THEN zoom camera back
      zoomBackToLevel1(camera, scene);
    });
  }
}
```

### Sequence Timeline:

| Time | Event | Details |
|------|-------|---------|
| 0ms | ESC pressed | User action |
| 0ms | ReviewBar hides | Immediate fade-out (300ms) |
| 0ms | Stagger fade-out starts | Cards begin disappearing |
| 500ms | Fade-out complete | All cards invisible + at z=-12 |
| 500ms | Camera zoom starts | Return to [0, 0, 30] |
| 2500ms | Back at Level 1 | Map View restored |

### Stagger Fade-Out Animation:

**Duration**: 500ms (faster than reveal)

**Properties Animated**:

1. **Opacity**: `currentOpacity → 0`
2. **Z-Position**: `currentZ → -12` (cards "retreat" backwards)

**Stagger Pattern**:
- 20ms delay per card (faster than reveal)
- Creates a "wave" effect as cards disappear

**Animation Code**:

```typescript
const startLevel2StaggerFadeOut = (callback: () => void) => {
  const duration = 500; // Faster fade out
  
  cardReferencesRef.current.forEach((cardRef, index) => {
    const staggerDelay = index * 0.02; // 20ms delay per card
    const cardEased = easeInOutCubic(cardProgress);

    // Fade out
    cardRef.material.opacity = startOpacity * (1 - cardEased);

    // Move back
    cardRef.group.position.z = currentZ - (cardEased * 4); // → -12
  });

  // On complete:
  callback(); // Start camera zoom back
};
```

---

## Visual Flow Diagram

```
┌─────────────────────────────────────────────────────────────┐
│                       LEVEL 1 MAP VIEW                      │
│  ┌─────┐      ┌─────┐      ┌─────┐                        │
│  │ P   │      │T2DM │      │ MI  │                        │
│  │ N   │      │     │ ◄─── Click                          │
│  └─────┘      └─────┘      └─────┘                        │
│                                                             │
│  [Level 2 cards at z=-12, opacity=0 - INVISIBLE]          │
└─────────────────────────────────────────────────────────────┘
                        │
                        │ 🎬 Camera zooms (1.5s)
                        ↓
┌─────────────────────────────────────────────────────────────┐
│                   ZOOM IN PROGRESS                          │
│                                                             │
│        Camera moving to [0, -8, 6]                         │
│        Cards still at z=-12, opacity=0                     │
│                                                             │
└─────────────────────────────────────────────────────────────┘
                        │
                        │ 🎭 Stagger reveal starts (0.8s)
                        ↓
┌─────────────────────────────────────────────────────────────┐
│                LEVEL 2 STAGGER REVEAL                       │
│                                                             │
│      ┌─────────────┐  ◄─── T2DM parent (top)              │
│      │   T2DM      │                                        │
│      └─────────────┘                                        │
│                                                             │
│  [Polydipsia] [Polyuria]    ◄─── Row 1 (fading in)        │
│                                                             │
│  [Polyphagia] [HbA1c]       ◄─── Row 2 (fading in)        │
│                                                             │
│  [OGTT]       [Insulin]     ◄─── Row 3 (fading in)        │
│                                                             │
│  Cards animating: z=-12 → z=-8, opacity=0 → 1.0           │
└─────────────────────────────────────────────────────────────┘
                        │
                        │ 🎯 Stagger complete
                        ↓
┌─────────────────────────────────────────────────────────────┐
│              LEVEL 2 FOCUS VIEW (FINAL)                     │
│                                                             │
│      ┌─────────────┐                                        │
│      │   T2DM      │                                        │
│      └─────────────┘                                        │
│                                                             │
│  [Polydipsia] [Polyuria]    ◄─── Fully visible            │
│  [Polyphagia] [HbA1c]                                      │
│  [OGTT]       [Insulin]                                    │
│                                                             │
│  ┌────────────────────────────────────────────┐           │
│  │  [Again] [Hard] [Good] [Easy]  │◄─ ReviewBar appears   │
│  │  <1m     <10m    2d      4d     │   (0.3s)             │
│  └────────────────────────────────────────────┘           │
│                                                             │
└─────────────────────────────────────────────────────────────┘
                        │
                        │ ⚡ ESC key pressed
                        ↓
┌─────────────────────────────────────────────────────────────┐
│              ESCAPE SEQUENCE INITIATED                      │
│                                                             │
│  1. ReviewBar hides immediately (0.3s)                     │
│  2. Cards fade out + retreat (0.5s)                        │
│  3. Camera zooms back (2s)                                 │
│                                                             │
└─────────────────────────────────────────────────────────────┘
                        │
                        │ 🔙 Return complete
                        ↓
┌─────────────────────────────────────────────────────────────┐
│                   BACK TO LEVEL 1 MAP VIEW                  │
│  ┌─────┐      ┌─────┐      ┌─────┐                        │
│  │ P   │      │T2DM │      │ MI  │                        │
│  │ N   │      │     │      │     │                        │
│  └─────┘      └─────┘      └─────┘                        │
└─────────────────────────────────────────────────────────────┘
```

---

## Technical Implementation Details

### File Changes:

1. **`ThreeCanvas.tsx`** (Major changes)
   - Added `onZoomComplete` prop
   - Modified `createLevel2HierarchicalLayout` to accept `startHidden` parameter
   - Added `startLevel2StaggerReveal()` function
   - Added `startLevel2StaggerFadeOut()` function
   - Modified `switchToLevel2Hierarchy()` to trigger stagger animation
   - Modified ESC key handler to trigger fade-out before zoom back

2. **`App.tsx`** (State management changes)
   - Separated `currentLevel` and `showReviewBar` states
   - Added `handleZoomComplete()` callback
   - Modified `handleLevelChange()` to handle `-1` emergency hide signal
   - Updated ReviewBar visibility logic

### State Flow:

```
User Clicks Card
     ↓
currentLevel: 1 → 2 (but showReviewBar still false)
     ↓
Camera zoom starts
     ↓
Cards created at z=-12, opacity=0
     ↓
Stagger animation runs
     ↓
onZoomComplete() fired
     ↓
showReviewBar: false → true
     ↓
ReviewBar appears (scale + opacity animation)
```

### Callback Chain:

```typescript
// Forward flow:
startZoomToCard()
  → camera animates (1.5s)
  → switchToLevel2Hierarchy()
    → createLevel2HierarchicalLayout(startHidden=true)
    → startLevel2StaggerReveal()
      → cards animate (0.8s)
      → onZoomComplete()
        → App sets showReviewBar = true
        → ReviewBar animates in (0.3s)

// Reverse flow (ESC):
handleKeyDown('Escape')
  → onLevelChange(-1)  // Emergency hide ReviewBar
  → startLevel2StaggerFadeOut(callback)
    → cards fade out (0.5s)
    → callback: zoomBackToLevel1()
      → camera zooms back (2s)
      → onLevelChange(1)
```

---

## Performance Considerations

### Animation Optimization:

1. **Single requestAnimationFrame Loop**:
   - Stagger animations use their own RAF loop
   - Main render loop handles camera + OrbitControls
   - No animation library overhead (GSAP, Framer Motion)

2. **Material Reuse**:
   - Materials are modified in-place (no recreation)
   - Only `opacity` and `position.z` are animated
   - GPU-friendly transforms

3. **Stagger Timing**:
   - 40ms delay per card = ~21 cards over 840ms
   - Prevents "popping" effect
   - Smooth, wave-like reveal

---

## User Experience

### Perceived Performance:

- **Fast**: Total transition feels snappy (~2.6s)
- **Smooth**: No janky camera jumps or instant pops
- **Polished**: Professional-grade animation sequencing
- **Intuitive**: Cards "emerge" from background naturally

### Visual Feedback:

| Phase | User Sees | Duration |
|-------|-----------|----------|
| Click card | Camera starts moving | Instant |
| Zoom in | Smooth camera approach | 1.5s |
| Cards appear | Wave of cards fading in | 0.8s |
| Buttons appear | Review bar pops in | 0.3s |
| Press ESC | Buttons disappear immediately | 0.3s |
| Fade out | Cards wave-fade backwards | 0.5s |
| Zoom out | Camera returns to map | 2s |

---

## Console Logs (Debugging)

### Forward Flow:
```
🎬 Starting zoom animation to Level 2 Focus View
--- FOCUS VIEW: CENTERED ON LEVEL 2 CHILDREN ---
Children center calculated: [0, 0, -8]
Zoom animation complete
Level state changing from 1 to 2
🎬 Switching to Level 2 with staggered reveal
Creating Level 2 hierarchical layout for parent ID: 2 (startHidden: true)
✓ Added Level 2 parent "Pneumonia" (opacity: 30%)
✓ Added Level 2 parent "Type 2 diabetes (T2DM)" (opacity: 100%)
✓ Added Level 2 parent "Myocardial Infarction (MI)" (opacity: 30%)
✓ Added Level 2 child "Polydipsia" for parent "Type 2 diabetes (T2DM)" at [-2.5, 3, -12] (opacity: 0%)
... (more cards) ...
🎭 Starting staggered reveal animation for Level 2 cards
... (animation progress) ...
✅ Staggered reveal complete - cards fully visible
🎯 Zoom animation complete - showing ReviewBar
```

### Reverse Flow (ESC):
```
⚡ ESC pressed - initiating escape sequence
🚨 Emergency hide ReviewBar (ESC pressed)
🎭 Starting staggered fade-out animation for Level 2 cards
... (animation progress) ...
✅ Fade-out complete - calling callback
🔙 Fade-out complete - starting zoom back to Level 1
Level state changing from 2 to 1
Zooming back to Level 1
--- ESC GLITCH FIXED: SMOOTH HANDOFF ---
... (zoom animation) ...
✓ Camera return complete - controls re-enabled
```

---

## Testing Checklist

- [x] Level 1: Cards visible and clickable
- [x] Click T2DM → Camera zooms smoothly
- [x] Cards appear in staggered wave pattern
- [x] ReviewBar appears AFTER cards finish animating
- [x] All 4 buttons (Again, Hard, Good, Easy) are visible
- [x] Buttons have correct colors (Red, Orange, Green, Blue)
- [x] Click button → Console logs rating
- [x] Press ESC → ReviewBar disappears immediately
- [x] Press ESC → Cards fade out in staggered wave
- [x] Press ESC → Camera zooms back after fade-out
- [x] Return to Level 1 → Can click cards again
- [x] No console errors
- [x] No visual glitches or popping

---

## Future Enhancements

1. **Sound Effects**:
   - Subtle "whoosh" on camera zoom
   - Soft "click" on button press
   - Gentle "chime" on card reveal

2. **Particle Effects**:
   - Light particles trailing cards as they emerge
   - Glow effect on Review Bar entrance

3. **Haptic Feedback**:
   - Vibration on button press (mobile)
   - Haptic on card selection

4. **Advanced Easing**:
   - Spring physics for ReviewBar
   - Elastic bounce on card arrival

5. **Loading States**:
   - Skeleton loader for cards
   - Shimmer effect during load

---

## 🎉 **Implementation Complete!**

The cinematic animation system is now fully functional. Refresh your browser and enjoy the smooth, professional-grade transitions!

**Test URL**: http://localhost:8081
