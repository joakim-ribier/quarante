// A stand-in for the Go API: the tests say what it answers, and read what
// the pages sent.

import { vi } from "vitest";

/** "POST /api/visitor/login" */
type Route = `${"GET" | "POST" | "PUT" | "DELETE"} /api/${string}`;
export type Routes = Record<Route, unknown>;

interface Call {
  route: string;
  /** The JSON sent, or the form. */
  body: unknown;
}

/** An error of the API (server/internal/handler/respond.go). */
export const refusal = (status: number, error: string) => Response.json({ error }, { status });

/** Answers each route with its JSON, or with what its function gives; any
 *  other is as if the server were down. Returns the calls, as they come. */
export function serve(routes: Routes): Call[] {
  const calls: Call[] = [];
  const respond = async (method: string, path: string, body: unknown): Promise<Response> => {
    const route = `${method} ${path}` as Route;
    calls.push({ route, body: typeof body === "string" ? JSON.parse(body) : body });
    if (!(route in routes)) throw new TypeError(`no answer for ${route}`);
    const given = routes[route];
    const answer: unknown = typeof given === "function" ? await given() : given;
    if (answer instanceof Response) return answer;
    return answer === undefined ? new Response(null, { status: 204 }) : Response.json(answer);
  };

  vi.stubGlobal("fetch", (path: string, init: RequestInit) => respond(init.method ?? "GET", path, init.body));
  // The uploads that tell their progress (api/http.ts).
  vi.stubGlobal(
    "XMLHttpRequest",
    class {
      upload = {};
      status = 0;
      response: unknown = null;
      onload = () => {};
      onerror = () => {};
      private target: [string, string] = ["", ""];
      open(method: string, path: string) {
        this.target = [method, path];
      }
      send(body: unknown) {
        respond(...this.target, body)
          .then(async (res) => {
            this.status = res.status;
            this.response = await res.json().catch(() => null);
            this.onload();
          })
          .catch(() => this.onerror());
      }
    },
  );
  return calls;
}

/** What was asked of the server to change, in order: the calls but the reads. */
export const changes = (calls: Call[]) => calls.filter((c) => !c.route.startsWith("GET "));
