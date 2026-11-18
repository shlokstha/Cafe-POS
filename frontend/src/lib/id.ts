/**
 * Unique key for idempotent requests (payments, refunds).
 * `crypto.randomUUID` only exists in secure contexts (HTTPS or localhost), so a POS opened
 * over plain HTTP on a LAN IP falls back to `getRandomValues`, which is available everywhere.
 */
export function newIdempotencyKey() {
  if (typeof crypto.randomUUID === "function") {
    return crypto.randomUUID().replaceAll("-", "");
  }
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}
