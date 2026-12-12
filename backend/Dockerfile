FROM node:22-bookworm-slim
WORKDIR /app/backend
COPY backend/package*.json ./
RUN npm ci
COPY backend/tsconfig.json ./
COPY backend/src ./src
COPY shared /app/shared
RUN npm run build && npm prune --omit=dev
CMD ["node","dist/server.js"]
