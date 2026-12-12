// The picture she kept of a case, fetched whole to be downloaded again.

import { visitorApi } from "../api/visitor";
import { useLoad } from "./useLoad";

export function useSouvenirPicture(url: string) {
  const { data, error } = useLoad(() => visitorApi.souvenirPicture(url), [url]);
  return { picture: data, error };
}
