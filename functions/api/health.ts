interface DBStatement { first(): Promise<{ count?: number } | null> }
interface DB { prepare(query: string): DBStatement }
interface Context { env: { DB: DB } }
export const onRequest = async ({ env }: Context) => {
  const row = await env.DB.prepare("SELECT COUNT(*) AS count FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").first();
  return Response.json({ ok: true, database: "connected", tables: row?.count || 0 });
};
