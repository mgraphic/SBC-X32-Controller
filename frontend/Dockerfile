FROM node:22-bookworm-slim AS build
WORKDIR /app/frontend
COPY frontend/package*.json ./
RUN npm install
COPY frontend/angular.json frontend/tsconfig.json frontend/ngsw-config.json ./
COPY frontend/branding* ./
COPY frontend/src ./src
COPY shared /app/shared
RUN node branding.mjs
RUN npm run build
FROM nginx:alpine
COPY frontend/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/frontend/dist/app/browser /usr/share/nginx/html
