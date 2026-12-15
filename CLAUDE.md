# Chillmama Customer App — Requirements & Flows

**Status: living spec, not final.** This is being built incrementally — the chat-driven interaction model is new territory, so expect this document to evolve as real usage surfaces what works. Sections marked "Decided" are settled enough to build against; sections marked "Open question" need a decision before or during that piece of work — ask the user rather than assuming.

This document defines the Customer App for Claude Code. Read this before starting work in this repo. This is a **separate project** from the `chillmama-Webapp` repo (admin panel + marketplace webfront) — it shares the same backend data and database via API, but is its own codebase, its own repo, and its own deploy lifecycle.

## 1. Goal & AI persona (Decided)

A mobile app for customers (working parents in Vancouver) to find, book, and manage domestic helper services — primarily through a conversational, chat-based interface with an AI assistant.

**The AI's persona is a "Secretary/Butler" for busy parents** — not a generic chatbot or a search engine with a chat skin. It should feel proactive and personally attentive: initiating reminders unprompted, remembering preferences without being re-asked, and handling the coordination work a busy parent would otherwise have to do themselves. This framing should inform tone (warm, competent, low-friction) and behavior (proactive, not just reactive) throughout the app, not just the initial booking flow.

## 2. Platform & tech stack (Decided)

- **One codebase for Android and iOS** via **Expo** (React Native). Android is the current focus for testing; EAS Build is already configured for cloud-based iOS builds later, from Linux, without needing a Mac.
- **Backend**: the *same* Chillmama Postgres database and Prisma schema as `chillmama-Webapp` — not a separate database. API access via `/api/mobile/` endpoints on the webapp's Next.js backend.
- **File storage / CDN**: same Cloudflare R2 bucket as the webapp — helper photos, certificates, etc. are shared assets, not duplicated per app.
- **State/data fetching**: `@tanstack/react-query`, matching the webapp's pattern.
- **AI chatbot**: the user's own LLM/agent server on their GPU machine, reached from the VPS over VPN through an OpenAI-compatible API (`/v1/chat/completions`). The app never calls it directly — it goes through `POST /api/mobile/chat/reply` on the webapp, configured by `AI_SERVER_URL` / `AI_MODEL` in the VPS env. While it's offline, ChillChat falls back to the scripted Butler. (Decided 2026-12-13; supersedes the earlier Claude API plan.)
- **Push notifications**: Firebase Cloud Messaging (decided 2026-12-13).
- **Time zone**: everything customer-facing — slot grid, reminders, displayed times — is America/Vancouver.

## 3. Core user flows

### 3.1 Post-login proactive routine (Decided — the AI Butler's main loop)

Unlike a passive chatbot waiting for input, the assistant runs a **defined routine automatically on login**, consistent with the Butler/Secretary persona. This is the primary interaction loop the app is built around, and it repeats — it's not a one-time onboarding script:

1. **Greet the customer.**
2. **Check upcoming bookings.** If any exist, ask if she needs help with them. If there are multiple, ask which one she wants to check first.
3. **If no upcoming bookings**: ask if she wants to arrange a new service.
   - If yes: list service categories, let her choose one.
   - Then ask: recommend helpers, or re-book a previous helper for this service type (if one exists)? If no previous helper for that type, go straight to the recommendation flow (3.2).
4. **Recommendation flow** (see 3.2 for the interaction mechanics).
5. **Booking an appointment**: once a helper is selected via "Book an appointment" (3.3), check both the customer's and the helper's availability. Offer **3 overlapping time slots**. If none work, offer **3 more** (6 total across two rounds). Open question: what happens if none of the 6 work — see section 8.
6. **Confirm the booking, update the schedule, then loop back to step 2** and wait for further instruction.

### 3.2 Recommendation display — swipe + tap (Decided, UPDATED AGAIN — three gestures now)

Still a dating-app-style card stack. **Gesture mapping, current version**:
- **Swipe left** = skip this helper, AI shows the next recommendation.
- **Tap the card/image** = view full detail (opens the service/helper detail page — 3.3).
- **Swipe right** = **like/save this helper** to the customer's liked-helpers list (see 3.6). This is a *different* meaning than swipe-right originally had (view detail) — that role is now handled by tap. Swipe-right doesn't skip past the card's usefulness to the current search; the AI should still let the customer continue browsing/deciding on this search after a like, not treat "liked" as equivalent to "selected for booking."
- **Swipe left is not permanent** (decided 2026-12-13): skipped helpers can be reconsidered — when the deck runs out the customer can go through the skipped ones again.

