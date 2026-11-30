FROM node:20-alpine

WORKDIR /app

# Copy package files first for layer caching
COPY package.json package-lock.json* ./

# Production install only
RUN npm ci --omit=dev 2>/dev/null || npm install --omit=dev

# Copy app source
COPY src/ ./src/
COPY public/ ./public/

# Create /data directory for Docker volume persistence and non-root user
RUN mkdir -p /data && \
    addgroup -g 1001 -S varg && \
    adduser -S varg -u 1001 -G varg && \
    chown -R varg:varg /app /data

USER varg

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost:${PORT:-3000}/healthz || exit 1

CMD ["node", "src/server.js"]
