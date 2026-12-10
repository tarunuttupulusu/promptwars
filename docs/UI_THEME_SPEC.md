# UI Theme Specification — Cloud & Meadow Visual Language (Foundry)

Reference screenshots: `docs/ui-reference/uploaded_media_*` (Note: some reference screenshots were uploaded rotated 90° CCW; `uploaded_media_1_*.jpg` shows the upright hero composition).

The user explicitly requested that the Foundry web application adopt this **smooth sky-cloud & rounded-pill visual theme** across the landing page and application workspace, while preserving all Foundry safety, accessibility, honest-demo, and workflow invariants from `docs/PRD.md`, `docs/WORKFLOWS.md`, and `docs/API_CONTRACT.md`.

## 1. Visual Design System & Tokens
- **Atmosphere & Surfaces**:
  - Hero & Cloud Sections: Soft sky-blue atmospheric gradient (`#9FD4FF` -> `#CBE8FF` -> `#F5FAFF` -> `#FFFFFF`) layered with soft, blurred/feathered translucent white cloud shapes.
  - Card Surfaces: Pure white (`#FFFFFF`) with `rounded-3xl` (`24px`–`28px`), ultra-soft ambient shadow (`0 12px 36px rgba(15, 23, 42, 0.06)`), and subtle border (`1px solid rgba(15, 23, 42, 0.06)`).
  - Pastel Card Header Gradients (for Discovery / Listing cards):
    - Warm Peach: `linear-gradient(135deg, #FFE4CC 0%, #FFF7EE 100%)`
    - Fresh Mint: `linear-gradient(135deg, #D2F8DC 0%, #F3FFF6 100%)`
    - Sky Cyan: `linear-gradient(135deg, #CCF2FF 0%, #F2FBFF 100%)`
    - Soft Lavender: `linear-gradient(135deg, #E8DCFF 0%, #F8F4FF 100%)`
    - Ice Blue: `linear-gradient(135deg, #D6E6FF 0%, #F4F8FF 100%)`
    - Rose Blush: `linear-gradient(135deg, #FFD8EB 0%, #FFF4F9 100%)`
  - Brush-Stroke Highlight Behind Display Headings: Soft pale sky-blue torn/brush highlight bar (`#CBE6FF` / `#BDE0FE`) sitting behind key display phrases (`Recovery Built for Real Campuses`, `A Smarter Way to Recover`).
  - Ink & Contrast:
    - Primary ink: `#111827` (deep charcoal black)
    - Secondary ink: `#4B5563`
    - Muted ink: `#6B7280`
    - Primary CTA pill: Solid `#111827` background, `#FFFFFF` text, `rounded-full`, soft shadow, subtle hover lift (`-translate-y-0.5`), active press (`scale-[0.98]`).
    - Secondary outline pill: `#FFFFFF` / transparent background, `1px solid #E5E7EB`, `#111827` text, `rounded-full`.
- **Typography**:
  - Geometric humanist sans (`Plus Jakarta Sans` / `Inter` / `Outfit` via Google Fonts with clean system fallback).
  - Tight display tracking (`-0.03em`) for large hero/section titles; crisp readable body (`15px`–`16px`, `line-height: 1.6`).
- **Motion & Smoothness**:
  - Smooth CSS/Motion transitions (`cubic-bezier(0.22, 1, 0.36, 1)`), subtle floating cloud drift, gentle card hover elevation, smooth route/tab transitions.
  - Strictly respect `prefers-reduced-motion: reduce` (disable drift/parallax/tilt when reduced motion is enabled).

## 2. Landing Page Section Sequence (Matching Reference Screenshots)
1. **Floating Pill Navigation Bar** (`uploaded_media_1`):
   - Centered floating white pill (`rounded-full`, `shadow-lg`, `backdrop-blur-md bg-white/90`) over the sky hero.
   - Left: 4-petal clover/spark Foundry mark + `Foundry` wordmark.
   - Center: `Home`, `Discovery`, `Report`, `Matches`, `Staff Desk` (plus `Admin` when admin role active).
   - Right: `Login` link + black pill `Get started` button (`rounded-full`) + compact Demo Mode badge when demo mode is active.
2. **Sky-Blue Cloud Hero** (`uploaded_media_0`, `uploaded_media_1`):
   - Top trust/context pill with overlapping illustrated avatars: e.g. `Demo Campus · NIAT × CDU Hyderabad`.
   - Centered bold 2-line display headline: `Report Smarter. Match Faster. Recover Safely.`
   - Crisp 2-line subtitle explaining campus lost-and-found with private proof & staff-verified handover.
   - Black pill CTA: `Try the demo` when demo mode is enabled, or `Explore Board` otherwise. Keep board and reporting links discoverable.
   - Centered playful 3D-style SVG/illustrated campus group artwork emerging from the bottom cloud bank.
3. **Campus Trust Strip + Editorial Statement Block** (`uploaded_media_2`):
   - Clean white strip: `Campus Collection Points` / module badges (`Library Desk`, `Student Center`, `Tech Block`, `Hostel Gate`).
   - Centered editorial statement with inline pill badges:
     `Platform that [avatars] helps campus [sparkle] communities reunite items faster and recover [hand] safely`
   - Use factual callouts about matching clues and staff handover, with a black pill CTA.
