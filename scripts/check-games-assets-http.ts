/**
 * Live HTTP check: every asset on the games index returns 200 + expected content-type
 * for a signed-in games-role session.
 *
 * Usage (against local next start or a preview):
 *   GAMES_CHECK_BASE=http://127.0.0.1:3333 \
 *   GAMES_CHECK_EMAIL=... GAMES_CHECK_PASSWORD=... \
 *   npx tsx scripts/check-games-assets-http.ts
 */
import assert from "node:assert/strict";
import {
  contentTypeMatches,
  loadGamesIndexHtml,
  parseGamesIndexAssets,
  gamesEmulatorAssets,
  type GamesPageAsset,
} from "../lib/gamesPageAssets";

const base = (process.env.GAMES_CHECK_BASE || "http://127.0.0.1:3333").replace(
  /\/$/,
  ""
);
const email = process.env.GAMES_CHECK_EMAIL?.trim();
const password = process.env.GAMES_CHECK_PASSWORD ?? "";

async function loginGamesUser(): Promise<string> {
  if (!email || !password) {
    throw new Error("Set GAMES_CHECK_EMAIL and GAMES_CHECK_PASSWORD");
  }
  const res = await fetch(`${base}/api/admin/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email,
      password,
      next: "/games",
    }),
  });
  const data = (await res.json()) as {
    ok?: boolean;
    mfaRequired?: boolean;
    kind?: string;
    error?: string;
  };
  if (!res.ok) {
    throw new Error(data.error || `login HTTP ${res.status}`);
  }
  if (data.mfaRequired !== false || data.kind !== "games") {
    throw new Error(
      `Expected password-only games login, got ${JSON.stringify(data)}`
    );
  }
  const setCookie = res.headers.getSetCookie?.() ?? [];
  const legacy = res.headers.get("set-cookie");
  const cookies = setCookie.length
    ? setCookie
    : legacy
      ? [legacy]
      : [];
  const session = cookies
    .map((c) => c.split(";")[0])
    .filter((c) => c.toLowerCase().startsWith("site_user_session="));
  if (!session.length) {
    throw new Error("No site_user_session cookie after games login");
  }
  return session.join("; ");
}

async function checkAsset(
  cookie: string,
  asset: GamesPageAsset
): Promise<void> {
  const res = await fetch(`${base}${asset.urlPath}`, {
    headers: { Cookie: cookie },
    redirect: "manual",
  });
  assert.equal(
    res.status,
    200,
    `${asset.urlPath} expected 200, got ${res.status}`
  );
  const ct = res.headers.get("content-type");
  assert.ok(
    contentTypeMatches(ct, asset.contentType),
    `${asset.urlPath} content-type ${ct} vs ${asset.contentType}`
  );
}

async function main() {
  const cookie = await loginGamesUser();
  console.log(`ok - signed in as games user against ${base}`);

  // /games (no trailing slash) must serve HTML — this is the URL iPhone Safari uses.
  const htmlPage = await fetch(`${base}/games`, {
    headers: { Cookie: cookie },
    redirect: "follow",
  });
  assert.equal(htmlPage.status, 200, `/games status ${htmlPage.status}`);
  const htmlCt = htmlPage.headers.get("content-type") || "";
  assert.ok(htmlCt.includes("text/html"), `html content-type ${htmlCt}`);
  const body = await htmlPage.text();
  assert.ok(body.includes("Time Travel"), "html body missing title");
  assert.ok(
    body.includes('href="/games/styles.css'),
    "html must reference absolute /games/styles.css"
  );
  // Absolute paths still resolve under /games when the document URL has no slash.
  assert.equal(
    new URL("/games/styles.css", "https://www.annsymons.com/games").pathname,
    "/games/styles.css"
  );
  console.log("ok - /games HTML 200 with absolute asset hrefs");

  const assets = [
    ...parseGamesIndexAssets(loadGamesIndexHtml()),
    ...gamesEmulatorAssets(),
  ];
  for (const asset of assets) {
    await checkAsset(cookie, asset);
    console.log(`ok - ${asset.urlPath} (${asset.contentType})`);
  }

  // Anonymous must not get assets
  const anon = await fetch(`${base}/games/styles.css`, { redirect: "manual" });
  assert.ok(
    anon.status === 307 || anon.status === 302 || anon.status === 308,
    `anon styles expected redirect, got ${anon.status}`
  );
  console.log(`ok - anonymous /games/styles.css redirects (${anon.status})`);

  console.log(`\n${assets.length} assets verified for signed-in games user`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
