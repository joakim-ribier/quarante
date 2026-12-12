// A fresh order on each visit, kept while the visit lasts.

/** Orders items by a random rank each gets the first time it is seen, from
 *  ranks (kept by the caller for the visit). Items seen before keep their
 *  rank, so the order holds from page to page; new ones slot in anywhere. */
export function visitOrder<T>(items: T[], key: (item: T) => string, ranks: Map<string, number>, random = Math.random): T[] {
  for (const item of items) {
    if (!ranks.has(key(item))) ranks.set(key(item), random());
  }
  return [...items].sort((a, b) => ranks.get(key(a))! - ranks.get(key(b))!);
}

/** This visit's ranks: the collage and the capture pick the same photos.
 *  A reload starts a new visit. */
export const visitRanks = new Map<string, number>();
