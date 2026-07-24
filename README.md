# 📘 DSA Prep Lab: Homelab Algorithmic & System Design Practice Suite

DSA Prep Lab is a self-hosted, privacy-first, and highly extensible learning platform designed for software engineers (with a dedicated focus on Frontend-centric technologies) to master Data Structures, Algorithms (DSA), and System Design.

By running entirely within your homelab, it eliminates SaaS subscription lock-ins, secures code privacy, and leverages a local self-hosted Large Language Model (Ollama) to deliver custom evaluations, code quality analysis, and step-by-step non-spoiler hints.

---

## 🏗️ System Architecture & Component Mapping

```
                                  +-----------------------+
                                  |     React UI (Vite)   |
                                  |     Port: 3000        |
                                  +-----------+-----------+
                                              |
                                              | HTTPS / JSON
                                              v
                                  +-----------------------+
                                  |   Go Core API Server  |
                                  |   Port: 8080          |
                                  +----+---------+-----+--+
                                       |         |     |
                         Database GORM |         |     | HTTP / Docker Engine
                         PostgreSQL    |         |     |
                                       v         |     +-------------------------+
                                 +----------+    | HTTP / Ollama JSON API        |
                                 | Postgres |    v                               v
                                 |  DB      |  +--------------------+  +--------------------+
                                 |  5432    |  | Ollama (Local LLM) |  | Execution Sidecar  |
                                 +----------+  | Port: 11434        |  | Port: 8081         |
                                               +--------------------+  +--------------------+
```

### 1. Frontend (`/frontend`)
* **Framework**: React 19, TypeScript, Vite.
* **Styling**: Tailwind CSS v4 for a beautiful dashboard layout.
* **Editor**: Integrated CodeMirror 6 with support for JavaScript, TypeScript, Python 3, Elixir, and Clojure.
* **Whiteboard**: Built-in interactive infinite drawing canvas powered by Tldraw.
* **DP visualizer**: Real-time bottom-up matrix tabulation step-by-step calculator for Longest Common Subsequence (LCS).

### 2. Backend (`/backend`)
* **Framework**: Go (Golang) + Gin routing engine.
* **Database Driver**: GORM with PostgreSQL driver.
* **Auth**: Secure JWT tokens with verified Google Sign-In and immediate database-backed JWT Guest mode auto-sessions.
* **DP Generator**: Core tabulation step calculator is run on the backend to be client framework-agnostic.

### 3. Execution Sidecar (`/sidecar`)
* **Framework**: Node 20 (ESM) + TypeScript API service.
* **Languages Supported**: JavaScript/TypeScript (Vitest), Python 3 (pytest), Elixir (ExUnit), Clojure (clojure.test).
* **Security**: Container automatically drops execution privileges to a non-root, restricted system OS user (`sandboxuser`).
* **Timer Daemon**: Incorporates a 30-minute idle inactivity shutdown daemon.
* **Scaling**: If a container is occupied, it returns HTTP 423 to signal the core server to spin up another sandbox.

---

## 🖥️ Homelab Host Requirements

### Recommended Hardware Specs
* **CPU**: Minimum 4 physical cores (e.g., Intel Xeon, AMD EPYC, or consumer Ryzen/Core i5+).
* **RAM**:
  - **8 GB**: Basic execution runtimes and core server.
  - **16 GB+**: Highly recommended if running Ollama with local parameter inference (e.g., 7B models).
* **Storage**: 25 GB SSD space (additional allocation recommended for caching LLM weights).
* **GPU (Optional)**: NVIDIA/Tesla GPU acceleration (e.g., GTX 1080, RTX 3060, or Tesla T4/P4) for sub-second local inference.

### Operating System & Environment
* **OS**: Ubuntu Server 22.04 LTS, Debian 12, or Proxmox VE Hypervisor.
* **Dependencies**: Docker Engine `24.0.0+` and Docker Compose `2.20.0+`.

---

## 📦 Homelab Setup & Deployment Guides

### Option A: Standard Docker Compose (Recommended)

1. Clone the repository and navigate into the folder:
   ```bash
   git clone https://github.com/jagadish-k/algo-lab.git
   cd algo-lab
   ```

2. Boot the services:
   ```bash
   docker compose up -d --build
   ```

3. Setup local model weights inside Ollama:
   ```bash
   docker exec -it algolab-ollama ollama pull qwen2.5-coder:7b
   ```

4. Access the platforms:
   - **Frontend UI Workspace**: http://localhost:3000
   - **Core API Server**: http://localhost:8080
   - **Ollama HTTP API**: http://localhost:11434

---

### Option B: Proxmox VE / LXC Container Setup

If you prefer deploying in Proxmox VE using an LXC Container:

1. **Create LXC Container**:
   - Choose a Debian/Ubuntu template.
   - Assign 4 cores, 8-16 GB RAM, and at least 20 GB Disk.
2. **Enable Nesting & Docker support**:
   - In Proxmox Web UI, select your LXC container -> **Options** -> **Features** -> Check **Nesting** (required for Docker inside LXC).
   - Alternatively, append the following parameters to your LXC config file `/etc/pve/lxc/<id>.conf` on the Proxmox host:
     ```text
     features: nesting=1
     ```
3. **Mount Host GPU (For LLM acceleration)**:
   - To pass through your NVIDIA card to the LXC container, add these lines to `/etc/pve/lxc/<id>.conf`:
     ```text
     lxc.cgroup2.devices.allow: c 195:* rwm
     lxc.cgroup2.devices.allow: c 509:* rwm
     lxc.mount.entry: /dev/nvidia0 dev/nvidia0 none bind,optional,create=file
     lxc.mount.entry: /dev/nvidiactl dev/nvidiactl none bind,optional,create=file
     lxc.mount.entry: /dev/nvidia-modeset dev/nvidia-modeset none bind,optional,create=file
     lxc.mount.entry: /dev/nvidia-uvm dev/nvidia-uvm none bind,optional,create=file
     ```
4. **Boot LXC and install Docker**:
   ```bash
   apt-get update && apt-get install -y docker.io docker-compose
   ```
5. Follow the standard Docker Compose setup instructions above inside your LXC console!

---

## 🛠️ Administrative & LLM Configuration

The suite has a secure **Administrative settings panel** available inside the UI if logged in as an administrator. It allows you to:
- Change the URL of your Model Gateway (e.g., pointing it to a remote Ollama server, LocalAI, or custom OpenAI-compatible endpoint).
- Specify custom model parameter names (e.g. `qwen2.5-coder:7b` or `deepseek-coder:6.7b`).
- Configure custom sidecar runner service routes if you are hosting multiple containers.

These settings are persisted dynamically in the PostgreSQL database, making model upgrades simple without rebooting the backend.

---

## 📚 Seeded Frontend Problems included
* **Custom Promises**: Implement `.then`, `.catch`, `.resolve`, and `.reject` compliance tests.
* **Debounce with Options**: Debounce supporting leading and trailing suppression windows, cancellation, and flushing.
* **Deep Clone with Circular Support**: High-performance deep cloner supporting cycle mapping lists.
* **Virtual DOM Parser**: Logical VNode `h` mapping helper and complete browser document `render` handler.
* **LCS Dynamic Visualizer**: Interactive step iteration matrix tracker showing bottom-up tabulation path tracing.
