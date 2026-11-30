import { route, requireUser } from "@/lib/adminhub/session";
import { listReports, saveReport, deleteReport } from "@/lib/adminhub/youtube";

export const dynamic = "force-dynamic";

export const GET = route(async (request, { params }) => {
  await requireUser();
  return Response.json({ reports: await listReports(Number(params.id)) });
});

// {as_of, data, notes} saves a checked report; the same date replaces the earlier one.
export const POST = route(async (request, { params }) => {
  const user = await requireUser();
  return Response.json(await saveReport(Number(params.id), await request.json(), user));
});

export const DELETE = route(async (request, { params }) => {
  await requireUser();
  await deleteReport(Number(params.id), Number(new URL(request.url).searchParams.get("id")));
  return Response.json({ ok: true });
});
