FROM node:24-trixie-slim AS dependencies
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
RUN corepack enable && corepack prepare pnpm@10.30.3 --activate
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile --ignore-scripts

FROM dependencies AS builder
COPY . .
RUN pnpm exec prisma generate && pnpm build && node scripts/build-worker.mjs
# Preserve symlinks and native sharp assets exactly; do not flatten pnpm's layout.
RUN cp -a public .next/standalone/ && cp -a .next/static .next/standalone/.next/ && find .next/standalone -maxdepth 1 -name '.env*' -delete

FROM node:24-trixie-slim AS runner
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0
RUN apt-get update && apt-get install -y --no-install-recommends postgresql-client-17 ca-certificates && rm -rf /var/lib/apt/lists/* && corepack enable
# The worker and migration CLI also need dependencies that Next's web trace omits.
COPY --from=dependencies --chown=node:node /app/node_modules ./node_modules
COPY --from=builder --chown=node:node /app/.next/standalone ./
COPY --from=builder --chown=node:node /app/dist ./dist
COPY --from=builder --chown=node:node /app/prisma ./prisma
COPY --from=builder --chown=node:node /app/prisma.config.ts ./prisma.config.ts
COPY --from=builder --chown=node:node /app/lib/generated ./lib/generated
COPY --from=builder --chown=node:node /app/data ./data
COPY --from=builder --chown=node:node /app/geo/cd-2026-wgs84.json ./geo/cd-2026-wgs84.json
RUN mkdir -p /backups /app/.cache && chown node:node /backups /app/.cache
USER node
CMD ["node", "server.js"]
