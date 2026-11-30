/**
 * A tiny stand-in for the Supabase query builder, for server page tests.
 * Supports select/eq/gte/lte/order/limit/maybeSingle over in-memory rows.
 * Rows without the filtered column always match, to keep fixtures short.
 */
type Row = Record<string, unknown>;

export function fakeSupabase(tables: Record<string, Row[]>) {
  const calls: { table: string; filters: [string, unknown][] }[] = [];
  return {
    calls,
    from(table: string) {
      let rows = [...(tables[table] ?? [])];
      const filters: [string, unknown][] = [];
      calls.push({ table, filters });
      const builder = {
        select: () => builder,
        eq(column: string, value: unknown) {
          filters.push([column, value]);
          rows = rows.filter((r) => r[column] === value);
          return builder;
        },
        gte(column: string, value: unknown) {
          rows = rows.filter((r) => r[column] === undefined || String(r[column]) >= String(value));
          return builder;
        },
        lte(column: string, value: unknown) {
          rows = rows.filter((r) => r[column] === undefined || String(r[column]) <= String(value));
          return builder;
        },
        update: () => builder,
        order(column: string, { ascending = true } = {}) {
          rows.sort((a, b) => (String(a[column]) < String(b[column]) ? -1 : 1) * (ascending ? 1 : -1));
          return builder;
        },
        limit(n: number) {
          rows = rows.slice(0, n);
          return builder;
        },
        maybeSingle: async () => ({ data: rows[0] ?? null, error: null }),
        then(resolve: (v: { data: Row[]; count: number; error: null }) => unknown) {
          return Promise.resolve({ data: rows, count: rows.length, error: null }).then(resolve);
        },
      };
      return builder;
    },
  };
}
