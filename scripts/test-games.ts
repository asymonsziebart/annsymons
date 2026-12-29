/**
 * Unit tests for family games auth + JWT contract.
 * Run: npm run test:games
 */
import assert from "node:assert/strict";
import { generateKeyPairSync } from "crypto";
import {
  accessDecisionForSession,
  gamesLoginRedirectPath,
} from "../lib/siteUserEdge";
import {
  buildGamesAuthRedirectUrl,
  gamesReturnPath,
  GAMES_HOST,
  GAMES_PLAY_APPS,
  isGamesPlayApp,
} from "../lib/gamesAccess";
import {
  buildGamesJwks,
  GAMES_JWT_AUD,
  GAMES_JWT_ISS,
  GAMES_JWT_KID,
  GAMES_JWT_TTL_SEC,
  signGamesJwt,
  verifyGamesJwt,
} from "../lib/gamesJwt";
import {
  assertGamesAssetsOnDisk,
  contentTypeMatches,
  expectedContentType,
  gamesEmulatorAssets,
  loadGamesIndexHtml,
  parseGamesIndexAssets,
  resolveGamesAssetUrl,
} from "../lib/gamesPageAssets";

let passed = 0;
function test(name: string, fn: () => void) {
  try {
    fn();
    passed += 1;
    console.log(`ok - ${name}`);
  } catch (err) {
    console.error(`fail - ${name}`);
    throw err;
  }
}

const { privateKey } = generateKeyPairSync("ed25519");
const testPem = privateKey.export({ type: "pkcs8", format: "pem" }).toString();

test("games user is allowed on /games and /games/play/*", () => {
  assert.equal(
    accessDecisionForSession({ kind: "games" }, "/games"),
    "allow"
  );
  assert.equal(
    accessDecisionForSession({ kind: "games" }, "/games/"),
    "allow"
  );
  assert.equal(
    accessDecisionForSession(
      { kind: "games" },
      "/games/play/detective_barbie"
    ),
    "allow"
  );
  assert.equal(
    accessDecisionForSession({ kind: "games" }, "/games/js/desktop.js"),
    "allow"
  );
});

test("games user is blocked from admin and tasks", () => {
  assert.equal(
    accessDecisionForSession({ kind: "games" }, "/admin"),
    "deny"
  );
  assert.equal(
    accessDecisionForSession({ kind: "games" }, "/admin/users"),
    "deny"
  );
  assert.equal(
    accessDecisionForSession({ kind: "games" }, "/tasks"),
    "deny"
  );
  assert.equal(
    accessDecisionForSession({ kind: "games" }, "/blog"),
    "deny"
  );
});

test("anonymous visitor is treated as login redirect for /games", () => {
  assert.equal(
    accessDecisionForSession({ kind: "none" }, "/games"),
    "none"
  );
  assert.equal(
    gamesLoginRedirectPath("/games"),
    "/admin/login?next=%2Fgames"
  );
  assert.equal(
    gamesLoginRedirectPath("/games/play/spooky_mansion"),
    "/admin/login?next=%2Fgames%2Fplay%2Fspooky_mansion"
  );
});

test("owner and member admins can open /games", () => {
  assert.equal(
    accessDecisionForSession({ kind: "owner" }, "/games"),
    "allow"
  );
  assert.equal(
    accessDecisionForSession(
      { kind: "member", pages: ["/admin/recipes"] },
      "/games"
    ),
    "allow"
  );
  assert.equal(
    accessDecisionForSession(
      { kind: "member", pages: ["/admin/recipes"] },
      "/admin"
    ),
    "allow"
  );
  assert.equal(
    accessDecisionForSession(
      { kind: "member", pages: ["/admin/recipes"] },
      "/admin/users"
    ),
    "deny"
  );
});