### 3.6 Liked helpers & AI prioritization (Decided — new)

Swiping right on a recommendation card saves that helper to a persistent **liked-helpers list**, viewable later (placement TBD — see section 8). When the AI Butler recommends helpers for a future request, it should **prioritize matches from the customer's liked list** before pulling in other candidates — e.g. if a liked helper offers the requested service category and is available, surface them first, ahead of the general recommendation pool.

### 3.3 Service/helper detail page (Decided — new)

Reached by tapping a recommendation card. Shows the full helper profile. Exactly **two buttons at the bottom**: **Back** (returns to the swipe stack) and **Book an appointment** (starts time-slot negotiation, 3.1 step 5).

### 3.4 Appointment time-slot negotiation (Decided — new)

Triggered by "Book an appointment." Checks both parties' availability, offers 3 overlapping slots, offers 3 more if all are declined. See section 8 for the "what if none of the 6 work" open question.

### 3.5 Calendar integration & AI-initiated reminders (Decided)

**Reminders are initiated by the AI proactively within the chat**, not just as a passive push notification — consistent with the Butler persona. On booking confirmation, the app also creates a device calendar entry. The assistant should message the customer ahead of the service date/time as itself, in-conversation, which may also trigger a push notification if the app isn't open.
- **Lead time** (decided 2026-12-13): 2 hours before the booking, never earlier than 9:00am Vancouver time — bookings starting before 11:00am are reminded at 8:00pm the evening before.
- **Deep link** (decided): tapping the reminder opens ChillChat and continues the conversation.
- **Cancel / reschedule** (decided): same tiers for both — 48h+ before start → full refund; 24–48h → 50% refund; under 24h → a credit worth the full amount, applied automatically to the next booking. Refunds are recorded per booking until a payment provider exists.

## 4. Screens & visual requirements (Decided — updated)

- **Splash screen** — matches the website's branding: same logo (`chillmama.png`), same color/style language as the marketplace webfront.
- **Login / Registration** — see section 5. **Social login buttons are full-width "Continue with Google / Apple / Facebook" buttons in each provider's own colours** — shown first on the welcome screen (above email log in / sign up) and below the form on Login/Register. (Changed 2026-12-13 at the user's request: the earlier icon-only circles tested as unclear. Apple/Facebook carry a "Soon" tag until their developer accounts exist.)
- **Chat (home)** — primary screen. The post-login routine (3.1), recommendations (3.2), and general assistant interaction happen here. **Top bar**: Chillmama logo in the top-left corner, with a branded (colored, not plain white) background.
- **Service/helper detail page** — reached by tapping a recommendation card (3.3). Back / Book an appointment buttons.
- **Service category browsing** — each category shown with its own icon; **if a subcategory has no icon of its own, fall back to displaying its parent category's icon** rather than a blank/generic placeholder.
- **My bookings** — dedicated screen. Shows booking history and upcoming bookings.
- **Saver** — new tab for daily perks/discounts sent to the customer. Full perk/discount *logic* is Phase 2 (section 7), but the tab itself and its screen shell are being built now — placeholder/"coming soon" content is fine until Phase 2 lands, unless told otherwise.
- **Liked helpers list** — where a customer views helpers they've swiped right on (3.6). Placement not yet decided — see section 8 (assumption for now: accessible from Profile, but not confirmed).
- **Profile & settings** — account details, preferences.

**Bottom tab navigation**: Chat / My bookings / Saver / Profile. **Colorful branded background, not white** — matches the app's overall visual identity rather than a neutral system-default tab bar.

## 5. Registration & auth (Decided)

**Backend**: registration is linked to the same backend/database as the webapp — not a separate system. JWT-based `/api/mobile/auth/*` endpoints on the `chillmama-Webapp` Next.js backend (register, login, refresh, logout) — **built and shipped** — write to the same `Customer`/`Helper` Prisma tables NextAuth already uses for the webapp. One account, works on both surfaces.

**Registration philosophy (Decided)**: the mobile app is the primary, full registration experience. The webapp's own registration page (`chillmama.ca/register`) stays fully functional as a fallback for customers who land there directly — not stripped down to lead-capture — but the Customer App must have its own complete, first-class registration flow, not something thinner than the webapp's.

**This philosophy extends to Helpers too**: a Helper App is planned and will be ready before site launch. Helpers should follow the same pattern as customers — full registration in the Helper App, with the webapp's helper registration page remaining a functional fallback. Do not build a thinner/different registration experience for helpers just because their app comes later.

