import { createHash, timingSafeEqual } from "node:crypto";

const hash = (text: string) => createHash("sha256").update(text).digest();

/** Compares in constant time, so the answer's speed says nothing about the key. */
export const hasKey = (request: Request, key: string | undefined) => !!key && timingSafeEqual(hash(request.headers.get("authorization") ?? ""), hash(`Bearer ${key}`));
