# Base Node image
FROM node:25-alpine AS builder

WORKDIR /app

# Install dependencies first (leverage caching)
COPY package.json package-lock.json* ./
RUN npm ci

# Copy application files
COPY . .

# Build production bundle
RUN npm run build

# Runner stage
FROM node:25-alpine AS runner

WORKDIR /app
ENV NODE_ENV=production

# Copy built package and server setup
COPY --from=builder /app/package.json ./
COPY --from=builder /app/package-lock.json ./
COPY --from=builder /app/.next ./.next
COPY --from=builder /app/public ./public
COPY --from=builder /app/node_modules ./node_modules

EXPOSE 3000

# Start server
CMD ["npm", "start"]
