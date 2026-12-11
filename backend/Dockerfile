FROM node:22-alpine

WORKDIR /app

COPY package.json package-lock.json ./
COPY backend/package.json backend/package.json
COPY shared/package.json shared/package.json
COPY VesselCluster/package.json VesselCluster/package.json

RUN npm ci -w backend -w shared --include-workspace-root

COPY shared shared
COPY backend backend

WORKDIR /app/backend