**Open questions**:
- Does the app need its own onboarding flow beyond auth (e.g. collecting initial preferences up front vs. letting the AI learn them conversationally over time)?
- Social login (Google/Facebook, mentioned in the original SRS for both Helper and Customer apps) — needed at launch, or email/password first?

## 6. AI memory, personalization & privacy (Decided as a requirement, design still open — high priority, do not skip)

The AI must remember customer-specific context across sessions: language preference, location, past helpers used per task type, meal/dietary preferences, and other accumulated history — enabling the "remembers you" Butler experience rather than re-asking every time.

**Decided 2026-12-13 — built, see OPEN-QUESTIONS.md "Resolved":**
- **End-to-end encrypted.** A memory key is created on the phone and wrapped with a passphrase only the customer knows (scrypt); the server stores only the wrapped key and XChaCha20-Poly1305 ciphertext (`services/memory/vault.ts`). For each chat message the app decrypts the relevant memories and sends them with that one request to the AI server, which must not store or log them. Chat history is encrypted the same way.
- **Knowledge map**: per-customer fact graph (subject → relation → value) stored as encrypted records in the existing Postgres and searched on the phone (`services/memory/knowledgeMap.ts`). No server-side graph/vector database (it would need plaintext).
- **Recovery**: the passphrase unlocks memory on a new phone; forgotten = unrecoverable (customer can wipe and start fresh).
- **Learning**: no upfront form — when the AI spots a preference it asks "Shall I remember that?" and stores it only on Yes.
- **Retention**: kept until the customer deletes it — one fact, or everything (memory, chat history, key) from Profile → Private memory.
- **Isolation**: strictly per customer, never aggregated or anonymised for insights. This is the platform's top privacy rule.
- **Conversations**: each login/device has its own conversation, so concurrent logins never mix.

## 7. Phase 2 (not built yet, documented for architecture awareness)

Housekeeping instructions, recipe/cooking recommendations, personalized perk recommendations — the chat architecture and the memory system in section 6 should be designed so these slot in later without a rewrite, since they all depend on the same "AI remembers and personalizes" foundation.

## 8. Explicitly NOT yet decided — confirm with the user, don't assume

(Items decided on 2026-12-13 — reminders, swipe-left, memory encryption/retention/aggregation, onboarding, AI backend, push, cancel/reschedule, time zone — moved to OPEN-QUESTIONS.md "Resolved" and into the sections above.)

- **What happens if none of the 6 offered time slots work** (section 3.4) — offer more rounds, let the customer propose a time, or something else?
- **How multiple upcoming bookings are presented for selection** (section 3.1 step 2) — a list within the chat message, or the swipe-card pattern reused here too?
- **What the AI does if the customer has no upcoming bookings AND doesn't want a new service** (section 3.1 step 3) — just wait idle, or offer something else (browse, past history, etc.)?
- **Liked helpers list placement** (section 3.6, section 4) — assumed to live under Profile for now, not explicitly confirmed.
- **Liked list mechanics** — is there a cap on how many helpers can be liked? Can a customer un-like? Does a liked helper ever get auto-removed (e.g. if they leave the platform)?
- **Saver tab content scope** — is any real perk/discount content expected in the initial build, or is a placeholder/"coming soon" screen sufficient until Phase 2?
- **Bottom tab order** — Chat / My Bookings / Saver / Profile is the assumed order; not explicitly confirmed.

## 9. Working process note

This spec is being developed step by step alongside the build, not fully upfront — the conversational/AI-driven interaction pattern is new enough that some decisions are better made once there's a working prototype to react to.

**Two companion files in this repo track ongoing state — keep them updated, don't just note things in conversation:**
- **`OPEN-QUESTIONS.md`** — every open question from section 8 above lives here too, in a format meant to persist and grow. When Claude Code hits a new open question mid-task, add it here (with context) and ask the user, rather than guessing a default — these are product decisions with real downstream implications (especially privacy/encryption in section 6), not implementation details. When a question gets resolved, move it to that file's "Resolved" section with the decision, don't delete it.
- **`WEBAPP-CHANGES-NEEDED.md`** — since this app shares the webapp's database/backend, some work here will require changes in the separate `chillmama-Webapp` repo (new API endpoints, schema changes). Log those here as they're discovered, so they're not lost when that work eventually happens in a different repo/session.

Both files are the source of truth across sessions — not this chat, not any individual Claude Code conversation. Read them at the start of a session alongside this file, and update them as you go.
