import { z } from "zod";

/** Accepts common US formats and returns +1XXXXXXXXXX. */
export const usPhone = z.string().transform((value, ctx) => {
  const digits = value.replace(/[\s().+-]/g, "").replace(/^1(?=\d{10}$)/, "");
  if (!/^[2-9]\d{2}[2-9]\d{6}$/.test(digits)) {
    ctx.addIssue({ code: "custom", message: "Enter a 10-digit US phone number." });
    return z.NEVER;
  }
  return `+1${digits}`;
});

export function formatPhone(phone: string): string {
  return phone.replace(/^\+1(\d{3})(\d{3})(\d{4})$/, "($1) $2-$3");
}
