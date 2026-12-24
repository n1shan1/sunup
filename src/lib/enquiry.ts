import { z } from "zod";
import { usPhone } from "./phone";

export const URGENCIES = ["emergency", "soon", "flexible"] as const;

const optional = (max: number, message: string) => z.string().trim().max(max, message).optional().transform((v) => v || undefined);

/** What the public form and the AI receptionist send. */
export const enquirySchema = z.object({
  form: z.uuid(),
  /** Made by the sender. Sending the same one again changes nothing, so a retry is always safe. */
  submission: z.uuid(),
  name: z.string("Enter your name.").trim().min(1, "Enter your name.").max(100, "Use 100 characters or fewer."),
  phone: z.string("Enter a 10-digit US phone number.").pipe(usPhone),
  email: optional(200, "Use 200 characters or fewer.").pipe(z.email("Enter an email address like name@example.com.").toLowerCase().optional()),
  address: optional(200, "Use 200 characters or fewer."),
  service: z.string("Choose a service.").min(1, "Choose a service."),
  urgency: z.enum(URGENCIES, "Choose how soon you need us."),
  note: optional(2000, "Use 2,000 characters or fewer."),
  emailConsent: z.boolean().default(false),
  /** Docket asks for this. Here it is accepted and ignored. */
  whatsappConsent: z.boolean().default(false),
  /** Hidden on the form. Only a program fills it in. */
  leaveEmpty: z.string().optional(),
}).refine((e) => !e.emailConsent || e.email, { path: ["email"], message: "Enter your email so we can reply there." });

export type Fields = Partial<Record<string, string>>;
export function fieldErrors(error: z.ZodError): Fields {
  const fields: Fields = {};
  for (const issue of error.issues) fields[String(issue.path[0] ?? "form")] ??= issue.message;
  return fields;
}
