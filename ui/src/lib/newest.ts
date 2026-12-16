// The collage's photos, in the admin and on her souvenir: the most recent
// first, by the day they were taken; the undated ones last, in the order
// they were sent.

export function newestFirst<T extends { takenAt?: string }>(photos: readonly T[]): T[] {
  // Days are YYYY-MM-DD: their text order is their time order. sort is stable.
  return [...photos].sort((a, b) => {
    if (!a.takenAt || !b.takenAt) return Number(!a.takenAt) - Number(!b.takenAt);
    return b.takenAt.localeCompare(a.takenAt);
  });
}
