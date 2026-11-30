import { currentClient } from "@/lib/portal/auth";
import { getReport } from "@/lib/adminhub/youtube";
import { youtubePdf, youtubePdfResponse } from "@/lib/adminhub/youtubePdf";
import { HttpError } from "@/lib/adminhub/errors";

export const dynamic = "force-dynamic";

// The signed-in client's own report as a PDF; any other id is "not found".
export async function GET(request, { params }) {
  const me = await currentClient();
  if (!me) return new Response("Přihlaste se", { status: 401 });
  try {
    const report = await getReport(me.id, Number(params.rid), { forClient: true });
    return youtubePdfResponse(report, await youtubePdf(report));
  } catch (e) {
    if (e instanceof HttpError) return new Response(e.message, { status: e.status });
    console.error(e);
    return new Response("Něco se pokazilo.", { status: 500 });
  }
}
