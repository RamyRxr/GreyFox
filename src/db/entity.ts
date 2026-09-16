import { randomUUID } from 'expo-crypto';

/**
 * The four columns every row carries, filled in.
 *
 * Defined once because they are a convention rather than a detail: a row
 * written without `updated_at` is invisible to any future sync, and a row
 * given a non-UUID id cannot be reconciled with the same row on another
 * device. Both are silent — the insert succeeds and the problem surfaces
 * months later — so the shape is not left to each caller to remember.
 */
export function newEntity(now: string = stamp()) {
  return { id: randomUUID(), createdAt: now, updatedAt: now, deletedAt: null };
}

/** ISO 8601 UTC, which is what every timestamp column in the schema holds. */
export function stamp(): string {
  return new Date().toISOString();
}
