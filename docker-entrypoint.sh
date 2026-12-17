#!/bin/sh
set -e

mkdir -p /app/storage/uploads

echo "正在同步 SQLite 数据库结构..."
npx prisma db push --skip-generate

if [ "$AUTO_SEED" = "true" ]; then
  echo "正在检查并初始化演示数据..."
  npx tsx prisma/seed.ts || true
fi

echo "启动 Wishday 服务..."
exec node server.js
