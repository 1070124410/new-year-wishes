FROM node:24-bookworm-slim
ENV NODE_ENV=production TZ=Asia/Shanghai PORT=8080 DATA_DIR=/data/wall
WORKDIR /app
COPY package.json ./
COPY api/wishes.ts api/0000_needy_firebrand.sql ./api/
COPY server/*.mjs ./server/
COPY server/petal-post/ ./server/petal-post/
EXPOSE 8080
CMD ["node","server/index.mjs"]
