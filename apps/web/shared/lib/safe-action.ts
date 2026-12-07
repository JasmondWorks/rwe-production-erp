import { isRedirectError } from "next/dist/client/components/redirect-error";

import { ApiError } from "./api-error";
import { messageForCode } from "./api-error";
import type { ActionResult } from "@/shared/api/types";

/**
 * Turns a thrown error into DATA, so it crosses the server/client boundary
 * instead of becoming an unhandled exception in a Server Action.
 *
 * Wrap anything a hook will consume. The one exception is a bootstrap read
 * that treats "unauthenticated" as an answer — those return null instead.
 */
export async function withSafeAction<T>(
  run: () => Promise<T>,
  fallbackMessage = "Something went wrong",
): Promise<ActionResult<T>> {
  try {
    return { success: true, data: await run() };
  } catch (error) {
    // redirect() and notFound() work by throwing; swallowing them here would
    // silently break every auth redirect.
    if (isRedirectError(error)) throw error;

    if (ApiError.is(error)) {
      return {
        success: false,
        error: messageForCode(error.code, error.message || fallbackMessage),
        code: error.code,
        details: error.details,
      };
    }

    return { success: false, error: fallbackMessage };
  }
}
