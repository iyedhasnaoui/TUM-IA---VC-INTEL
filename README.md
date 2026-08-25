# VC Intel — AI-Powered Venture Capital Intelligence Platform

> Built for the Yellow x Tumai Hackathon

VC Intel transforms raw call notes and meeting transcripts into structured investment intelligence. Drop in a transcript, and the platform automatically extracts startup profiles, scores deals, discovers competitors, surfaces market gaps, and generates action items — all powered by Claude AI and semantic search.

---

## Table of Contents

- [Overview](#overview)
- [Features](#features)
- [Tech Stack](#tech-stack)
- [Architecture](#architecture)
- [Getting Started](#getting-started)
- [Environment Variables](#environment-variables)
- [Database Setup](#database-setup)
- [Core Workflows](#core-workflows)
- [Pages & Components](#pages--components)
- [Scoring Model](#scoring-model)
- [Project Structure](#project-structure)

---

## Overview

Venture capitalists take hundreds of calls per year and struggle to turn unstructured notes into actionable insights. VC Intel solves this by letting VCs paste raw call transcripts or handwritten notes into the platform. Within seconds, Claude AI extracts a structured company profile, scores the startup across four dimensions, flags suspicious claims, infers action items, and maps the company against similar startups already in the database.

The platform also lets VCs search for any startup by name — even one they haven't spoken with yet — and instantly discover its competitors, see who's already in the portfolio, and identify underexplored market segments worth investigating.

---

## Features

### Note Intelligence
- **Transcript Parsing** — Paste any unstructured call notes and Claude extracts: company name, market, summary, business model, strengths, and weaknesses.
- **Trust Scoring** — Each claim in a startup's notes is flagged as `realistic`, `uncertain`, or `suspicious`. The startup receives a trust label: **Strong**, **Consistent**, **Uncertain**, or **Weak**.
- **Todo Extraction** — Action items are pulled from notes automatically, including implicit ones Claude infers from context, each tagged with urgency (`today`, `week`, or `later`).

### Market Discovery
- **Competitor Discovery** — Search any startup name and Claude web-searches to find 5–6 competitors in the same space, each scored for growth potential and differentiation.
- **Portfolio Cross-Reference** — Discovered companies are automatically matched against the database. Existing portfolio companies appear in green ("From your notes"); new discoveries appear in amber ("Suggested companies").
- **Semantic Similarity** — OpenAI embeddings and pgvector power fuzzy matching so semantically similar companies surface even without exact name matches.

### Gap Analysis
- **Market Gap Detection** — Claude analyzes which sectors are covered in the portfolio and web-searches for trending markets that aren't. Each gap surfaces with: market size, CAGR, win probability, time horizon, example companies, and projected ROI.
- **Sector Coverage Map** — Visual breakdown of which of the 7 industry categories (AI/ML, Fintech, Healthcare, Climate, Security, Dev Tools, Logistics) are represented.

### Visualizations
- **Investment Map (Bubble Chart)** — Plots every company on a 2D axis: X = market opportunity, Y = defensibility. Bubble size represents overall score; color represents trust level. Four labeled quadrants: niche, category leader, crowded, early stage.
- **Score Bar Chart** — Ranks all portfolio companies by score as a vertical bar chart, color-coded by trust.
- **Semantic Map** — Uses PCA dimensionality reduction on score vectors (or full embeddings when available) to cluster startups by similarity. Bubbles are colored by industry category.
- **Embedding Map** — Full-page semantic visualization using real OpenAI 1536-dimensional embeddings reduced to 2D via power-iteration PCA.

### Filtering & Management
- **Subscore Filters** — Slider-based filters for Growth, Trust, Differentiation, and Market Size to narrow the investment map.
- **Todo Panel** — Persistent action item list with manual entry, urgency tags, and a collapsible completed section.
- **Search History** — Recent search queries shown as clickable pills for quick re-access.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 19, Vite 8, React Router 7 |
| Styling | Tailwind CSS 3, custom navy palette, Inter font |
| AI (LLM) | Anthropic Claude Sonnet 4.6 |
| AI (Embeddings) | OpenAI text-embedding-3-small (1536 dims) |
| Database | Supabase (PostgreSQL + pgvector) |
| Similarity Search | pgvector `<=>` cosine distance via RPC |
| Dimensionality Reduction | Custom power-iteration PCA (client-side) |

---

## Architecture

```
┌──────────────────────────────────────────────────────┐
│                     React Frontend                   │
│  InvestmentMap · StartupDetail · GapsPage ·          │
│  EmbeddingMap · MarketMap · NoteInput                │
└────────────┬────────────────────────┬────────────────┘
             │                        │
    ┌────────▼────────┐      ┌────────▼────────┐
    │   Claude API    │      │   OpenAI API    │
    │  (Sonnet 4.6)   │      │  (Embeddings)   │
    │                 │      │                 │
    │ • Extract notes │      │ • 1536-dim vec  │
    │ • Score trust   │      │ • Similarity    │
    │ • Extract todos │      │   search        │
    │ • Discover mkt  │      └────────┬────────┘
    │ • Find gaps     │               │
    └────────┬────────┘      ┌────────▼────────┐
             │               │    Supabase     │
             └───────────────►                 │
                             │ • startups      │
                             │ • notes         │
                             │ • todos         │
                             │ • market_maps   │
                             │ • embeddings    │
                             │   (pgvector)    │
                             └─────────────────┘
```

### Data Flow

**Upload a note:**
1. User pastes transcript → Claude extracts startup profile
2. Claude scores trust & flags claims
3. Claude extracts action items with urgency levels
4. Profile saved to Supabase `startups` table
5. OpenAI generates embedding → stored in pgvector column
6. Todos saved to `todos` table

**Search a startup:**
1. Text search against the database
2. If not found: Claude web-searches to enrich the profile
3. Claude discovers 5–6 competitors in the same market
4. Each competitor cross-referenced against existing notes
5. Matches scored with cosine similarity; new companies displayed as suggestions
6. Calibration-anchored scoring applied using peer startups as reference points

**Find market gaps:**
1. All markets from notes collected
2. Claude compares covered sectors against trending markets (via web search)
3. Returns 5 opportunities ranked by urgency and return potential

---

## Getting Started

### Prerequisites

- Node.js 18+
- A [Supabase](https://supabase.com) project with the pgvector extension enabled
- An [Anthropic API key](https://console.anthropic.com)
- An [OpenAI API key](https://platform.openai.com)

### Installation

```bash
git clone https://github.com/your-org/vc-intel.git
cd vc-intel
npm install
```

### Configure environment variables

Copy the example below into a `.env` file at the project root:

```env
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key
VITE_ANTHROPIC_KEY=sk-ant-...
VITE_OPENAI_KEY=sk-...
```

### Run the database setup

In your Supabase SQL editor, run the contents of `supabase-setup.sql` to create all tables, enable pgvector, and register the similarity search function.

### Start the dev server

```bash
npm run dev
```

The app runs at `http://localhost:5173`. The Vite dev server proxies `/api/claude` requests to the Anthropic API.

---

## Environment Variables

| Variable | Description |
|---|---|
| `VITE_SUPABASE_URL` | Your Supabase project URL |
| `VITE_SUPABASE_ANON_KEY` | Supabase anonymous (public) key |
| `VITE_ANTHROPIC_KEY` | Anthropic API key for Claude |
| `VITE_OPENAI_KEY` | OpenAI API key for embeddings |

> **Note:** API keys are used directly in the browser for this hackathon demo. For production, route all AI calls through a server-side backend and never expose secret keys to the client.

---

## Database Setup

Run `supabase-setup.sql` in your Supabase SQL editor. It creates the following schema:

### Tables

**`startups`** — Core company profiles

| Column | Type | Description |
|---|---|---|
| `id` | uuid | Primary key |
| `name` | text | Company name |
| `summary` | text | One-line description |
| `business_model` | text | Revenue/go-to-market model |
| `market` | text | Target market or industry |
| `strengths` | text[] | List of competitive advantages |
| `weaknesses` | text[] | List of risks or gaps |
| `scores` | jsonb | `{ growth, differentiation, market_size, trust, overall }` |
| `trust_label` | text | `strong` / `consistent` / `uncertain` / `weak` |
| `trust_reason` | text | Claude's rationale for trust label |
| `claim_flags` | jsonb[] | Array of `{ claim, flag, reason }` |
| `embedding` | vector(1536) | OpenAI embedding for similarity search |
| `source` | text | `notes` (uploaded) or `suggested` (AI-discovered) |
| `created_at` | timestamp | Creation timestamp |

**`todos`** — Action items

| Column | Type | Description |
|---|---|---|
| `id` | uuid | Primary key |
| `task` | text | The action item |
| `company` | text | Associated company name |
| `urgency` | text | `today` / `week` / `later` |
| `implicit` | boolean | True if AI-inferred (not explicitly stated) |
| `source_quote` | text | Quote from notes that triggered the todo |
| `done` | boolean | Completion status |

**`notes`** — Raw input transcripts

**`market_maps`** — Cached market discovery results

### Functions

**`match_startups(query_embedding vector, match_count int)`** — Returns the top N most similar startups using cosine distance (`<=>`), used for semantic search and scoring calibration.

---

## Core Workflows

### 1. Upload Notes

Click **Upload Notes** in the nav bar → paste your call transcript → click **Extract Intelligence**.

The pipeline runs in 4 steps shown on a progress overlay:
1. Extract startup profile
2. Extract action items
3. Score claims & assign trust label
4. Save to database + generate embedding

On completion, you see the extracted company name, trust label, and number of action items found. Click **View on map** to go to the dashboard.

### 2. Search & Discover

Use the search bar on the Investment Map. Type any startup name — even one not in your notes.

- If the company exists in your database, it's shown as an exact match.
- If not, Claude web-searches to build a profile and discovers its competitors.
- Results are split: **From your notes** (existing portfolio) vs. **Suggested companies** (new discoveries).
- Use the sort pills (Overall / Growth / Trust / Differentiation / Market) to re-rank results.

### 3. Analyze Market Gaps

Navigate to **Market Gaps** in the nav bar. Click **Find Opportunities** to trigger gap analysis.

Claude reviews which markets you've invested in and identifies 5 underexplored opportunities, each with:
- Urgency label (hot / emerging / watch)
- Market size and CAGR
- Win probability bar
- Time horizon and projected ROI range
- Example companies already active in the space

### 4. Explore the Semantic Map

Click **Investment Map** in the nav to see the bubble chart and bar chart visualizations. The semantic map panel groups companies by AI/embedding similarity, colored by industry category. Click any bubble to go to the full company detail page.

---

## Pages & Components

### Pages

| Route | Page | Description |
|---|---|---|
| `/` | `InvestmentMap` | Main dashboard: bubble chart, bar chart, semantic map, search, filters, todos |
| `/startup/:id` | `StartupDetail` | Full company profile: scores, trust, claims, todos, business model |
| `/embedding-map` | `EmbeddingMap` | Full-page semantic visualization of all companies |
| `/gaps` | `GapsPage` | Market gap analysis and opportunity cards |

### Key Components

| Component | Description |
|---|---|
| `Nav` | Top navigation bar with live stats (tracked, suggested, avg score, hot sector) |
| `StartupCard` | Compact company card with overall score, 4 subscores, trust badge, similarity % |
| `BubbleChart` | 2D bubble chart (market size vs. defensibility) with quadrant labels and hover tooltips |
| `NotesBarChart` | Vertical bar chart of all portfolio companies ranked by score |
| `SemanticMapPanel` | PCA-based 2D semantic clustering, colored by industry category |
| `GapDetection` | AI opportunity discovery with urgency, ROI, and market metadata |
| `SubScoreFilters` | Range sliders for Growth, Trust, Differentiation, Market Size |
| `TodoPanel` | Action item list with urgency indicators, manual entry, and completion tracking |
| `TrustBadge` | Color-coded trust label pill (Strong / Consistent / Uncertain / Weak) |
| `ScoreBar` | Horizontal score bar with label and color |
| `LoadingOverlay` | Step-progress modal for multi-stage AI operations |

---

## Scoring Model

Each startup is scored across four dimensions (0–100):

| Dimension | Weight | Description |
|---|---|---|
| Growth | 35% | Revenue growth signals, trajectory, TAM expansion |
| Market Size | 25% | Total addressable market and accessibility |
| Differentiation | 20% | Competitive moat, uniqueness, IP/network effects |
| Trust | 20% | Claim credibility based on notes analysis |

**Overall score formula:**

```
base_score = 0.35 × growth + 0.25 × market + 0.20 × differentiation + 0.20 × trust
```

**Calibration:** When similar startups exist in the database, their scores act as anchors. The final score is a weighted blend of the raw Claude score and the peer-adjusted score, using cosine similarity as the blend weight. This prevents score inflation and keeps rankings consistent across the portfolio.

---

## Industry Categories

The platform automatically categorizes startups into one of 7 sectors using keyword matching:

| Category | Color | Example Keywords |
|---|---|---|
| AI & ML | Purple | LLM, ML, neural, embeddings, inference, computer vision |
| Fintech | Emerald | Payment, treasury, lending, accounting, banking |
| Healthcare | Rose | Clinical, pharma, biotech, FDA, genomic, diagnostics |
| Climate | Green | Carbon, sustainability, renewable, ESG, cleantech |
| Security | Red | Cybersecurity, fraud, compliance, zero-trust, SOC |
| Dev Tools | Blue | DevOps, infrastructure, CI/CD, cloud, API, SDK |
| Logistics | Amber | Fleet, supply chain, delivery, warehouse, fulfillment |

---

## Project Structure

```
vc-intel/
├── src/
│   ├── components/
│   │   ├── Nav.jsx               # Top navigation bar
│   │   ├── StartupCard.jsx       # Company preview card
│   │   ├── ScoreBar.jsx          # Score progress bar
│   │   ├── TrustBadge.jsx        # Trust label pill
│   │   ├── BubbleChart.jsx       # 2D investment map
│   │   ├── NotesBarChart.jsx     # Score ranking bar chart
│   │   ├── SemanticMapPanel.jsx  # PCA semantic cluster map
│   │   ├── SubScoreFilters.jsx   # Slider-based score filters
│   │   ├── TodoPanel.jsx         # Action items list
│   │   ├── LoadingOverlay.jsx    # Multi-step progress modal
│   │   └── GapDetection.jsx      # Opportunity discovery cards
│   ├── pages/
│   │   ├── InvestmentMap.jsx     # Main dashboard (/)
│   │   ├── StartupDetail.jsx     # Company detail (/startup/:id)
│   │   ├── EmbeddingMap.jsx      # Semantic map (/embedding-map)
│   │   ├── GapsPage.jsx          # Gap analysis (/gaps)
│   │   ├── NoteInput.jsx         # Upload modal
│   │   └── MarketMap.jsx         # Standalone market discovery
│   ├── lib/
│   │   ├── claude.js             # All Claude AI calls
│   │   ├── embeddings.js         # OpenAI embedding generation & search
│   │   ├── supabase.js           # Supabase client
│   │   ├── categories.js         # Industry category detection
│   │   └── pca.js                # Client-side PCA dimensionality reduction
│   ├── App.jsx                   # Router, app shell, modal state
│   ├── main.jsx                  # React entry point
│   └── index.css                 # Tailwind base + custom scrollbar
├── supabase-setup.sql            # Full database schema + pgvector setup
├── index.html                    # HTML entry point
├── vite.config.js                # Vite config + API proxy
├── tailwind.config.js            # Custom navy color palette
├── postcss.config.js
├── eslint.config.js
└── package.json
```

---

## Hackathon Notes

This project was built for the **Yellow x Tumai Hackathon**. Several production shortcuts were taken intentionally:

- **RLS is disabled** on Supabase tables — re-enable row-level security before any production deployment.
- **API keys are exposed client-side** via `VITE_` env vars — move all AI calls to a server-side backend for production.
- The Vite proxy (`/api/claude`) and the `anthropic-dangerous-direct-browser-access` header are used to bypass CORS for the hackathon demo only.

---

## License

MIT
