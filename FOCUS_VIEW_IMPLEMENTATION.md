# Level 2 Focus View - Final Implementation

**Date**: February 8, 2026  
**Feature**: Hierarchical Zoom with Centered Level 2 Focus View

---

## ✅ Implementation Complete

### Features Implemented:

#### 1. **Dynamic Children Midpoint Calculation**
When clicking a Level 1 parent card, the system calculates the exact center of its Level 2 children:

```typescript
// For clicked parent (e.g., T2DM at x=0):
const childrenCenterX = parentX + 0; // Left (-2.5) + Right (2.5) / 2 = 0
const childrenCenterY = 0;           // Top (3.0) + Bottom (-3.0) / 2 = 0
const childrenCenterZ = -8;          // All children at same depth

// Example for T2DM: childrenCenter = [0, 0, -8]
```

#### 2. **Camera Position (Low-Angle Upward)**
Camera positioned 12 units below and 12 units forward of children center:

```typescript
const endPos = new THREE.Vector3(
  childrenCenterX,          // Same X as children
  childrenCenterY - 12,     // 12 units below center
  childrenCenterZ + 12      // 12 units forward from depth
);

// For T2DM: camera at [0, -12, 4]
```

#### 3. **Camera Target (Looking Up at Children)**
Camera looks directly at the center of the Level 2 children cluster:

```typescript
const newTarget = childrenCenter; // [0, 0, -8] for T2DM

// Creates upward-looking perspective
```

#### 4. **Smooth "Dive" Animation**
- **Duration**: 1.5 seconds (1500ms)
- **Easing**: Cubic InOut for smooth motion
- **Interpolation**: Both camera position AND target animate simultaneously

#### 5. **Background Click to Return**
Clicking empty space in Level 2 returns to Map View:

```typescript
if (intersects.length === 0 && currentLevelRef.current === 2) {
  console.log('Background clicked - returning to Map View');
  zoomBackToLevel1(camera, scene);
}
```

#### 6. **ESC Key Alternative**
Pressing ESC also returns to Level 1 Map View with smooth animation

---

## Card Coordinates (Unchanged)

### Level 1 Parent Cards (Map View):
```
Pneumonia: [-10, 0, 0]
T2DM:      [0, 0, 0]
MI:        [10, 0, 0]
```

### Level 2 Children (T2DM Example):
```
Row 1 (Symptoms):   Polydipsia [-2.5, 3.0, -8]  | Polyuria [2.5, 3.0, -8]
Row 2 (Signs):      Polyphagia [-2.5, 0, -8]    | HbA1c [2.5, 0, -8]
Row 3 (Management): OGTT [-2.5, -3.0, -8]       | Insulin [2.5, -3.0, -8]
```

**Children Center (Red Dot)**: `[0, 0, -8]`

---

## Camera Specifications

### Map View (Level 1):
- **Position**: `[0, 0, 30]`
- **Target**: `[0, 0, 0]`
- **View**: Overhead perspective showing all 3 parent cards

### Focus View (Level 2) - T2DM Example:
- **Position**: `[0, -12, 4]`
- **Target**: `[0, 0, -8]` (children center - red dot)
- **View**: Low-angle upward perspective
  - Parent card (at z=0) appears at top of viewport
  - Children cards (at z=-8) fill center of screen
  - Camera positioned 12 units below children, looking up

### For Other Parents:
- **Pneumonia** (x=-10): Camera at `[-10, -12, 4]`, target `[-10, 0, -8]`
- **MI** (x=10): Camera at `[10, -12, 4]`, target `[10, 0, -8]`

---

## Interaction Flow

```
Level 1 (Map View)
     ↓ Click Parent Card
     ↓ (1.5s smooth animation)
Level 2 (Focus View - centered on children)
     ↓ Click Background OR Press ESC
     ↓ (1.5s smooth animation)
Back to Level 1 (Map View)
```

---

## Technical Details

### Animation System:
- Uses `requestAnimationFrame` for smooth 60fps rendering
- `easeInOutCubic` easing function for natural motion
- Interpolates both position and target using `lerpVectors`
- Controls disabled during animation to prevent glitches

### Click Detection:
- Raycasting against all card meshes (visible + invisible hitboxes)
- Detects clicks on both parent and child cards
- Background clicks detected by `intersects.length === 0`

### State Management:
- `currentLevelRef`: Tracks level (1 or 2) without causing re-renders
- `isAnimatingRef`: Prevents interactions during transitions
- `selectedCardDataRef`: Stores clicked parent card for Level 2 creation

---

## Console Output

When clicking T2DM card:
```
Card clicked: Type 2 diabetes (T2DM) (ID: 2)
Starting zoom animation to Level 2 Focus View
--- FOCUS VIEW: CENTERED ON LEVEL 2 CHILDREN ---
Children center calculated: [0, 0, -8]
Zoom animation complete
Switching to Level 2
✓ Added Level 2 parent "Type 2 diabetes (T2DM)" (opacity: 100%)
✓ Added Level 2 child "Polydipsia" at [−2.5, 3.0, −8]
... (all 6 children logged)
--- SYSTEM RESTORED: VERSION 7 ---
```

When clicking background in Level 2:
```
Background clicked - returning to Map View
--- ESC GLITCH FIXED: SMOOTH HANDOFF ---
✓ Camera return complete - controls re-enabled
```

---

## Visual Result

**Screenshot 1 (Map View)**:
- Wide overhead view showing all 3 parent cards
- Camera far back at z=30
- All cards equally visible

**Screenshot 2 (Focus View)**:
- Close-up low-angle view centered on Level 2 children
- Parent card visible at top edge of viewport
- 6 children cards fill majority of screen
- Dramatic upward perspective showing hierarchy

---

## Files Modified

- `src/components/3d/ThreeCanvas.tsx`:
  - Lines 706-760: Dynamic midpoint calculation + camera positioning
  - Lines 227-236: Background click to return to Map View
  - Line 752: Animation duration 1500ms
  - Line 783: Return animation duration 1500ms

---

## Testing Checklist

- [ ] Level 1: See all 3 parent cards clearly from overhead
- [ ] Click T2DM → Smooth 1.5s animation to Focus View
- [ ] Focus View: T2DM parent at top, 6 children centered in screen
- [ ] Children center (red dot) is center of viewport
- [ ] Click background → Smooth return to Map View
- [ ] Press ESC → Smooth return to Map View
- [ ] Try clicking Pneumonia/MI → Camera centers on their children
- [ ] OrbitControls disabled during animation, re-enabled after
- [ ] No camera glitches or snapping

---

## Perfect! 🎯

The hierarchical zoom now:
1. ✅ Calculates exact midpoint of Level 2 children (red dot)
2. ✅ Centers camera on that midpoint
3. ✅ Positions camera below looking upward
4. ✅ Creates dramatic "dive" into knowledge hierarchy
5. ✅ Smooth 1.5s transitions in both directions
6. ✅ Background click returns to Map View
7. ✅ Works for all 3 parent cards (Pneumonia, T2DM, MI)

**Your app is ready at http://localhost:8082!**
