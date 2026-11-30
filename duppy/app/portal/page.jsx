import { redirect } from "next/navigation";
import { currentClient, signOut } from "@/lib/portal/auth";
import Link from "next/link";
import { clientDetail } from "@/lib/adminhub/clients";
import { listCampaigns } from "@/lib/adminhub/campaigns";
import { listReports } from "@/lib/adminhub/youtube";
import { compact } from "@/lib/campaignFields";
import { big, csDate, signed } from "@/lib/ytReport";
import { portalText } from "@/lib/portalText";
import Logo from "@/components/Brand/Logo";
import Backdrop from "@/components/Brand/Backdrop";
import Charts from "@/components/Portal/Charts";

export const dynamic = "force-dynamic";

const STATUS_PILL = { in_progress: "warn", review: "info", done: "ok" };

export default async function Portal() {
  const me = await currentClient();
  if (!me) redirect("/portal/login");
  // Everything shown here is loaded for the signed-in client's own id only.
  const [{ client, deliverables, stats, reports }, campaigns, youtube] = await Promise.all([
    clientDetail(me.id, { forClient: true }),
    listCampaigns(me.id),
    listReports(me.id, { forClient: true }),
  ]);
  const t = portalText(client.language);
  const day = (iso) =>
    new Date(`${iso}T00:00:00Z`).toLocaleDateString(t.locale, { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

  async function logout() {
    "use server";
    signOut();
    redirect("/portal/login");
  }

  const open = deliverables.filter((d) => d.status !== "done");
  const done = deliverables.filter((d) => d.status === "done");
  const yt = youtube[0]?.data?.channel;

  return (
    <>
      <Backdrop lines={false} quiet />
      <main className="portal">
        <div className="portal-top">
          <Logo variant="full" height={24} />
          <form action={logout}>
            <button className="btn sm quiet" type="submit">{t.signOut}</button>
          </form>
        </div>

        <header className="hub-head hero" style={{ "--art": "url(/brand/bg-hero-portal.jpg)" }}>
          <div>
            <span className="tag">{t.tag}</span>
            <h1>{client.name}</h1>
            <p className="lede">{t.lede}</p>
          </div>
        </header>

        {youtube.length > 0 && (
          <section>
            <span className="tag">{t.youtubeTag}</span>
            <h2>{t.youtube}</h2>
            <Link className="glass cmp-card" href="/portal/youtube">
              <b>
                {[yt?.subscribers != null && `${big(yt.subscribers)} odb.`, yt?.views != null && `${big(yt.views)} zhl.`, yt?.watch_hours != null && `${big(yt.watch_hours)} h`]
                  .filter(Boolean)
                  .join(" · ")}
              </b>
              <span className="btn sm primary">{t.youtubeOpen}</span>
              <span className="small muted">
                {[`${csDate(youtube[0].as_of, true)}`, yt?.subscribers_gained != null && `${signed(yt.subscribers_gained)} odběratelů za období`].filter(Boolean).join(" · ")}
              </span>
            </Link>
          </section>
        )}

        {campaigns.length > 0 && (
          <section>
            <span className="tag">{t.campaignsTag}</span>
            <h2>{t.campaigns}</h2>
            <div className="cmp-list">
              {campaigns.map((c) => (
                <Link key={c.id} className="glass cmp-card" href={`/portal/campaigns/${c.id}`}>
                  <b>{c.name}</b>
                  <span className="btn sm">{t.openReport}</span>
                  <span className="small muted">
                    {[c.brand, c.starts && day(c.starts), t.videos(c.videos), c.views ? t.views(compact(c.views)) : null].filter(Boolean).join(" · ")}
                  </span>
                </Link>
              ))}
            </div>
          </section>
        )}

        <section>
          <span className="tag">{t.numbersTag}</span>
          <h2>{t.numbers}</h2>
          <Charts stats={stats} language={client.language} />
        </section>

        <section>
          <span className="tag">{t.deliverablesTag}</span>
          <h2>{t.deliverables}</h2>
          {deliverables.length === 0 && <p className="muted">{t.noDeliverables}</p>}
          {[...open, ...done].map((d) => (
            <article className="glass portal-dlv" key={d.id}>
              <b>{d.title}</b>
              <span className="small muted">{d.due_date ? t.due(day(d.due_date)) : ""}</span>
              <span className={`pill ${STATUS_PILL[d.status] || ""}`}>{t.status[d.status] || d.status}</span>
            </article>
          ))}
        </section>

        <section>
          <span className="tag">{t.reportsTag}</span>
          <h2>{t.reports}</h2>
          {reports.length === 0 && <p className="muted">{t.noReports}</p>}
          {reports.map((r) => (
            <article className="glass portal-report" key={r.id}>
              <span className="tag blue">{t.weekOf(day(r.week))}</span>
              <p>{r.body}</p>
            </article>
          ))}
        </section>
      </main>
    </>
  );
}
