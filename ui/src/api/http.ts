// The one way the pages talk to the API: same-origin cookies, JSON both
// ways, and errors as ApiError carrying the server's code, worded in the
// language shown.

import i18n, { type resources } from "../i18n";
import type { PhotoUpload, PickedPhoto } from "../lib/image";

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    /** The server's code for the error, if it sent one. */
    readonly code?: string,
    /** The values the code's words need. */
    readonly params?: Record<string, unknown>,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

/** Status of an ApiError when the server could not be reached. */
export const OFFLINE = 0;

/** Turns anything thrown into an ApiError, for pages to show. */
export function toApiError(e: unknown): ApiError {
  return e instanceof ApiError ? e : new ApiError(-1, i18n.t("errors.unexpected"));
}

type Method = "GET" | "POST" | "PUT" | "DELETE";

export async function request<T>(method: Method, path: string, body?: unknown): Promise<T> {
  const init: RequestInit = { method, credentials: "same-origin" };
  if (body instanceof FormData) {
    init.body = body;
  } else if (body !== undefined) {
    init.body = JSON.stringify(body);
    init.headers = { "Content-Type": "application/json" };
  }

  const res = await send(path, init);
  if (res.status === 204) return undefined as T;
  return answer<T>(res.status, await bodyOf(res));
}

/** A file the server keeps, as it is. */
export async function download(path: string): Promise<Blob> {
  const res = await send(path, { credentials: "same-origin" });
  return res.ok ? res.blob() : answer<Blob>(res.status, await bodyOf(res));
}

async function send(path: string, init: RequestInit): Promise<Response> {
  try {
    return await fetch(path, init);
  } catch {
    throw offline();
  }
}

const bodyOf = (res: Response) => res.json().catch(() => ({}));

const offline = () => new ApiError(OFFLINE, i18n.t("errors.offline"));

/** What nginx answers on its own, before the API (deploy/quarante.nginx). */
const PROXY_ERRORS: Record<number, "tooBig" | "tooManyTries" | "restarting"> = {
  413: "tooBig",
  429: "tooManyTries",
  502: "restarting",
};

/** Words for an error without the server's: nginx's, else a server error's. */
function errorWords(status: number): string {
  const proxy = PROXY_ERRORS[status];
  return proxy ? i18n.t(`errors.${proxy}`) : i18n.t("errors.server_error");
}

/** An error body of the server: a code, and the values its words need
 *  (server/internal/handler/respond.go). */
type Failure = { error?: string; params?: Record<string, unknown> };

type ErrorCode = keyof (typeof resources)["fr"]["common"]["errors"];

function isErrorCode(code: string): code is ErrorCode {
  return i18n.exists(`errors.${code}`);
}

/** Words for the server's error code: a server error's for one the pages do not know. */
function codeWords(code: string, params: Record<string, unknown> = {}): string {
  return isErrorCode(code) ? i18n.t(`errors.${code}`, params) : i18n.t("errors.server_error");
}

/** The server's answer, or its error. */
function answer<T>(status: number, data: Failure | null): T {
  if (status >= 200 && status < 300) return data as T;
  const code = data?.error;
  throw code ? new ApiError(status, codeWords(code, data?.params), code, data?.params) : new ApiError(status, errorWords(status));
}

/** A photo, as the server's uploads expect it, and other fields. */
export function photoForm({ photo, original, meta }: PhotoUpload, name: string): FormData {
  const form = new FormData();
  form.append("photo", photo, name);
  if (original) form.append("original", original, original.name);
  for (const [key, value] of Object.entries(metaFields(meta))) form.append(key, value);
  return form;
}

/** A picked photo's facts as the upload's form fields. */
function metaFields({ takenAt, position, source }: PickedPhoto): Record<string, string> {
  const fields = { takenAt, source };
  return position ? { ...fields, lat: String(position.lat), lon: String(position.lon) } : fields;
}

/** POSTs a form, telling onProgress how much of it is sent (0 to 1): fetch
 *  cannot, so this one goes through XMLHttpRequest. */
export function upload<T>(path: string, form: FormData, onProgress: (sent: number) => void): Promise<T> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", path);
    xhr.responseType = "json";
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total);
    xhr.onerror = () => reject(offline());
    xhr.onload = () => {
      try {
        resolve(answer<T>(xhr.status, xhr.response));
      } catch (e) {
        reject(e);
      }
    };
    xhr.send(form);
  });
}
