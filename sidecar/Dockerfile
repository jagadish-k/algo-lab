# Base runtime setup
FROM node:20-alpine

# Install additional runtime dependencies securely
RUN apk update && apk add --no-cache \
    python3 \
    py3-pytest \
    elixir \
    clojure \
    openjdk17-jre \
    bash \
    sudo

# Add unprivileged sandbox user
RUN addgroup -S sandboxgroup && adduser -S sandboxuser -G sandboxgroup

WORKDIR /app

# Copy dependency packages
COPY package.json package-lock.json* ./
RUN npm install

# Copy configuration and sources
COPY tsconfig.json ./
COPY src/ ./src

# Set permissions for unprivileged execution
RUN chown -R sandboxuser:sandboxgroup /app
USER sandboxuser

EXPOSE 8081

CMD ["npm", "start"]
