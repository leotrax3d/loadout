const ALPHABET = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";

export const SHORT_ID_PATTERN = /^[0-9A-Za-z]{8,12}$/;

function base62(bytes: Uint8Array): string {
  let n = 0n;
  for (const b of bytes) n = (n << 8n) | BigInt(b);
  let out = "";
  while (n > 0n) {
    out = ALPHABET[Number(n % 62n)] + out;
    n /= 62n;
  }
  return out;
}

/**
 * Content-addressed id: SHA-256 of the canonical config JSON, in base62.
 * The same config always gets the same id; any change yields a new one.
 */
export async function shortIdFor(canonical: string, length = 8): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(canonical)));
  const encoded = base62(digest).padStart(43, "0");
  return encoded.slice(0, length);
}
