import type { RackResponse, StorageArea } from '@erp/contracts/modules/storage/dtos/index';

import { prisma, type Db } from '../../shared/db/prisma.js';
import type { PlacementInput } from '../../shared/utils/placement.js';

import { storageRepository } from './storage.repository.js';

/** A place as stored on a component or a batch. */
export interface PlacementIds {
  rackId: string | null;
  locationId: string | null;
  binId: string | null;
}

export const storageService = {
  list: (area: StorageArea): Promise<RackResponse[]> => storageRepository.listRacks(area),

  /**
   * Turns a named place into its rows, creating any that are new — the same
   * select-or-create rule as manufacturers, for the same reason: putting
   * something on a shelf must not need a trip to a master-data screen.
   *
   * The DTO already refuses a level without the one that contains it.
   */
  async resolve(
    area: StorageArea,
    { rack, location, bin }: PlacementInput,
    db: Db = prisma,
  ): Promise<PlacementIds> {
    // Stored upper case so a typed "s1" and a picked "S1" resolve to the same
    // row — PlacementFields.tsx's lookups assume this contract.
    const rackId = rack
      ? (await storageRepository.ensureRack(area, rack.toUpperCase(), db)).id
      : null;
    const locationId =
      rackId && location
        ? (await storageRepository.ensureLocation(rackId, location.toUpperCase(), db)).id
        : null;
    const binId =
      locationId && bin
        ? (await storageRepository.ensureBin(locationId, bin.toUpperCase(), db)).id
        : null;

    return { rackId, locationId, binId };
  },
};
