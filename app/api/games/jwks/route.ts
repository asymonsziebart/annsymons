import { NextResponse } from "next/server";
import { buildGamesJwks } from "@/lib/gamesJwt";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const jwks = buildGamesJwks();
    return NextResponse.json(jwks, {
      headers: {
        "Cache-Control": "public, max-age=300",
      },
    });
  } catch {
    return NextResponse.json({ keys: [] }, { status: 500 });
  }
}
