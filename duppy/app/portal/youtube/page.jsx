import Link from "next/link";
import { redirect } from "next/navigation";
import { currentClient } from "@/lib/portal/auth";
import { listReports } from "@/lib/adminhub/youtube";
import Logo from "@/components/Brand/Logo";
import Backdrop from "@/components/Brand/Backdrop";
import YouTubeReport from "@/components/Portal/YouTubeReport";

export const dynamic = "force-dynamic";

export default async function Page() {
  const me = await currentClient();
  if (!me) redirect("/portal/login");
  // the signed-in client's own reports only, without the team's notes
  const reports = await listReports(me.id, { forClient: true });
  const channel = reports[0]?.data?.channel;

  return (
    <>
      <Backdrop lines={false} quiet />
      <main className="portal">
        <div className="portal-top">
          <Logo variant="full" height={24} />
          <Link className="btn sm quiet" href="/portal">← Zpět</Link>
        </div>
        <header className="hub-head hero" style={{ "--art": "url(/brand/bg-hero-portal.jpg)" }}>
          <div>
            <span className="tag">YouTube_report</span>
            <h1>{channel?.name || me.name}</h1>
            <p className="lede">{[channel?.handle, "Detailní čísla z YouTube Studia"].filter(Boolean).join(" · ")}</p>
          </div>
        </header>
        <YouTubeReport reports={reports} pdfBase="/portal/youtube" />
      </main>
    </>
  );
}
