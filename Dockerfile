FROM node:20.11.1-alpine3.19 AS builder

WORKDIR /app

COPY package.json package-lock.json /app/
RUN npm ci --no-audit --no-fund

COPY tsconfig.json /app/
COPY src/ /app/src/

RUN npm run build

FROM node:20.11.1-alpine3.19

WORKDIR /app

RUN addgroup -g 1001 -S appgroup && \
  adduser -S appuser -u 1001 -G appgroup

COPY package.json package-lock.json /app/
RUN npm ci --no-audit --no-fund --omit=dev

COPY --from=builder /app/dist /app/dist

RUN chown -R appuser:appgroup /app

USER appuser

ENV NODE_ENV=production
ENV PORT=3000

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost:3000/api/health || exit 1

CMD ["node", "dist/server.js"]
