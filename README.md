# 🔬 DSA Prep Lab: Interactive Self-Hosted Homelab Companion

Welcome to **DSA Prep Lab**—a privacy-first, highly extensible, and developer-centric playground designed specifically for software engineers (with rich, pre-seeded support for Frontend developers) to master Data Structures, Algorithms (DSA), and System Design.

Built using open-source primitives and engineered for performance-sensitive home environments, it enables you to escape subscription lock-ins, execute tests in a warm multi-language code sidecar, and evaluate code with self-hosted Local LLM gateways.

---

## 🏗 System Architecture & Flowchart

```
                          +-------------------------------+
                          |    React 19 SPA (Vite)        |
                          |    Port: 3000                 |
                          +---------------+---------------+
                                          |
                                          | HTTPS JSON
                                          v
                          +-------------------------------+
                          |    Go Gin Core API Engine     |
                          |    Port: 8080                 |
                          +---+-----------+-----------+---+
                              |           |           |
             PostgreSQL GORM  |           |           | REST JSON
             Data Persistence |           |           |
                              v           v           v
                        +----------+  +----------+  +-------------------+
                        | Postgres |  | Ollama   |  | Execution Sidecar |
                        | DB: 5432 |  | LLM:11434|  | Engine: 8081      |
                        +----------+  +----------+  +-------------------+
```

### 1. Frontend (Vite + React 19)
- Fully typed in TypeScript compiling with strict options (no unchecked `any`).
- Styled with **Tailwind CSS v4** and Lucide icons.
- Built-in **CodeMirror 6** editor and **Tldraw** infinite canvas whiteboard.

### 2. Backend (Go Gin Engine)
- Supercharged Gin REST routing layer.
- **GORM** schema bindings for users, gamification profile achievements, submissions, and whiteboards.
- Standard **JWT claims validation** for both Google OAuth and automatic database-provisioned instant offline Guest sessions.
- Core dynamic calculation of **Longest Common Subsequence (LCS)** states sent to the frontend for visualization.

### 3. Execution Sidecar (Node 20 ESM)
- Programmatic runner container dropping to a restricted, non-root `sandboxuser` after start.
- Programmatic assertion suites for:
  - **JavaScript/TypeScript**: Runs via Vitest.
  - **Python 3**: Runs via pytest.
  - **Elixir**: Runs via ExUnit.
  - **Clojure**: Runs via clojure.test.
- **Auto-Shutdown Daemon**: Monitors runtime requests; if idle for more than 30 minutes, it automatically spins down the sidecar process to preserve local homelab resources.

---

## 🖥 Homelab Hardware Requirements

To experience low-latency code execution and fast local inference, configure your setup according to the guidelines below:

### 1. Minimum Host Specifications (Light Evaluation / Remote Gateway)
- **CPU**: 2 Cores (Intel/AMD x86_64 or ARM64)
- **RAM**: 4 GB
- **Storage**: 10 GB SSD

### 2. Recommended Host Specifications (Full Self-Hosted LLM Integration)
- **CPU**: 4 Cores+
- **RAM**: 16 GB+ (Required for Ollama `qwen2.5-coder` or similar models)
- **Storage**: 40 GB NVMe SSD
- **GPU (Optional but highly recommended)**: NVIDIA Pascal/Turing/Ampere cards (e.g. GTX 1080, RTX 3060, Tesla T4) with 8 GB+ VRAM.

---

## 🐳 Step-by-Step Installation (Beginner Friendly)

Setting up **DSA Prep Lab** in your homelab takes less than 5 minutes.

### Step 1: Pre-requisites
Make sure you have Docker and Docker Compose installed:
```bash
docker --version
docker compose version
```

### Step 2: Spin Up Services
Clone this repository to your host server and run:
```bash
docker compose up -d --build
```
This single command automatically pulls, compiles, links, and launches all containers:
- Frontend on [http://localhost:3000](http://localhost:3000)
- Backend API on [http://localhost:8080](http://localhost:8080)
- Runner Sidecar on [http://localhost:8081](http://localhost:8081)

### Step 3: Run LLM Models
If hosting Ollama locally on your server:
```bash
docker run -d -v ollama:/root/.ollama -p 11434:11434 --name ollama ollama/ollama
docker exec -it ollama ollama run qwen2.5-coder:7b
```

---

## 🛠 Proxmox VE & LXC Sizing Instructions

For bare-metal homelabs utilizing **Proxmox Virtual Environment (PVE)**, running inside a lightweight **LXC Container** is highly recommended to minimize virtualization overhead.

### 1. Sizing Parameters
- **Template**: Alpine Linux (latest) or Ubuntu Server 22.04 LTS.
- **CPU**: 4 Cores (Type: `host`)
- **RAM**: 8 GB RAM (or 16 GB if compiling runtimes locally)
- **Swap**: 2 GB

### 2. Privilege Configurations
To enable Docker inside your LXC container safely:
- Under **LXC Options**, enable:
  - **Nesting**: `Yes` (Required to run Docker containers inside LXC)
  - **Privileged**: `No` (Unprivileged is much safer; ensure nesting is active)
- Alternatively, add the following parameters manually to `/etc/pve/lxc/<CONTAINER_ID>.conf`:
  ```ini
  features: nesting=1,keyctl=1
  ```

### 3. Optional: GPU Pass-through for Ollama
If passing an NVIDIA graphics card to an LXC container for GPU-accelerated local LLM evaluation:
1. Install NVIDIA drivers on the physical Proxmox host.
2. Bind-mount the driver card nodes to your container conf:
   ```ini
   lxc.cgroup2.devices.allow: c 195:* rwm
   lxc.cgroup2.devices.allow: c 508:* rwm
   lxc.mount.entry: /dev/nvidia0 dev/nvidia0 none bind,optional,create=file
   lxc.mount.entry: /dev/nvidiactl dev/nvidiactl none bind,optional,create=file
   lxc.mount.entry: /dev/nvidia-modeset dev/nvidia-modeset none bind,optional,create=file
   lxc.mount.entry: /dev/nvidia-uvm dev/nvidia-uvm none bind,optional,create=file
   lxc.mount.entry: /dev/nvidia-uvm-tools dev/nvidia-uvm-tools none bind,optional,create=file
   ```

---

## 🎨 Problem Seeding and AI Features

### 🌟 Pre-seeded Frontend Questions
- **Custom Promise Class**: Implementing `MyPromise` from scratch with `.then()`, `.catch()`, `.resolve()`, `.reject()` conforming to the Promise/A+ specs.
- **Advanced Debounce**: Debounce with leading/trailing config options, cancellation, and `.flush()` methods.
- **Deep Cloning**: Supports circular nested node cache detection using weak maps.
- **Virtual DOM Render**: Creating VNode constructs (`h`) and mounting real browser DOM elements (`render`).

### 🤖 LLM Model & Hints Admin Panel
You can customize your LLM endpoints through the application dashboard settings panel. You can configure:
- **Model Endpoint Provider URL** (e.g. `http://ollama:11434/api/generate` or cloud OpenAI API providers).
- **Target LLM Model Name** (e.g. `qwen2.5-coder:7b`).
- The Go Backend forwards code payloads securely, yielding precise Big-O complexities and code reviews.

---

Enjoy late night hacking! 🚀
