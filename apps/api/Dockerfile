FROM node:24-alpine AS deps
RUN corepack enable && apk add --no-cache openssl libc6-compat
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
COPY apps/api/package.json apps/api/package.json
RUN pnpm install --frozen-lockfile --filter @shomalicard/api...

FROM deps AS build
COPY tsconfig.base.json ./
COPY apps/api apps/api
RUN pnpm --filter @shomalicard/api prisma:generate \
 && pnpm --filter @shomalicard/api build

FROM node:24-alpine AS runner
RUN corepack enable && apk add --no-cache openssl libc6-compat postgresql-client
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/apps/api/node_modules ./apps/api/node_modules
COPY --from=build /app/apps/api/dist ./apps/api/dist
COPY --from=build /app/apps/api/prisma ./apps/api/prisma
COPY apps/api/package.json ./apps/api/package.json
COPY package.json pnpm-workspace.yaml ./
WORKDIR /app/apps/api
EXPOSE 3001
CMD ["node", "dist/main.js"]
