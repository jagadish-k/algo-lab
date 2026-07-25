# 📋 Platform System Requirements Specification (`REQUIREMENTS.md`)

This document outlines the absolute operating system, hardware, database, execution runtime, and network constraints required to run **DSA Prep Lab** in a private home lab.

---

## 1. Operating System Compatibility

The host operating system must support containerized workloads via Docker Engine (CE).

### Recommended OS Distributions
- **Debian GNU/Linux**: 11 (Bullseye) or 12 (Bookworm) - *Recommended for stability in homelabs*.
- **Ubuntu Server**: 22.04 LTS or 24.04 LTS.
- **Red Hat Enterprise Linux (RHEL)** / **Rocky Linux**: 9+.
- **Proxmox Virtual Environment (PVE)**: 7.x or 8.x (running inside an unprivileged LXC with Nesting enabled).

---

## 2. Hardware Resource Profiles

The footprint of the platform varies based on whether Code Evaluation LLMs are hosted on the same bare-metal host or offloaded to a separate model gateway.

### Tier A: Core Application Only (No Local LLMs)
Suitable if offloading LLM inference to a remote gateway (e.g., OpenAI API, cloud-hosted Ollama, or a separate dedicated AI server).
- **CPU**: 2 Cores (Intel/AMD x86_64 or ARM64v8 e.g., Raspberry Pi 5).
- **RAM**: 4 GB (1.5 GB allocated for PostgreSQL and GORM processes; 2.5 GB swap-backed buffer for sandbox executions).
- **Storage**: 5 GB available NVMe/SSD space.

### Tier B: Full Self-Hosted Suite (Including Local LLM)
Required if hosting both the core application and the `qwen2.5-coder:7b` model locally via Ollama.
- **CPU**: 4 Cores+ (supporting AVX2 instruction sets for faster CPU inference).
- **RAM**: 16 GB DDR4/DDR5 (8 GB dedicated exclusively to Ollama model layers).
- **Storage**: 25 GB available NVMe space (to accommodate OS, Docker layers, and the ~4.7 GB quantized LLM weights).
- **GPU (Optional but recommended)**: Dedicated NVIDIA GPU supporting CUDA Compute Capability 6.0+ (e.g., Tesla T4, GTX 1080, RTX 3060/4060) with at least 8 GB of VRAM.

---

## 3. Host Dependencies & Versions

Before spinning up the multi-container configuration, ensure the following tools are active on the host:

| Dependency | Minimum Version | Verified Stable Version | Purpose |
| :--- | :--- | :--- | :--- |
| **Docker Engine** | `20.10.0` | `26.1.4` | Containerization runtime |
| **Docker Compose** | `2.10.0` | `2.27.0` | Service orchestration |
| **PostgreSQL** | `15.0` | `16.3` | DB layer |
| **Node.js** (for local dev) | `20.0.0` | `20.14.0` | Sidecar execution testing |
| **Go** (for local dev) | `1.22.0` | `1.25.12` | Backend compilation |

---

## 4. Multi-language Execution Runtimes

The execution sidecar sandbox drops privileges to an unprivileged user. It supports:

- **JavaScript & TypeScript**: Evaluated programmatically via **Vitest** (v1.4.0+) compiling to standard EcmaScript Modules (ESM).
- **Python 3**: Verified with Python `3.10.x` / `3.11.x` and `pytest` (v7.x+).
- **Elixir**: Verified with Elixir `1.15.x` running on Erlang/OTP `26`.
- **Clojure**: Verified with Clojure `1.11.x` and standard `openjdk-17-jre`.

---

## 5. Security & Isolation Constraints

To protect the host machine from malicious or buggy code submissions, the platform enforces:

1. **User Isolation**: Code processes execute under a restricted non-root `sandboxuser` belonging to `sandboxgroup`.
2. **Read-only Mounts**: Host volumes are never mounted inside execution scopes. All files are written to transient directories (`/tmp/algo-runner/*`) which are automatically wiped via `rmSync` upon test suite completion.
3. **Idle Process Reaper**: The 30-minute idle daemon verifies inactivity and gracefully executes `process.exit(0)` to prevent lingering memory leaks.

---

## 6. Network Ports Mapping

The default compose file allocates the following local ports:

- **Port 3000**: React 19 Vite Frontend web interface (accessible from local LAN).
- **Port 8080**: Go Gin core backend API endpoints.
- **Port 8081**: Node warm sandbox executor sidecar API.
- **Port 5432**: PostgreSQL GORM database instance.
- **Port 11434**: Optional local Ollama model container.
