FROM node:22-bookworm-slim AS build

WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:22-bookworm-slim
ENV NODE_ENV=production
ENV PORT=8787
WORKDIR /app
COPY --from=build /app/package*.json ./
RUN npm ci --omit=dev
COPY --from=build /app/server ./server
COPY --from=build /app/web ./web
COPY --from=build /app/dist ./dist
COPY --from=build /app/README.md ./README.md
EXPOSE 8787
CMD ["node", "server/index.js"]
