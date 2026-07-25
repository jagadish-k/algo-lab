# 📘 Product Requirement Document (`PRD.md`) - DSA Prep Lab

## 1. Executive Summary & Vision
**DSA Prep Lab** is an open-source, privacy-first learning engine and playground designed specifically for software developers to master Data Structures, Algorithms (DSA), and System Design.

### Core Goals
- **Eliminate Subscription Lock-In**: Provide a high-fidelity alternative to LeetCode, AlgoExpert, and system design whiteboards that can be self-hosted on bare-metal hardware.
- **Frontend-First Specialization**: Pre-seed the playground with deep JavaScript and TypeScript challenges (e.g., custom Promises, cycle-detecting deep clones, and custom Virtual DOM renders) that evaluate strictly without suppressive compiler settings.
- **Explain, Don't Just Test**: Implement an interactive Dynamic Programming visualizer that models LCS step-by-step using calculation stages executed directly from the Go backend.
- **Privacy-Preserving AI Guidance**: Integrate local Ollama LLMs (`qwen2.5-coder`) for code reviews, time/space complexity audits, and incremental non-revealing hints.

---

## 2. Product Features & User Journey

```
  [User Enters Landing] ---> [Immediate Guest JWT Session] ---> [Dashboard Profile]
                                                                        |
         +--------------------------------------------------------------+
         |
         +--> [Interactive DP LCS Visualizer] ---> [Step Matrix Playback Controls]
         |
         +--> [DSA Code Sandbox Playground]  ---> [CodeMirror 6 Editor] ---> [Vitest Run]
         |                                                                      |
         |                                                                      v
         |                                                              [Ollama AI Review]
         |
         +--> [System Design Arena]           ---> [Tldraw Infinite Canvas] -> [Save to Postgres]
```

### 2.1. User Dashboard & Gamification
- Users can instantly evaluate the platform via a **Guest Mode** which creates transient JWT tokens in the database, or link their profiles securely using **Google OAuth**.
- Tracks solve rates, total points, and achievement badges (e.g. "Promises Wizard", "DP Master").

### 2.2. Interactive Learning Path
- **LCS DP Visualizer**: Provides Play, Pause, Next, and Prev buttons. The React UI renders a color-coded table displaying matched character values, dependency cells, and the optimal backtracking path, calculated and served from the backend.

### 2.3. Multi-Language Runner Sandbox
- Embedded **CodeMirror 6** editor.
- Dropdown support for **TypeScript**, **JavaScript**, **Python 3**, **Elixir**, and **Clojure**.
- Programmable execution outputs returned directly in a slide-out status terminal pane.

### 2.4. System Design Whiteboard
- Embedded **Tldraw** canvas.
- Persistent save-and-load diagrams using PostgreSQL GORM.
- Interactive layout blueprints (URL Shortener snowflake generators, Rate Limiters, WhatsApp queues).

---

## 3. Data Models & GORM Mapping

To support GORM auto-migrations, the application defines the following database architecture:

### 3.1. User Schema
Stores identifiers and administrative authorization statuses.
- `ID`: uint (Primary Key)
- `Email`: string (Unique Index)
- `Name`: string
- `IsAdmin`: bool (Default: false)

### 3.2. Profile Schema
Tracks achievements, solved challenge counts, and JSON-encoded user visual settings.
- `UserID`: uint (Primary Key, uniqueIndex)
- `SolveCount`: int
- `AttemptCount`: int
- `SystemDesignCount`: int
- `Points`: int
- `Preferences`: text (JSON string mapping light/dark mode choices)

### 3.3. Question Schema
algorithmic problem descriptions and startup code blocks.
- `ID`: uint (Primary Key)
- `Title`: string
- `Slug`: string (Unique Index)
- `Description`: text
- `Difficulty`: string (Easy, Medium, Hard)
- `Category`: string
- `IsFrontend`: bool
- `StarterBoilerplates`: text (JSON string containing multi-language boilerplates)
- `TestSuites`: text (JSON payload mapping test assertions)

### 3.4. System Design Diagram Schema
Saves infinite canvas whiteboard snapshot strings.
- `ID`: uint (Primary Key)
- `UserID`: uint (Index)
- `Name`: string
- `Description`: string
- `CanvasJSON`: text (Raw serialized store snapshot)
