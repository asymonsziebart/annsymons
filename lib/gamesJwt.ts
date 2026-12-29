import {
  createPrivateKey,
  createPublicKey,
  randomUUID,
  sign as cryptoSign,
  verify as cryptoVerify,
  type KeyObject,
} from "crypto";

export const GAMES_JWT_KID = "games-1";
export const GAMES_JWT_ISS = "annsymons.com";
export const GAMES_JWT_AUD = "symonsserver-games";
export const GAMES_JWT_TTL_SEC = 300;

function b64url(data: Buffer | string): string {
  const buf = typeof data === "string" ? Buffer.from(data, "utf8") : data;
  return buf
    .toString("base64")
    .replace(/=+$/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
}

function b64urlJson(value: unknown): string {
  return b64url(JSON.stringify(value));
}

function normalizePem(raw: string): string {
  const trimmed = raw.trim();
  // Vercel env values sometimes store literal \n sequences.
  if (trimmed.includes("\\n") && !trimmed.includes("\n")) {
    return trimmed.replace(/\\n/g, "\n");
  }
  return trimmed;
}

export function getGamesPrivateKeyPem(): string | null {
  const raw = process.env.GAMES_JWT_PRIVATE_KEY?.trim();
  if (!raw) return null;
  return normalizePem(raw);
}

export function loadGamesPrivateKey(pem = getGamesPrivateKeyPem()): KeyObject {
  if (!pem) {
    throw new Error("GAMES_JWT_PRIVATE_KEY is not set.");
  }
  return createPrivateKey(pem);
}

export function gamesPublicKeyFromPrivate(privateKey: KeyObject): KeyObject {
  return createPublicKey(privateKey);
}

/** Raw 32-byte Ed25519 public key as base64url (JWKS `x`). */
export function ed25519PublicX(publicKey: KeyObject): string {
  const spki = publicKey.export({ type: "spki", format: "der" }) as Buffer;
  // SPKI for Ed25519 ends with the 32-byte raw key.
  const raw = spki.subarray(spki.length - 32);
  return b64url(raw);
}

export function buildGamesJwks(privateKeyPem?: string | null): {
  keys: Array<Record<string, string>>;
} {
  const pem = privateKeyPem === undefined ? getGamesPrivateKeyPem() : privateKeyPem;
  if (!pem) {
    return { keys: [] };
  }
  const privateKey = loadGamesPrivateKey(pem);
  const publicKey = gamesPublicKeyFromPrivate(privateKey);
  return {
    keys: [
      {
        kty: "OKP",
        crv: "Ed25519",
        x: ed25519PublicX(publicKey),
        kid: GAMES_JWT_KID,
        use: "sig",
        alg: "EdDSA",
      },
    ],
  };
}

export type GamesJwtClaims = {
  iss: typeof GAMES_JWT_ISS;
  aud: typeof GAMES_JWT_AUD;
  sub: string;
  name: string;
  app: string;
  iat: number;
  exp: number;
  jti: string;
};

export type SignGamesJwtInput = {
  userId: number | string;
  displayName: string;
  app: string;
  nowSec?: number;
  privateKeyPem?: string;
};

export function signGamesJwt(input: SignGamesJwtInput): {
  token: string;
  claims: GamesJwtClaims;
} {
  const privateKey = loadGamesPrivateKey(input.privateKeyPem);
  const iat = input.nowSec ?? Math.floor(Date.now() / 1000);
  const claims: GamesJwtClaims = {
    iss: GAMES_JWT_ISS,
    aud: GAMES_JWT_AUD,
    sub: String(input.userId),
    name: input.displayName,
    app: input.app,
    iat,
    exp: iat + GAMES_JWT_TTL_SEC,
    jti: randomUUID(),
  };

  const header = { alg: "EdDSA", typ: "JWT", kid: GAMES_JWT_KID };
  const signingInput = `${b64urlJson(header)}.${b64urlJson(claims)}`;
  const signature = cryptoSign(null, Buffer.from(signingInput, "utf8"), privateKey);
  return {
    token: `${signingInput}.${b64url(signature)}`,
    claims,
  };
}

export function verifyGamesJwt(
  token: string,
  options?: { privateKeyPem?: string; nowSec?: number }
): GamesJwtClaims {
  const parts = token.split(".");
  if (parts.length !== 3) throw new Error("Invalid JWT format");
  const [h, p, s] = parts;
  const header = JSON.parse(Buffer.from(h, "base64url").toString("utf8")) as {
    alg?: string;
    kid?: string;
    typ?: string;
  };
  if (header.alg !== "EdDSA") throw new Error("Unexpected alg");
  if (header.kid !== GAMES_JWT_KID) throw new Error("Unexpected kid");

  const privateKey = loadGamesPrivateKey(options?.privateKeyPem);
  const publicKey = gamesPublicKeyFromPrivate(privateKey);
  const ok = cryptoVerify(
    null,
    Buffer.from(`${h}.${p}`, "utf8"),
    publicKey,
    Buffer.from(s, "base64url")
  );
  if (!ok) throw new Error("Invalid signature");

  const claims = JSON.parse(
    Buffer.from(p, "base64url").toString("utf8")
  ) as GamesJwtClaims;
  if (claims.iss !== GAMES_JWT_ISS) throw new Error("Invalid iss");
  if (claims.aud !== GAMES_JWT_AUD) throw new Error("Invalid aud");
  const now = options?.nowSec ?? Math.floor(Date.now() / 1000);
  if (typeof claims.exp !== "number" || claims.exp < now) {
    throw new Error("Token expired");
  }
  if (typeof claims.iat !== "number" || claims.exp - claims.iat > GAMES_JWT_TTL_SEC) {
    throw new Error("Token lifetime too long");
  }
  if (!claims.sub || !claims.app || !claims.jti) {
    throw new Error("Missing claims");
  }
  return claims;
}
