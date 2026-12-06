/**
 * Re-exports every Zustand store for discoverability. Consumers may also import
 * directly from the owning entity.
 *
 * NOTE: shared/ cannot import from entities/ — add stores here only via the
 * entity's own public API at the call site. This file stays a doc stub until a
 * store genuinely belongs to shared/.
 */
export {};
