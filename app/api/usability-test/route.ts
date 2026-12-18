import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { parseSubmission } from "@/lib/usability/data";

export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 100_000;

/**
 * POST /api/usability-test — saves (creates or updates) one participant's session.
 * Called after every step, so answers are kept even if the participant stops halfway.
 * Stored anonymously by participant code; data stays in this app's own database.
 */
export async function POST(request: Request) {
  const text = await request.text();
  if (text.length > MAX_BODY_BYTES) return Response.json({ error: "too large" }, { status: 413 });

  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return Response.json({ error: "invalid json" }, { status: 400 });
  }

  const submission = parseSubmission(body);
  if (!submission) return Response.json({ error: "invalid submission" }, { status: 400 });

  const { id, participantCode, taskOrder, completed, answers } = submission;
  try {
    const existing = await prisma.usabilityResponse.findUnique({ where: { id }, select: { participantCode: true } });
    if (existing && existing.participantCode !== participantCode) {
      return Response.json({ error: "session belongs to another participant" }, { status: 409 });
    }
    await prisma.usabilityResponse.upsert({
      where: { id },
      create: { id, participantCode, taskOrder, completed, answers: answers as Prisma.InputJsonObject },
      update: { completed, answers: answers as Prisma.InputJsonObject },
    });
    return Response.json({ ok: true });
  } catch (error) {
    console.error("Usability test: could not save response", error);
    return Response.json({ error: "database error" }, { status: 503 });
  }
}
