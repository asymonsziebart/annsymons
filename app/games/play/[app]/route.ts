import { NextResponse } from "next/server";
import { getSiteUserSession } from "@/lib/siteUserAuth";
import {
  buildGamesAuthRedirectUrl,
  gamesReturnPath,
  isGamesPlayApp,
} from "@/lib/gamesAccess";
import { getGamesPrivateKeyPem, signGamesJwt } from "@/lib/gamesJwt";

export const dynamic = "force-dynamic";

function loginRedirect(request: Request, pathname: string) {
  const loginUrl = new URL("/admin/login", request.url);
  loginUrl.searchParams.set("next", pathname);
  return NextResponse.redirect(loginUrl);
}

function forbiddenRedirect(request: Request) {
  return NextResponse.redirect(new URL("/admin?denied=1", request.url));
}

export async function GET(
  request: Request,
  context: { params: Promise<{ app: string }> }
) {
  const { app: appRaw } = await context.params;
  const app = decodeURIComponent(appRaw || "").trim();
  const playPath = `/games/play/${encodeURIComponent(app)}`;

  if (!isGamesPlayApp(app)) {
    return NextResponse.redirect(new URL("/games", request.url));
  }

  const user = await getSiteUserSession();
  if (!user) {
    return loginRedirect(request, playPath);
  }

  // games role, owner, or any approved member (admin) may launch.
  if (user.role !== "games" && user.role !== "owner" && user.role !== "member") {
    return forbiddenRedirect(request);
  }

  if (!getGamesPrivateKeyPem()) {
    return NextResponse.json(
      { error: "Games JWT signing is not configured." },
      { status: 503 }
    );
  }

  const { token } = signGamesJwt({
    userId: user.id,
    displayName: user.name || user.email,
    app,
  });
  const returnPath = gamesReturnPath(app);
  const target = buildGamesAuthRedirectUrl(token, returnPath);
  return NextResponse.redirect(target, 302);
}
