import { route, requireUser } from "@/lib/adminhub/session";
import { extractReport } from "@/lib/adminhub/youtube";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

// {pdf: base64} or {text} -> the numbers Claude read, for the team to check before saving.
export const POST = route(async (request) => {
  await requireUser();
  return Response.json(await extractReport(await request.json()));
});
