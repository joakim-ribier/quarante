// Whether a case can be opened that could not at the last visit: the collage is
// drawn under her eyes then (Collage), and simply there the other days.

/** Where this browser keeps the cases she could already open. */
const KEY = "quarante-cases-seen";

/** Whether one of these cases is new to this browser; so is its first visit. */
export function hasNewCase(openable: number[]): boolean {
  try {
    const seen = localStorage.getItem(KEY);
    return seen === null || openable.some((n) => !seen.split(",").includes(String(n)));
  } catch {
    return false; // No storage: rather never than each time.
  }
}

export function keepSeenCases(openable: number[]) {
  try {
    localStorage.setItem(KEY, openable.join(","));
  } catch {
    // No storage: nothing to keep.
  }
}
