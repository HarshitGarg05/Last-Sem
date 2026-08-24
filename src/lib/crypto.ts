// PBKDF2 Web Crypto helper for admin password security
// Format: pbkdf2_sha256$<iterations>$<saltHex>$<hashHex>

export const DEFAULT_ITERATIONS = 100000;
const KEY_LEN = 32; // 256 bits

function bufToHex(buf: ArrayBuffer): string {
  return Array.from(new Uint8Array(buf))
    .map(b => b.toString(16).padStart(2, "0"))
    .join("");
}

function hexToBuf(hex: string): Uint8Array {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < hex.length; i += 2) {
    bytes[i / 2] = parseInt(hex.substring(i, i + 2), 16);
  }
  return bytes;
}

export async function hashPassword(password: string, iterations = DEFAULT_ITERATIONS): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const enc = new TextEncoder();

  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    enc.encode(password),
    "PBKDF2",
    false,
    ["deriveBits"]
  );

  const derivedBits = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      salt: salt,
      iterations: iterations,
      hash: "SHA-256"
    },
    keyMaterial,
    KEY_LEN * 8
  );

  const saltHex = bufToHex(salt.buffer);
  const hashHex = bufToHex(derivedBits);

  return `pbkdf2_sha256$${iterations}$${saltHex}$${hashHex}`;
}

export async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  if (!storedHash) return false;
  const hashTrimmed = storedHash.trim();

  // Strict PBKDF2-SHA256 verification only (pbkdf2_sha256$<iterations>$<saltHex>$<hashHex>)
  if (!hashTrimmed.startsWith("pbkdf2_sha256$")) return false;

  const parts = hashTrimmed.split("$");
  if (parts.length !== 4) return false;

  const iterations = parseInt(parts[1], 10);
  const saltHex = parts[2];
  const expectedHashHex = parts[3];

  if (isNaN(iterations) || iterations <= 0 || iterations > DEFAULT_ITERATIONS || !saltHex || !expectedHashHex) return false;

  const salt = hexToBuf(saltHex);
  const enc = new TextEncoder();

  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    enc.encode(password),
    "PBKDF2",
    false,
    ["deriveBits"]
  );

  const derivedBits = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      salt: salt,
      iterations: iterations,
      hash: "SHA-256"
    },
    keyMaterial,
    expectedHashHex.length * 4
  );

  const computedHashHex = bufToHex(derivedBits);
  if (computedHashHex.length !== expectedHashHex.length) return false;

  let diff = 0;
  for (let i = 0; i < computedHashHex.length; i++) {
    diff |= computedHashHex.charCodeAt(i) ^ expectedHashHex.charCodeAt(i);
  }
  return diff === 0;
}

// Backward compatibility aliases
export const hashPasswordPBKDF2 = hashPassword;
export const verifyPasswordPBKDF2 = verifyPassword;