4. **"Why does it matter?" — 4-Column Growth Grid** (`uploaded_media_3`):
   - Eyebrow `Why does it matter?` + heading with pale-blue brush-stroke highlight: `Recovery Built for Real Campuses`.
   - 4 rounded white cards:
     1. `Build your record` — **Report** (tilted mini preview card + illustration)
     2. `Find real matches` — **Match** (tilted mini preview card + illustration)
     3. `Prove privately` — **Verify** (tilted mini preview card + illustration)
     4. `Confirm custody` — **Handover** (tilted mini preview card + illustration)
   - Bottom-right playful 3D-style character + `Start Reporting` black pill CTA.
5. **Discovery Preview Grid (3×2 Pastel Cards)** (`uploaded_media_4`, `uploaded_media_5`):
   - Eyebrow `Safe Discovery Board` + brush-highlighted heading `Items Waiting to Return Home`.
   - 6 pastel-gradient-top cards matching the exact card anatomy:
     - Top tags (`Found` / `Lost` + `Campus Only` or category pill)
     - Crisp custom isometric/3D-style SVG item illustration (Headphones, Laptop, Notebook, Water Bottle, Keys, ID/Earbuds)
     - Bold title + concise 2-line safe description
     - Metadata row (Match points / Approximate time / Custody badge)
     - Footer row: reporter/desk avatar + label + outline pill button `Inspect` / `View Item`
   - Centered black pill button: `Explore All Items`.
6. **Scalloped Cloud Wave + White Envelope Card Stack** (`uploaded_media_6`):
   - Fluffy scalloped sky-blue cloud wave divider transitioning into a soft sky section.
   - Giant crisp white envelope graphic with 3 tilted cards emerging from the top, each accented with a gold 3D star & hand-drawn curly white arrow:
     - Card 1: `"Submit a private clue only you know"` (Private Verification)
     - Card 2: `"Staff verify physical custody before pickup"` (Custody Gate)
     - Card 3: `"6-digit one-time code completes the return"` (Atomic Handover)
   - Clearly labeled as illustrative workflow steps (honest demo compliance).
7. **Zig-Zag 2-Column Showcase with Plush 3D Icons & Curly Arrows** (`uploaded_media_7`):
   - Row 1: Plush/3D star/clover object left + curly hand-drawn arrow + **Privacy-First Verification** copy + `Submit a Claim` black pill CTA.
   - Row 2: **Custody-Tracked Handover** copy + curly arrow + plush/3D blue shield/badge object right.
8. **"Our Philosophy" — 2 Large Sky-Cloud Cards** (`uploaded_media_8`):
   - Eyebrow `Our Philosophy` + brush-highlighted heading `More Than a Noticeboard — A Smarter Way to Recover.`
   - 2 large rounded white cards on soft sky-blue clouds with 3D-style stepped goal flag & brain/AI icons:
     - `Custody That's Clear` + `Open Staff Desk` pill
     - `Evidence-Backed Matching` + `Explore Matches` pill
9. **Sunny Meadow & Grassy Sky Footer** (`uploaded_media_9`):
   - Bright sky transitioning into a lush green curved meadow hill with cute illustrated campus characters, flying birds, concise footer links (`Discovery`, `Report Item`, `My Claims`, `Staff Desk`, `Demo Mode Info`), and a giant bold white **`Foundry`** wordmark spanning the bottom edge!

## 3. Authenticated Workspace Views (Same Cloud-Pill Visual System)
- Use a clean **desktop sidebar + top floating pill header** (and compact mobile bottom/drawer navigation at `360px` width without horizontal overflow) inside the workspace shell:
  - `/board` — Safe Discovery Board (search, category, kind, location filters, safe listing cards, flag listing modal)
  - `/report/new` — 4-Step Report Wizard (Item details → Location & approximate time interval → Optional photos up to 3 & private distinguishing clue with AI notice → Review & submit)
  - `/listings/:id` — Item Details & Board-Originated Claim modal
  - `/reports` — My Reports (list, optimistic `row_version` edit modal, cancel open report, link to Match Workspace)
  - `/matches/:reportId` — Match Workspace (up to 3 ranked candidates with supporting/conflicting/missing evidence, no-match abstention state, private claim form)
  - `/claims` — My Claims & Pickup Session (state timeline, answer staff information requests, generate 6-digit collection code with 15-min timer, withdraw claim)
  - `/inbox` — Persistent Recipient Inbox (unread filter, mark read)
  - `/staff` — Staff Desk (listing moderation publish/hide, custody intake/move/missing events, claim review queue with conflict-of-interest guard, atomic 6-digit handover verification + receipt)
  - `/admin` — Campus Administration (membership requests & role grants with last-admin guard, campus locations/collection points, safe worker health status)
  - `/auth` — Sign in, sign up, password reset, campus membership status, and fictional persona switcher. `/auth?demo=guided` adds the fictional headphones walkthrough when demo mode is enabled.
