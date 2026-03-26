**Copy ALL of this text** and paste it into TextEdit:
```
# Ankation - UI/UX Rules

## Brand Name
App name: "Ankation" (Anki + Navigation + Location)

## Design System
- Hand-drawn card borders using roughjs library (wobble: 1, roughness: 0.5)
- Primary yellow: #FFEB3B (level badges)
- Primary pink: #FF1493 (due counter)
- Primary cyan: #00CED1 (active button)
- Background: #FEFEFE (off-white)
- Text dark: #2C2C2C
- Card borders: #1A1A1A (2px)
- Connection lines: #CCCCCC (1px, dashed)

## Level System (Like Screenshots)
LEVEL 1 - Medical Conditions
- 3 large cards in horizontal row
- Example: "Pneumonia", "Type 2 diabetes (T2DM)", "Myocardial Infarction (MI)"
- Badge top-left: "Medical conditions" (yellow background)
- Badge top-right: "13 due" (pink background)

LEVEL 2 - Subcategories  
- 3x3 grid of cards (3 categories × 3 conditions)
- Example: "Pneumonia symptoms", "Pneumonia signs", "Pneumonia management"
- Badge top-left: "Level 2" (yellow background)
- Buttons bottom: "Again (<1m)", "Hard (<10m)", "Good (2d)", "Easy (4d)"
- "Good" button has cyan border/background

LEVEL 3 - Details
- Multiple cards in 3 vertical columns
- Smaller card size
- Badge top-left: "Level 3" (yellow background)
- Same bottom buttons as Level 2

## Animation Requirements
- Level transitions: 1000ms ease-in-out
- Camera movement: smooth bezier curve
- Cards fade in/out based on distance
- Scale cards based on hierarchy level
- No jarring movements or instant jumps

## Touch Interactions
- Tap card → zoom to next level
- Swipe left/right → navigate between same-level cards
- Pinch → zoom out to overview
- Long press → show card menu (edit/delete)

## Accessibility
- Minimum touch target: 44x44px
- All cards have aria-labels
- Support for VoiceOver/TalkBack
- Keyboard navigation on web
- High contrast mode support