import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";

import { serverEnv } from "@/lib/env";
import type { LearningCondition } from "@/lib/permissions/learning";
import { PARTICIPANT_COOKIE, SECURE_COOKIES } from "@/server/auth/cookie-names";
import { PARTICIPANT_SESSION_TTL_SECONDS, signParticipantSession, verifyParticipantSession } from "@/server/auth/participant-session-token";
import { getStudySessionLookup } from "@/server/auth/study-session-port";
import { getPool } from "@/server/db/client";
import { allocateSession, applyDeviceCheckBeforeWalkthrough, reassignedSuccessor, StudyEngineError } from "@/server/study/engine";

export async function GET(request: NextRequest): Promise<NextResponse> {
  const to = (path: string) => NextResponse.redirect(new URL(path, request.url));
  const cookie = (await cookies()).get(PARTICIPANT_COOKIE)?.value;
  if (cookie === undefined) return to("/study");
  const secret = serverEnv().BETTER_AUTH_SECRET;
  const verified = await verifyParticipantSession(cookie, secret);
  if (!verified.ok) return to("/study/exit?reason=invalid-session");
  const record = await getStudySessionLookup().findSession(verified.claims.sessionId);
  if (!record || record.participantId !== verified.claims.participantId) return to("/study/exit?reason=invalid-session");
  const successor = record.status === "abandoned" ? await reassignedSuccessor(getPool(), record.sessionId) : null;
  if (successor) return withParticipantCookie(to("/study/session"), { participantId: record.participantId, ...successor }, secret);
  if (record.withdrawn || record.excluded || record.status === "completed" || record.status === "abandoned") return to("/study/exit?reason=session-ended");
  if (verified.claims.condition !== null && verified.claims.condition !== record.condition) return to("/study/exit?reason=invalid-session");

  let condition = record.condition;
  if (condition === null) {
    try {
      condition = (await allocateSession(getPool(), record.sessionId)).condition;
    } catch (err) {
      if (err instanceof StudyEngineError && err.code === "allocation_refused") return to("/study/session?allocation=refused");
      if (err instanceof StudyEngineError && err.code === "not_current_step") return to("/study/session");
      throw err;
    }
  }
  let sessionId = record.sessionId;
  let next = "/study/session";
  if (condition === "immersive") {
    let outcome: Awaited<ReturnType<typeof applyDeviceCheckBeforeWalkthrough>>;
    try {
      outcome = await applyDeviceCheckBeforeWalkthrough(getPool(), sessionId, { appBuild: serverEnv().APP_BUILD_VERSION });
    } catch (err) {
      if (err instanceof StudyEngineError && err.code === "session_closed") return to("/study/allocate");
      throw err;
    }
    if (outcome.kind === "reassigned") ({ sessionId, condition } = outcome);
    if (outcome.kind === "excluded") next = "/study/complete?status=excluded";
  }
  const response = to(next);
  if (verified.claims.condition === condition && verified.claims.sessionId === sessionId) return response;
  return withParticipantCookie(response, { participantId: record.participantId, sessionId, condition }, secret);
}

async function withParticipantCookie(response: NextResponse, claims: { participantId: string; sessionId: string; condition: LearningCondition | null }, secret: string): Promise<NextResponse> {
  const token = await signParticipantSession(claims, secret);
  response.cookies.set(PARTICIPANT_COOKIE, token, { httpOnly: true, secure: SECURE_COOKIES, sameSite: "lax", path: "/", maxAge: PARTICIPANT_SESSION_TTL_SECONDS });
  return response;
}
