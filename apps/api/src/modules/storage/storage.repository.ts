import type { StorageArea } from '@prisma/client';

import { prisma, type Db } from '../../shared/db/prisma.js';

const byName = { name: 'asc' } as const;

export const storageRepository = {
  listRacks: (area: StorageArea, db: Db = prisma) =>
    db.rack.findMany({
      where: { area },
      orderBy: byName,
      select: {
        id: true,
        name: true,
        locations: {
          orderBy: byName,
          select: {
            id: true,
            name: true,
            bins: { orderBy: byName, select: { id: true, name: true } },
          },
        },
      },
    }),

  // Find-or-create. Upserts, so two people naming the same new place at once
  // both get the one row.
  ensureRack: (area: StorageArea, name: string, db: Db = prisma) =>
    db.rack.upsert({
      where: { area_name: { area, name } },
      create: { area, name },
      update: {},
      select: { id: true },
    }),

  ensureLocation: (rackId: string, name: string, db: Db = prisma) =>
    db.location.upsert({
      where: { rackId_name: { rackId, name } },
      create: { rackId, name },
      update: {},
      select: { id: true },
    }),

  ensureBin: (locationId: string, name: string, db: Db = prisma) =>
    db.bin.upsert({
      where: { locationId_name: { locationId, name } },
      create: { locationId, name },
      update: {},
      select: { id: true },
    }),
};