test("JWT claims and EdDSA signature verify against JWKS", () => {
  const now = 1_700_000_000;
  const { token, claims } = signGamesJwt({
    userId: 42,
    displayName: "Test Kid",
    app: "detective_barbie",
    nowSec: now,
    privateKeyPem: testPem,
  });

  assert.equal(claims.iss, GAMES_JWT_ISS);
  assert.equal(claims.aud, GAMES_JWT_AUD);
  assert.equal(claims.sub, "42");
  assert.equal(claims.name, "Test Kid");
  assert.equal(claims.app, "detective_barbie");
  assert.equal(claims.iat, now);
  assert.equal(claims.exp, now + GAMES_JWT_TTL_SEC);
  assert.ok(claims.jti.length > 8);

  const [headerB64] = token.split(".");
  const header = JSON.parse(
    Buffer.from(headerB64, "base64url").toString("utf8")
  ) as { alg: string; typ: string; kid: string };
  assert.equal(header.alg, "EdDSA");
  assert.equal(header.typ, "JWT");
  assert.equal(header.kid, GAMES_JWT_KID);

  const verified = verifyGamesJwt(token, {
    privateKeyPem: testPem,
    nowSec: now,
  });
  assert.equal(verified.jti, claims.jti);

  const jwks = buildGamesJwks(testPem);
  assert.equal(jwks.keys.length, 1);
  assert.equal(jwks.keys[0]?.kty, "OKP");
  assert.equal(jwks.keys[0]?.crv, "Ed25519");
  assert.equal(jwks.keys[0]?.kid, GAMES_JWT_KID);
  assert.equal(jwks.keys[0]?.use, "sig");
  assert.equal(jwks.keys[0]?.alg, "EdDSA");
  assert.ok(typeof jwks.keys[0]?.x === "string" && jwks.keys[0].x.length > 20);
});

test("redirect URL format matches the family games contract", () => {
  const { token } = signGamesJwt({
    userId: 7,
    displayName: "Ann",
    app: "spooky_mansion",
    privateKeyPem: testPem,
  });
  const returnPath = gamesReturnPath("spooky_mansion");
  assert.equal(returnPath, GAMES_PLAY_APPS.spooky_mansion);

  const url = new URL(buildGamesAuthRedirectUrl(token, returnPath));
  assert.equal(url.origin, GAMES_HOST);
  assert.equal(url.pathname, "/tt-auth");
  assert.equal(url.searchParams.get("token"), token);
  assert.equal(url.searchParams.get("return"), returnPath);

  for (const app of Object.keys(GAMES_PLAY_APPS)) {
    assert.ok(isGamesPlayApp(app));
    const ret = gamesReturnPath(app);
    const built = buildGamesAuthRedirectUrl("tok", ret);
    assert.ok(built.startsWith(`${GAMES_HOST}/tt-auth?`));
    assert.ok(built.includes("token=tok"));
    assert.ok(built.includes(`return=${encodeURIComponent(ret)}`));
  }
});

test("games index assets are absolute under /games and resolve from /games without slash", () => {
  const html = loadGamesIndexHtml();
  const assets = parseGamesIndexAssets(html);
  assert.ok(assets.length >= 10, "expected CSS + JS assets");
  assertGamesAssetsOnDisk(assets);
  assertGamesAssetsOnDisk(gamesEmulatorAssets());

  for (const asset of assets) {
    assert.ok(
      asset.urlPath.startsWith("/games/"),
      `not under /games/: ${asset.urlPath}`
    );
    // From document URL /games (no slash), absolute paths stay under /games/
    const fromNoSlash = resolveGamesAssetUrl(
      "https://www.annsymons.com/games",
      asset.urlPath
    );
    assert.equal(fromNoSlash, asset.urlPath);
    // Relative styles.css would wrongly resolve to /styles.css — prove we don't ship that.
    const broken = resolveGamesAssetUrl(
      "https://www.annsymons.com/games",
      "styles.css"
    );
    assert.equal(broken, "/styles.css");
  }

  assert.equal(expectedContentType("/games/styles.css"), "text/css");
  assert.equal(
    expectedContentType("/games/js/desktop.js"),
    "application/javascript"
  );
  assert.ok(contentTypeMatches("text/css; charset=utf-8", "text/css"));
  assert.ok(
    contentTypeMatches(
      "application/javascript; charset=utf-8",
      "application/javascript"
    )
  );
  assert.ok(
    contentTypeMatches("text/javascript; charset=utf-8", "application/javascript")
  );
});

test("games user is allowed on every static asset path from the index", () => {
  const assets = [
    ...parseGamesIndexAssets(loadGamesIndexHtml()),
    ...gamesEmulatorAssets(),
  ];
  for (const asset of assets) {
    assert.equal(
      accessDecisionForSession({ kind: "games" }, asset.urlPath),
      "allow",
      asset.urlPath
    );
  }
  assert.equal(
    accessDecisionForSession({ kind: "none" }, "/games/styles.css"),
    "none"
  );
});

console.log(`\n${passed} tests passed`);
