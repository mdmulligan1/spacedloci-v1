# Ankation - Monetization Rules

## Model (MacroDroid Style)
Free tier with ads + "Watch ad for 3 free days" option

## Free Tier Limits
- Max 100 cards per deck
- Max 3 decks
- Banner ad at top during reviews
- Interstitial ad every 10 card reviews
- Rewarded video option for 3-day ad-free

## Premium Tier ($4.99/month OR $29.99/year)
- Unlimited cards
- Unlimited decks
- No ads ever
- Priority AI processing
- Cloud backup
- Export to Anki format

## Ad Implementation
Use react-native-google-mobile-ads

Banner ad zones:
- Top of DeckOverview screen
- Top of ReviewSession screen (not during card display)

Interstitial ad triggers:
- After every 10 cards reviewed
- When exiting review session

Rewarded video:
- Button in settings: "Watch ad for 3 free days"
- On completion → set user.adFreeUntil = now + 3 days
- Hide all ads while current_time < adFreeUntil

## User Flow
1. User installs app → Free tier
2. After 50 cards → Prompt "Want more cards? Upgrade or watch ad"
3. User clicks "Watch ad" → Rewarded video
4. On success → 3-day premium unlocked
5. After 3 days → Prompt again

## Premium Unlock
- In-app purchase via RevenueCat (handles iOS + Android)
- Monthly: $4.99
- Annual: $29.99 (50% discount)
- Lifetime: $49.99

## Analytics to Track
- Conversion rate (free → premium)
- Ad watch rate (rewarded video completion)
- Churn rate (monthly subscription cancellations)
- Average cards per user
- Daily active users (DAU)