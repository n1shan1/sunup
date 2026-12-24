import { admin } from "@/lib/admin";

export const dynamic = "force-dynamic";

/** For an uptime monitor. */
export async function GET() {
  const { error } = await admin().from("business").select("id").limit(1).abortSignal(AbortSignal.timeout(8000));
  if (error) console.error("Health check failed", error.message);
  return Response.json({ ok: !error }, { status: error ? 503 : 200, headers: { "Cache-Control": "no-store" } });
}
