interface Env { DB: D1Database }

export const onRequestGet: PagesFunction<Env> = async ({ env }) => {
  try {
    const result = await env.DB.prepare("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name").all<{ name: string }>();
    return Response.json({ status: "ok", database: "d1", tables: result.results?.length ?? 0 });
  } catch (error) {
    return Response.json({ status: "error", database: "d1", message: error instanceof Error ? error.message : "Database unavailable" }, { status: 503 });
  }
};
