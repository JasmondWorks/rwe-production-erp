cd apps/api
DATABASE_URL=<neon-pooled> SEED_ADMIN_EMAIL=... SEED_ADMIN_PASSWORD=... \
 JWT_SECRET=... WEB_ORIGIN=... pnpm exec tsx prisma/seed.ts
