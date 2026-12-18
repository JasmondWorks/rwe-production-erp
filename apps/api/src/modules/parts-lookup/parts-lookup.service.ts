import { env } from '../../config/env.js';
import { AppError } from '../../shared/errors/app-error.js';
import { logger } from '../../shared/utils/logger.js';

import { normaliseMouserPart, type RawMouserPart } from './mouser.mapping.js';
import type { PartLookupResult } from '@erp/contracts/modules/parts-lookup/dtos/index';

const MOUSER_SEARCH_URL = 'https://api.mouser.com/api/v1/search/keyword';

/**
 * Mouser allows 1,000 calls a day and 30 a minute, so this is deliberately
 * NOT a type-ahead — the UI searches on submit. Ten results is enough to
 * recognise a part without spending the budget on pages nobody reads.
 */
const RESULT_LIMIT = 10;

/** Long enough for a slow distributor, short enough not to stall an intake. */
const TIMEOUT_MS = 8_000;

export const partsLookupService = {
  /** Whether lookup is configured at all. The UI hides the field when not. */
  isConfigured(): boolean {
    return Boolean(env.MOUSER_SEARCH_API_KEY);
  },

  async search(query: string): Promise<PartLookupResult[]> {
    if (!env.MOUSER_SEARCH_API_KEY) {
      // 503 rather than 500: nothing is broken, the feature is simply not
      // switched on, and the caller should carry on without it.
      throw new AppError(
        'LOOKUP_UNAVAILABLE',
        503,
        'Part lookup is not configured. Compose the component by hand instead.',
      );
    }

    let response: Response;
    try {
      response = await fetch(`${MOUSER_SEARCH_URL}?apiKey=${encodeURIComponent(env.MOUSER_SEARCH_API_KEY)}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          SearchByKeywordRequest: {
            keyword: query,
            records: RESULT_LIMIT,
            startingRecord: 0,
          },
        }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch (caught) {
      // A delivery being logged must not fail because a third party is slow.
      logger.warn({ err: caught }, 'Mouser lookup failed');
      throw new AppError(
        'LOOKUP_UNAVAILABLE',
        503,
        'Could not reach the parts catalogue. Compose the component by hand instead.',
      );
    }

    if (!response.ok) {
      logger.warn({ status: response.status }, 'Mouser lookup rejected');
      throw new AppError(
        'LOOKUP_UNAVAILABLE',
        503,
        response.status === 429
          ? 'The daily parts-lookup limit has been reached. Compose the component by hand.'
          : 'The parts catalogue refused the request. Compose the component by hand instead.',
      );
    }

    const body = (await response.json()) as {
      Errors?: { Message?: string }[];
      SearchResults?: { Parts?: RawMouserPart[] };
    };

    // Mouser answers 200 with an Errors array rather than an HTTP status.
    if (body.Errors?.length) {
      logger.warn({ errors: body.Errors }, 'Mouser lookup returned errors');
      throw new AppError('LOOKUP_UNAVAILABLE', 503, 'The parts catalogue rejected that search.');
    }

    return (body.SearchResults?.Parts ?? [])
      .map(normaliseMouserPart)
      .filter((part) => part.mpn !== '');
  },
};
