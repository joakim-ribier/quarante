// The app's fixed facts.

export const APP_NAME = "40 quarANte";

/** How many cases the calendar has; the last one is shown wide. */
export const CASE_COUNT = 40;

export const isLastCase = (n: number) => n === CASE_COUNT;

/** Her birthday until the admin sets it (store.DefaultStartDate): a day no one
 *  takes for hers, shown as the other texts' places are. */
export const DEFAULT_START_DATE = "1970-01-01";

/** How many photos of the moment her reply holds (gift/reply.go): as many
 *  as the places beside the gift on her souvenir. */
export const MAX_REPLY_PHOTOS = 3;

/** The site's copyright: at the bottom of its pages and of her souvenir. */
export const copyright = () => `© ${window.location.hostname}`;
