import { admin } from "@/lib/admin";
import { enquirySchema, fieldErrors, type Fields } from "@/lib/enquiry";
import { limit } from "@/lib/env";
import { hasKey } from "@/lib/keys";
import { formatPhone } from "@/lib/phone";
import { clientKey } from "@/lib/visitor";

const MAX_BYTES = 20_000;
const reply = (status: number, body: object) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
const refuse = (status: number, error: string, fields?: Fields) => reply(status, { error, fields });

/** Takes a request from the roofing website or from the receptionist. The format is the same as Docket's. */
export async function POST(request: Request) {
  // The website's own server proves itself with a key. A wrong key is refused, not treated as a stranger.
  const website = hasKey(request, process.env.WEBSITE_KEY), receptionist = hasKey(request, process.env.RECEPTIONIST_KEY);
  if (request.headers.has("authorization") && !website && !receptionist) return refuse(401, "The key is wrong.");

  const text = await request.text();
  if (text.length > MAX_BYTES) return refuse(413, "That’s too long. Shorten your message.");
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return refuse(400, "Send the request as JSON.");
  }
  const parsed = enquirySchema.safeParse(body);
  if (!parsed.success) return refuse(400, "Check the marked answers.", fieldErrors(parsed.error));
  const e = parsed.data;

  const db = admin();
  const { data: business } = await db.from("business").select("phone, services").eq("form_id", e.form).maybeSingle().throwOnError();
  if (!business) return refuse(404, "This form is no longer in use.");
  const call = `Call ${formatPhone(business.phone)} instead.`;
  if (!business.services.includes(e.service)) return refuse(400, "Check the marked answers.", { service: "Choose a service from the list." });
  if (e.leaveEmpty) return refuse(400, `This looked automated, so it wasn’t sent. ${call}`);

  if (!receptionist) {
    // All of the website's visitors arrive from one address, so its server tells them apart with a hash.
    const visitor = website ? request.headers.get("x-visitor")?.slice(0, 64) : undefined;
    const { data: allowed } = await db.rpc("allow_use", { p_client: `enquiry ${visitor || clientKey(request.headers)}`, p_limit: limit("ENQUIRY_LIMIT", 10) }).throwOnError();
    if (!allowed) return refuse(429, `You’ve sent several requests in the last hour. ${call}`);
  }
  const { data } = await db.rpc("receive_enquiry", {
    p_form: e.form, p_submission: e.submission, p_source: receptionist ? "ai_receptionist" : "website_form", p_name: e.name, p_phone: e.phone, p_email: e.email, p_address: e.address,
    p_service: e.service, p_urgency: e.urgency, p_note: e.note, p_consent: e.emailConsent || e.whatsappConsent, p_day_limit: limit("ENQUIRIES_PER_DAY", 200),
  }).single().throwOnError();
  if (data.outcome === "unknown_form") return refuse(404, "This form is no longer in use.");
  if (data.outcome === "day_limit") return refuse(429, `We can’t take more requests here today. ${call}`);
  // The public answer is always the same. A different one would tell strangers whose number is already a customer's.
  return reply(200, receptionist ? { received: true, outcome: data.outcome, lead: data.lead_id } : { received: true });
}
