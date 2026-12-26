# syntax=docker/dockerfile:1

FROM node:22-alpine AS build
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . ./

# Bản đóng gói Docker chạy Live 100% qua Nginx reverse proxy (/api/ -> backend:8080)
ARG VITE_API_BASE_URL=http://localhost:3000
ARG VITE_USE_MOCK=false
ARG VITE_ENFORCE_ROUTE_GUARD=true

ENV VITE_API_BASE_URL=${VITE_API_BASE_URL}
ENV VITE_USE_MOCK=${VITE_USE_MOCK}
ENV VITE_ENFORCE_ROUTE_GUARD=${VITE_ENFORCE_ROUTE_GUARD}

RUN npm run build

FROM nginx:1.27-alpine AS runtime
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 80

HEALTHCHECK --interval=15s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- http://127.0.0.1/ >/dev/null 2>&1 || exit 1
