import { PAGE_LIMIT_MAX } from "@erp/contracts";

/**
 * How many rows a "load the whole list into a picker" query asks for.
 *
 * It is the API's own cap, not a number chosen here. Asking for more is not a
 * bigger page — it fails `pageQuery` validation with a 400, and a picker that
 * ignores the error renders as an empty dropdown with no clue why. Several did.
 *
 * A dataset larger than this is therefore NOT fully reachable through a picker
 * that filters client-side; those pickers pass the typed text to the server as
 * `q` so the match comes from the whole table rather than from the first page.
 */
export const PICKER_LIMIT = PAGE_LIMIT_MAX;
