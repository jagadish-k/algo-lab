# 🏛 Architecture Decision Records (`ADR.md`)

This document records the architectural and technology decisions made during the design and development of the **DSA Prep Lab** platform.

---

## ADR 1: Choose Go with Gin for Core API Engine over Node.js/Express

### Context
We needed a highly performant, type-safe, and low-latency API server to orchestrate database operations, manage authentication, generate dynamic visualizer matrices, and proxy sidecar execution.

### Alternatives Considered
1. **Node.js (NestJS / Express)**: Easy to share TS models between backend and frontend.
2. **Rust (Axum / Actix-web)**: Maximum speed and memory efficiency, but longer compilation cycles.
3. **Go (Gin Gonic)**: Light, super-fast, and compiles to a native unprivileged static binary.

### Decision
Choose **Go (Golang)** with **Gin** web framework.

### Consequences
- **Pros**:
  - **Memory Footprint**: Average Go binary uses less than 25 MB of RAM in homelabs, compared to >120 MB for Node/NestJS.
  - **Concurrent Performance**: Go's native goroutines provide scalable connection handling with minimal resources.
  - **Single Artifact**: Compiles directly into a small standalone binary, simplifying Alpine-based Docker images.
- **Cons**:
  - Cannot share model definitions natively with Vite TypeScript frontend without code generation.

---

## ADR 2: Implement Programmatic Execution Sandbox Sidecar over Direct OS Execution

### Context
The platform must support running user-submitted code in JavaScript, TypeScript, Python, Elixir, and Clojure. Running arbitrary student code directly on the host or inside the core server is a security risk (e.g. system command injection, host directory traversal, resource exhaustion).

### Alternatives Considered
1. **Direct Execution on API host**: Highly unsafe; can delete database volumes.
2. **KVM / Firecracker microVMs**: Excellent isolation, but too heavy and complex for basic single-machine homelabs.
3. **Restricted Docker Sidecar Engine (Chosen)**: Code is sent to a separate container running under an unprivileged `sandboxuser` group.

### Decision
Choose **Restricted Docker Sidecar Container running Node/TypeScript with programmatic sub-process reapers**.

### Consequences
- **Pros**:
  - **Isolation**: Submissions are isolated inside the sidecar network scope and cannot touch the PostgreSQL data volumes.
  - **Warm Sandbox Performance**: Programmatic execution avoids the cold-start latencies of spinning up a brand-new container for every request.
  - **Memory Stewardship**: An idle timeout daemon spins down the node container process if inactive for 30 minutes, preserving homelab RAM.
- **Cons**:
  - The sidecar container needs pre-installed packages (Node, Python, Elixir, Clojure) which increases the sidecar image size slightly (~500 MB).

---

## ADR 3: Embed Tldraw over Excalidraw for System Design Whiteboard

### Context
The System Design practice board requires an infinite canvas drawing tool that can load layout blueprints (Rate limiters, Shorteners), serialize state, and support mouse/touch controls.

### Alternatives Considered
1. **Excalidraw**: Popular sketch-style library, but harder to embed and lacks standard, unstyled programmatic store events.
2. **Tldraw (Chosen)**: A developer-first, unstyled whiteboard SDK for React with excellent local persistence hooks and straightforward snapshot JSON extraction APIs.

### Decision
Embed **Tldraw SDK** as our native system design whiteboard engine.

### Consequences
- **Pros**:
  - **Rich API**: The Tldraw editor allows us to programmatic delete/create shapes dynamically on load templates.
  - **Serialization**: Saving to database is as simple as fetching a state snapshot via `editor.store.getSnapshot()` and writing it to GORM.
  - **Responsive**: Perfectly optimized for high-density mobile and desktop multi-pane views.
- **Cons**:
  - Adds ~200 KB to the built frontend production JavaScript bundle.

---

## ADR 4: Choose PostgreSQL over SQLite for Persisted Structures

### Context
We needed a database layer to store profiles, questions, diagrams, and code run logs.

### Alternatives Considered
1. **SQLite**: File-based, simple. However, it locks during concurrent write steps and has poor support for distributed scaling.
2. **PostgreSQL (Chosen)**: Standard database, fully compatible with Proxmox VE backups, supports concurrent transactions, and has native JSONB data types.

### Decision
Choose **PostgreSQL 16 Alpine** container.

### Consequences
- **Pros**:
  - **Concurrent Isolation**: Safely handles concurrent user profile updates and diagram persistence without locking.
  - **Scalability**: Allows scaling out the application containers in more advanced Proxmox environments.
  - **Integrations**: GORM supports deep postgres schema drivers natively.
- **Cons**:
  - Requires running a separate container and volume mount.
