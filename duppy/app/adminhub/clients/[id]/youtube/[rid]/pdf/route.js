import { route, requireUser } from "@/lib/adminhub/session";
import { getReport } from "@/lib/adminhub/youtube";
import { youtubePdf, youtubePdfResponse } from "@/lib/adminhub/youtubePdf";

export const dynamic = "force-dynamic";

export const GET = route(async (request, { params }) => {
  await requireUser();
  const report = await getReport(Number(params.id), Number(params.rid), { forClient: true });
  return youtubePdfResponse(report, await youtubePdf(report));
});
