FROM node:22-alpine AS builder
WORKDIR /app

COPY package.json package-lock.json ./
RUN NODE_OPTIONS="--dns-result-order=ipv4first" npm ci --no-audit --no-fund --fetch-retries=5

COPY nest-cli.json tsconfig.json tsconfig.build.json ./
COPY src ./src
RUN npm run build

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production

COPY package.json package-lock.json ./
RUN NODE_OPTIONS="--dns-result-order=ipv4first" npm ci --omit=dev --no-audit --no-fund --fetch-retries=5 && npm cache clean --force

COPY --from=builder /app/dist ./dist

EXPOSE 3000
CMD ["node", "dist/main"]
