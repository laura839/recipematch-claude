import type { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { safeEqual, toCsv } from "@/lib/usability/data";

export const dynamic = "force-dynamic";

/**
 * GET /api/usability-test/export?key=… — downloads all usability test sessions as CSV.
 * Only works when USABILITY_EXPORT_KEY is set in the hosting environment and the key matches.
 */
export async function GET(request: NextRequest) {
  const expected = process.env.USABILITY_EXPORT_KEY;
  if (!expected) {
    return new Response("Eksport pole seadistatud: lisa keskkonnamuutuja USABILITY_EXPORT_KEY.", { status: 503 });
  }
  const given = request.nextUrl.searchParams.get("key") ?? "";
  if (!safeEqual(given, expected)) return new Response("Vale võti.", { status: 401 });

  try {
    const rows = await prisma.usabilityResponse.findMany({ orderBy: [{ participantCode: "asc" }, { createdAt: "asc" }] });
    const date = new Date().toISOString().slice(0, 10);
    return new Response(toCsv(rows), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="recipematch-kasutajatestid-${date}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("Usability test: export failed", error);
    return new Response("Andmebaas pole kättesaadav.", { status: 503 });
  }
}
