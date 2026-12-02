# Dockerfile para backend Fastify
# Build stage
FROM node:20-alpine AS builder
WORKDIR /app
COPY backend/package*.json ./
RUN npm ci --only=production

# Production stage
FROM node:20-alpine
WORKDIR /app
COPY --from=builder /app/node_modules ./node_modules
COPY backend/ ./
COPY shared/ ./shared/
COPY shared/ /shared/
ENV NODE_ENV=production
EXPOSE 8080
CMD ["node", "server.js"]