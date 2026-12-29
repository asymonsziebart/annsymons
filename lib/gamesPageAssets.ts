import { readFileSync, existsSync } from "fs";
import path from "path";

/** Root URL prefix for the Time Travel static app. Always use absolute /games/… paths. */
export const GAMES_ASSET_BASE = "/games";

const QUERY_HASH = /[?#].*$/;

export type GamesPageAsset = {
  /** Absolute path as served, e.g. /games/styles.css */
  urlPath: string;
  /** Path relative to public/, e.g. games/styles.css */
  publicRel: string;
  /** Expected Content-Type (charset omitted). */
  contentType: string;
};

function stripQuery(url: string): string {
  return url.replace(QUERY_HASH, "");
}

export function expectedContentType(filePath: string): string {
  const ext = path.extname(filePath).toLowerCase();
  switch (ext) {
    case ".html":
      return "text/html";
    case ".css":
      return "text/css";
    case ".js":
      return "application/javascript";
    case ".wasm":
      return "application/wasm";
    case ".svg":
      return "image/svg+xml";
    case ".png":
      return "image/png";
    case ".woff":
      return "font/woff";
    case ".woff2":
      return "font/woff2";
    default:
      return "application/octet-stream";
  }
}

/**
 * Resolve an href/src from the games index against a document URL.
 * Absolute /games/… paths stay correct whether the document is /games or /games/.
 */
export function resolveGamesAssetUrl(
  documentUrl: string,
  href: string
): string {
  const cleaned = href.trim();
  if (!cleaned || cleaned.startsWith("data:") || cleaned.startsWith("blob:")) {
    return cleaned;
  }
  if (cleaned.startsWith("http://") || cleaned.startsWith("https://")) {
    return cleaned;
  }
  const base = new URL(documentUrl, "https://www.annsymons.com");
  return new URL(cleaned, base).pathname;
}

/** True when a path is a static asset under /games (not /games/play). */
export function isGamesStaticAssetPath(pathname: string): boolean {
  if (pathname === "/games" || pathname === "/games/") return false;
  if (pathname.startsWith("/games/play")) return false;
  return pathname.startsWith("/games/");
}

/**
 * Parse link/script references from the Time Travel index.html.
 * Paths must be absolute under /games so /games (no trailing slash) still works.
 */
export function parseGamesIndexAssets(
  html: string,
  options?: { requireAbsolute?: boolean }
): GamesPageAsset[] {
  const requireAbsolute = options?.requireAbsolute !== false;
  const found = new Map<string, GamesPageAsset>();
  const re =
    /(?:href|src)\s*=\s*["']([^"']+)["']/gi;
  let match: RegExpExecArray | null;
  while ((match = re.exec(html)) !== null) {
    const raw = match[1];
    if (!raw || raw.startsWith("#") || raw.startsWith("mailto:")) continue;
    const withoutQuery = stripQuery(raw);
    if (requireAbsolute && !withoutQuery.startsWith(`${GAMES_ASSET_BASE}/`)) {
      throw new Error(
        `Games page asset must be absolute under ${GAMES_ASSET_BASE}/: ${raw}`
      );
    }
    const urlPath = withoutQuery.startsWith("/")
      ? withoutQuery
      : `${GAMES_ASSET_BASE}/${withoutQuery}`;
    const publicRel = urlPath.replace(/^\//, "");
    found.set(urlPath, {
      urlPath,
      publicRel,
      contentType: expectedContentType(urlPath),
    });
  }
  return [...found.values()].sort((a, b) =>
    a.urlPath.localeCompare(b.urlPath)
  );
}

export function loadGamesIndexHtml(repoRoot = process.cwd()): string {
  return readFileSync(path.join(repoRoot, "public/games/index.html"), "utf8");
}

export function assertGamesAssetsOnDisk(
  assets: GamesPageAsset[],
  repoRoot = process.cwd()
): void {
  for (const asset of assets) {
    // publicRel is like "games/styles.css"
    const disk = path.join(repoRoot, "public", ...asset.publicRel.split("/"));
    if (!existsSync(disk)) {
      throw new Error(`Missing public file for ${asset.urlPath} (${disk})`);
    }
  }
}

/** Emulator files loaded via js-dos pathPrefix (not in index.html). */
export function gamesEmulatorAssets(): GamesPageAsset[] {
  const files = [
    "vendor/js-dos/emulators/emulators.js",
    "vendor/js-dos/emulators/wdosbox.js",
    "vendor/js-dos/emulators/wdosbox.wasm",
    "vendor/js-dos/emulators/wlibzip.js",
    "vendor/js-dos/emulators/wlibzip.wasm",
  ];
  return files.map((rel) => {
    const urlPath = `${GAMES_ASSET_BASE}/${rel}`;
    return {
      urlPath,
      publicRel: `games/${rel}`,
      contentType: expectedContentType(urlPath),
    };
  });
}

export function contentTypeMatches(
  actualHeader: string | null | undefined,
  expected: string
): boolean {
  if (!actualHeader) return false;
  const primary = actualHeader.split(";")[0]?.trim().toLowerCase() ?? "";
  const exp = expected.toLowerCase();
  if (primary === exp) return true;
  // Browsers / Next may serve JS as application/javascript or text/javascript
  if (
    exp === "application/javascript" &&
    (primary === "text/javascript" || primary === "application/javascript")
  ) {
    return true;
  }
  return false;
}
