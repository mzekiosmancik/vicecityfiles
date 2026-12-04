import { NextResponse, type NextRequest } from "next/server";
import { accounts } from "@/lib/account/backend";
import { withSession } from "@/lib/account/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET — downloads everything stored about the signed-in account as JSON. */
export async function GET(request: NextRequest) {
  return withSession(
    request,
    async (session) => {
      const data = await accounts().exportUser(session.userId);
      return new NextResponse(JSON.stringify(data, null, 2), {
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Content-Disposition": `attachment; filename="vicecityfiles-account-${session.userId}.json"`,
          "Cache-Control": "no-store",
        },
      });
    },
    "export",
  );
}
