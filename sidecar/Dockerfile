# Use official Node 20 Debian slim image as foundation
FROM node:20-slim

# Install system dependencies for all languages
RUN apt-get update && apt-get install -y --no-install-recommends \
    python3 \
    python3-pytest \
    elixir \
    clojure \
    openjdk-17-jre-headless \
    curl \
    && apt-get clean \
    && rm -rf /var/lib/apt/lists/*

# Create a restricted, non-privileged system user for sandboxed runner safety
RUN useradd -m -s /bin/bash sandboxuser

WORKDIR /app

# Copy dependency mappings
COPY package*.json ./
COPY tsconfig.json ./

# Install execution runtimes
RUN npm ci

# Copy TypeScript source code
COPY src/ ./src/

# Compile TypeScript code to ESM
RUN npx tsc

# Change ownership of app directories to sandboxuser
RUN chown -R sandboxuser:sandboxuser /app

# Switch executing environment context to non-root sandboxuser
USER sandboxuser

EXPOSE 8081

# Run Node ESM compiled application
CMD ["node", "dist/runner.js"]
