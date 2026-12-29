/** Paths the family Time Travel desktop may use. */
export const GAMES_PATH_PREFIX = "/games";

export const GAMES_PLAY_APPS = {
  detective_barbie: "/static/games/time-travel/barbie-game/index.html?app=detective_barbie",
  bill_nye_stop_the_rock:
    "/static/games/time-travel/barbie-game/index.html?app=bill_nye_stop_the_rock",
  need_for_speed_ii:
    "/static/games/time-travel/barbie-game/index.html?app=need_for_speed_ii",
  spooky_mansion: "/static/games/time-travel/barbie-game/spooky.html",
} as const;

export type GamesPlayAppId = keyof typeof GAMES_PLAY_APPS;

export const GAMES_HOST =
  "https://symonsserver.tail637987.ts.net";

export function isGamesPath(pathname: string): boolean {
  return pathname === GAMES_PATH_PREFIX || pathname.startsWith(`${GAMES_PATH_PREFIX}/`);
}

export function isGamesPlayApp(app: string): app is GamesPlayAppId {
  return Object.prototype.hasOwnProperty.call(GAMES_PLAY_APPS, app);
}

export function gamesReturnPath(app: GamesPlayAppId): string {
  return GAMES_PLAY_APPS[app];
}

export function buildGamesAuthRedirectUrl(token: string, returnPath: string): string {
  const url = new URL("/tt-auth", GAMES_HOST);
  url.searchParams.set("token", token);
  url.searchParams.set("return", returnPath);
  return url.toString();
}
