import { z } from 'zod';

import { id } from '../../../shared/schemas.js';

/** Components sit ready to use in the assembly hall; batches in the store. */
export const storageArea = z.enum(['ASSEMBLY_HALL', 'STORE']);

export const listStorageQuery = z.object({ area: storageArea });

/** One rack with everything inside it: rack > location > bin. */
export const rackResponse = z.object({
  id,
  name: z.string(),
  locations: z.array(
    z.object({
      id,
      name: z.string(),
      bins: z.array(z.object({ id, name: z.string() })),
    }),
  ),
});

export type StorageArea = z.infer<typeof storageArea>;
export type ListStorageQuery = z.infer<typeof listStorageQuery>;
export type RackResponse = z.infer<typeof rackResponse>;
