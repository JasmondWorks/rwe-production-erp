import { prisma } from '../src/shared/db/prisma.js';
import { hashPassword } from '../src/shared/utils/password.js';

/**
 * FR-AUTH-01 / AC-01: creates the first ADMIN from SEED_ADMIN_EMAIL and
 * SEED_ADMIN_PASSWORD with mustChangePassword true. Idempotent — a second run
 * changes nothing if any admin already exists.
 */
async function main(): Promise<void> {
  const email = process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.SEED_ADMIN_PASSWORD;

  if (!email || !password) {
    throw new Error('SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD are required to seed');
  }
  if (password.length < 10) {
    throw new Error('SEED_ADMIN_PASSWORD must be at least 10 characters');
  }

  const existingAdmins = await prisma.user.count({ where: { role: 'ADMIN' } });
  if (existingAdmins > 0) {
    console.log(`Seed skipped: ${existingAdmins} admin(s) already exist.`);
    return;
  }

  const admin = await prisma.user.create({
    data: {
      name: 'Administrator',
      email,
      role: 'ADMIN',
      passwordHash: await hashPassword(password),
      mustChangePassword: true,
    },
  });

  console.log(`Seeded first admin: ${admin.email} (must change password on first login)`);
}

main()
  .catch((err: unknown) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => void prisma.$disconnect());
