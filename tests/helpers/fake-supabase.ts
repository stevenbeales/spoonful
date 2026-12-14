/* A chainable stand-in for the Supabase query builder.
   Each call to from(table) records the chain; the result for a table comes from `results`
   (a value or a function of the recorded calls). Await or .single()/.maybeSingle() resolve it. */
type Call = { method: string; args: unknown[] };
export type Query = { table: string; calls: Call[] };
type Result = { data?: unknown; error?: unknown; count?: number };
type Resolver = Result | ((q: Query) => Result);

export function fakeSupabase(results: Record<string, Resolver> = {}, rpc: Record<string, Resolver> = {}) {
  const queries: Query[] = [];
  const resolve = (q: Query): Result => {
    const r = results[q.table];
    const out = typeof r === "function" ? r(q) : r;
    return { data: null, error: null, ...(out ?? {}) };
  };
  const builder = (q: Query): unknown =>
    new Proxy(
      {},
      {
        get(_, prop: string) {
          if (prop === "then") {
            const r = resolve(q);
            return (ok: (v: Result) => unknown, bad?: (e: unknown) => unknown) => Promise.resolve(r).then(ok, bad);
          }
          return (...args: unknown[]) => {
            q.calls.push({ method: prop, args });
            return builder(q);
          };
        },
      },
    );
  const client = {
    queries,
    from(table: string) {
      const q: Query = { table, calls: [] };
      queries.push(q);
      return builder(q);
    },
    rpc: async (fn: string, args: unknown) => {
      queries.push({ table: `rpc:${fn}`, calls: [{ method: "rpc", args: [args] }] });
      const r = rpc[fn];
      return { data: null, error: null, ...(typeof r === "function" ? r({ table: fn, calls: [] }) : r ?? {}) };
    },
    auth: { getClaims: async () => ({ data: { claims: { sub: "u1", email: "sam@example.com" } } }), signOut: async () => ({}) },
  };
  /** All queries for a table that called `method` (insert, update, upsert, delete...). */
  const writes = (table: string, method: string) =>
    queries.filter((q) => q.table === table && q.calls.some((c) => c.method === method))
      .map((q) => q.calls.find((c) => c.method === method)!.args[0]);
  return Object.assign(client, { writes });
}

export const profile = (o: Record<string, unknown> = {}) => ({
  id: "u1", handle: "sam", name: "Sam Taylor", bio: "", since: "", tags: [], hue: 200, role: "member",
  dm_policy: "followers", show_streak: true, streak: 0, created_at: "2026-01-01T00:00:00Z", ...o,
});
export const settings = (o: Record<string, unknown> = {}) => ({
  user_id: "u1", onboarded_at: "2026-01-01T00:00:00Z", consent_collect_at: "2026-01-01T00:00:00Z", consent_share_at: null,
  default_audience: "everyone", large_text: false, low_energy: false, email_digest: true, checkin_reminder: false, ...o,
});
