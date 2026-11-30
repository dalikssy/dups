"use client";
import { useEffect, useState } from "react";
import { Bar, BarChart, CartesianGrid, Cell, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { PALETTE, VIDEO_METRICS, big, clock, csDate, hrs, pct, signed, usd, whole } from "@/lib/ytReport";

// The detailed YouTube report, in Czech. reports are newest first.

const TOOLTIP = { background: "#121212", border: "1px solid #333", borderRadius: 12, color: "#f7f7f7", fontSize: 13 };
const short = (text, n = 26) => (text && text.length > n ? `${text.slice(0, n - 1).trim()}…` : text || "");
const has = (items) => Array.isArray(items) && items.some((i) => i.pct != null);

// Counts up to the value when it first shows or changes.
function useCount(target) {
  const [n, setN] = useState(target || 0);
  useEffect(() => {
    if (target == null) return undefined;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      setN(target);
      return undefined;
    }
    let frame;
    const start = performance.now();
    const tick = (now) => {
      const t = Math.min((now - start) / 800, 1);
      setN(target * (1 - (1 - t) ** 3));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target]);
  return n;
}

function Kpi({ label, value, format, color, sub }) {
  const n = useCount(value);
  return (
    <div className="glass cmp-kpi" style={{ "--c": color }}>
      <span className="tag">{label}</span>
      <b>{value == null ? "–" : format(n)}</b>
      {sub && <span className="small muted">{sub}</span>}
    </div>
  );
}

// One stacked bar with a legend underneath.
function Split({ items, colors = PALETTE }) {
  const rows = (items || []).filter((i) => i.pct != null);
  return (
    <div className="stack" style={{ gap: 10 }}>
      <div className="cmp-split" role="img" aria-label={rows.map((r) => `${r.label} ${pct(r.pct)}`).join(", ")}>
        {rows.map((r, i) => <i key={r.label} style={{ flexGrow: r.pct || 0.0001, background: colors[i % colors.length] }} title={`${r.label}: ${pct(r.pct)}`} />)}
      </div>
      <div className="yt-legend">
        {rows.map((r, i) => (
          <span key={r.label}>
            <i style={{ background: colors[i % colors.length] }} />
            {r.label} <b>{pct(r.pct)}</b>
          </span>
        ))}
      </div>
    </div>
  );
}

// A list of labelled bars scaled to the largest value.
function Bars({ items, color, format = (n) => pct(n) }) {
  const rows = (items || []).filter((i) => i.pct != null);
  const top = Math.max(...rows.map((r) => r.pct), 1);
  return (
    <div className="yt-bars">
      {rows.map((r, i) => (
        <div key={r.label} className="yt-bar">
          <span>{r.label}</span>
          <span className="cmp-track"><i style={{ width: `${Math.max(1.5, (r.pct / top) * 100)}%`, background: color || PALETTE[i % PALETTE.length] }} /></span>
          <b>{format(r.pct)}</b>
        </div>
      ))}
    </div>
  );
}

function Meter({ value, color, label, note }) {
  return (
    <div className="cmp-meter">
      <div className="row" style={{ justifyContent: "space-between" }}>
        <span className="small">{label}</span>
        <b className="small">{note}</b>
      </div>
      <span className="cmp-track"><i style={{ width: `${Math.max(2, Math.min(100, value || 0))}%`, background: color }} /></span>
    </div>
  );
}

function Panel({ title, sub, children, wide }) {
  return (
    <section className={`glass hub-chart ${wide ? "yt-wide" : ""}`}>
      <div className="stack" style={{ gap: 4 }}>
        <h3>{title}</h3>
        {sub && <span className="small muted">{sub}</span>}
      </div>
      {children}
    </section>
  );
}

// pdfBase: the PDF of a report is at {pdfBase}/{id}/pdf
export default function YouTubeReport({ reports, pdfBase }) {
  const [id, setId] = useState(reports[0]?.id);
  const [metric, setMetric] = useState("views");
  const [pick, setPick] = useState(0);
  const report = reports.find((r) => r.id === id) || reports[0];
  if (!report) return <p className="muted">Zatím tu nejsou žádná data.</p>;

  const d = report.data || {};
  const c = d.channel || {};
  const a = d.audience || {};
  const videos = d.videos || [];
  const shorts = d.shorts || [];
  const m = VIDEO_METRICS.find((x) => x.key === metric);
  const video = videos[Math.min(pick, videos.length - 1)];
  const trend = [...reports].reverse().map((r) => ({ date: r.as_of, subscribers: r.data?.channel?.subscribers, views: r.data?.channel?.views }));

  return (
    <div className="cmp yt stack" style={{ gap: 18 }}>
      <div className="row cmp-bar">
        <div className="row" style={{ gap: 10 }}>
          {reports.length > 1 ? (
            <label className="row small" style={{ gap: 8 }}>
              Stav k
              <select className="field" style={{ width: "auto" }} value={report.id} onChange={(e) => setId(Number(e.target.value))}>
                {reports.map((r) => <option key={r.id} value={r.id}>{csDate(r.as_of)}</option>)}
              </select>
            </label>
          ) : (
            <span className="tag dim">Stav k {csDate(report.as_of, true)}</span>
          )}
          {d.period_label && <span className="small muted">{d.period_label}</span>}
        </div>
        {pdfBase && report.id > 0 && <a className="btn primary" href={`${pdfBase}/${report.id}/pdf`}>Stáhnout PDF</a>}
      </div>

      <div className="cmp-kpis">
        <Kpi label="Odběratelé" value={c.subscribers} format={whole} color="#8efc09" sub={c.subscribers_gained != null ? `${signed(c.subscribers_gained)} za období` : null} />
        <Kpi label="Zhlédnutí" value={c.views} format={big} color="#00fffc" sub={c.views_videos != null ? `videa ${big(c.views_videos)} · Shorts ${big(c.views_shorts)}` : null} />
        <Kpi label="Doba sledování" value={c.watch_hours} format={hrs} color="#ff5fa2" sub={c.engaged_views != null ? `${big(c.engaged_views)} engaged views` : null} />
        <Kpi label="Měsíční diváci" value={c.monthly_viewers} format={big} color="#ffc94d" sub={c.new_viewers_videos != null ? `noví: videa ${big(c.new_viewers_videos)} · Shorts ${big(c.new_viewers_shorts)}` : null} />
        <Kpi label="Za posledních 48 h" value={c.views_48h} format={big} color="#b48cff" sub="zhlédnutí" />
        <Kpi label="Tržby" value={c.revenue_usd} format={usd} color="#ff9f43" sub={c.partner_program} />
      </div>

      {trend.length > 1 && (
        <Panel title="Vývoj kanálu" sub="Odběratelé a zhlédnutí podle jednotlivých reportů">
          <div style={{ height: 240 }}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={trend} margin={{ top: 8, right: 16, bottom: 0, left: 0 }}>
                <CartesianGrid stroke="#2c2c2c" vertical={false} />
                <XAxis dataKey="date" tickFormatter={(v) => csDate(v)} stroke="#a3a3a3" tick={{ fontSize: 12 }} tickLine={false} />
                <YAxis yAxisId="s" tickFormatter={big} stroke="#8efc09" tick={{ fontSize: 12 }} tickLine={false} axisLine={false} width={52} />
                <YAxis yAxisId="v" orientation="right" tickFormatter={big} stroke="#00fffc" tick={{ fontSize: 12 }} tickLine={false} axisLine={false} width={52} />
                <Tooltip contentStyle={TOOLTIP} labelFormatter={(v) => csDate(v, true)} formatter={(v, k) => [big(v), k === "subscribers" ? "Odběratelé" : "Zhlédnutí"]} />
                <Line yAxisId="s" dataKey="subscribers" stroke="#8efc09" strokeWidth={2.5} dot={{ r: 4 }} isAnimationActive={false} />
                <Line yAxisId="v" dataKey="views" stroke="#00fffc" strokeWidth={2.5} dot={{ r: 4 }} isAnimationActive={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Panel>
      )}

      {has(d.traffic_sources) && (
        <Panel title="Odkud diváci přicházejí" sub="Podíl zhlédnutí kanálu podle zdroje">
          <Split items={d.traffic_sources} />
        </Panel>
      )}

      {videos.length > 0 && (
        <Panel title="Videa" sub="Porovnání dílů. Klikněte na sloupec pro detail.">
          <div className="row cmp-chips" role="group" aria-label="Metrika">
            {VIDEO_METRICS.filter((x) => videos.some((v) => v[x.key] != null)).map((x) => (
              <button key={x.key} type="button" className={`cmp-chip ${metric === x.key ? "on" : ""}`} aria-pressed={metric === x.key} onClick={() => setMetric(x.key)}>
                {x.label}
              </button>
            ))}
          </div>
          <div style={{ height: 260 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={videos.map((v, i) => ({ i, name: short(v.short_title || v.title), value: v[metric] }))}
                margin={{ top: 8, right: 8, bottom: 0, left: 0 }}
                barCategoryGap="28%"
                style={{ cursor: "pointer" }}
                onClick={(s) => {
                  const i = Number(s?.activeTooltipIndex ?? s?.activeIndex);
                  if (Number.isInteger(i) && videos[i]) setPick(i);
                }}
              >
                <CartesianGrid stroke="#2c2c2c" vertical={false} />
                <XAxis dataKey="name" stroke="#a3a3a3" tick={{ fontSize: 11 }} tickLine={false} axisLine={{ stroke: "#2c2c2c" }} interval={0} />
                <YAxis tickFormatter={(n) => (metric.endsWith("pct") ? `${n} %` : big(n))} stroke="#a3a3a3" tick={{ fontSize: 12 }} tickLine={false} axisLine={false} width={52} />
                <Tooltip contentStyle={TOOLTIP} cursor={{ fill: "rgb(255 255 255 / 0.05)" }} formatter={(v) => [m.format(v), m.label]} />
                <Bar dataKey="value" radius={[8, 8, 0, 0]} isAnimationActive={false} onClick={(e) => setPick(e?.payload?.i ?? pick)}>
                  {videos.map((v, i) => <Cell key={i} fill={PALETTE[i % PALETTE.length]} fillOpacity={i === pick ? 1 : 0.4} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          {video && (
            <div className="yt-video" style={{ "--c": PALETTE[pick % PALETTE.length] }}>
              <div className="row" style={{ justifyContent: "space-between", alignItems: "flex-start" }}>
                <div className="stack" style={{ gap: 4 }}>
                  <span className="tag">{video.short_title || "Video"}</span>
                  <b>{video.title}</b>
                  <span className="small muted">
                    {[video.published && `Zveřejněno ${csDate(video.published)}`, video.length_s && `délka ${clock(video.length_s)}`].filter(Boolean).join(" · ")}
                  </span>
                </div>
                <div className="row cmp-chips">
                  {videos.map((v, i) => (
                    <button key={i} type="button" className={`cmp-chip ${i === pick ? "on" : ""}`} style={{ "--c": PALETTE[i % PALETTE.length] }} aria-pressed={i === pick} onClick={() => setPick(i)}>
                      {String(i + 1).padStart(2, "0")}
                    </button>
                  ))}
                </div>
              </div>
              <div className="yt-stats">
                {[
                  ["Zhlédnutí", whole(video.views)],
                  ["Engaged views", whole(video.engaged_views)],
                  ["Doba sledování", hrs(video.watch_hours)],
                  ["Noví odběratelé", video.subscribers != null ? signed(video.subscribers) : "–"],
                  ["Zobrazení miniatury", big(video.impressions)],
                  ["CTR", pct(video.ctr_pct)],
                  ["Prům. doba sledování", video.avd_s != null ? `${clock(video.avd_s)} (${pct(video.avd_pct, 0)})` : pct(video.avd_pct, 0)],
                  ["Líbí se", pct(video.likes_pct)],
                  ["Komentáře", whole(video.comments)],
                  ["Noví diváci", pct(video.new_viewers_pct, 0)],
                ].map(([label, value]) => (
                  <div key={label}>
                    <span className="small muted">{label}</span>
                    <b>{value}</b>
                  </div>
                ))}
              </div>
              {video.avd_pct != null && <Meter value={video.avd_pct} color={PALETTE[pick % PALETTE.length]} label="Kolik videa diváci v průměru zhlédnou" note={pct(video.avd_pct, 0)} />}
              {video.sources?.some((s) => s.views) && (
                <div className="stack" style={{ gap: 8 }}>
                  <span className="small muted">Zdroje zhlédnutí</span>
                  <Split items={(() => {
                    const total = video.sources.reduce((t, s) => t + (s.views || 0), 0);
                    return video.sources.map((s) => ({ label: `${s.label} ${big(s.views)}`, pct: total ? ((s.views || 0) / total) * 100 : null }));
                  })()} />
                </div>
              )}
            </div>
          )}
        </Panel>
      )}

      {shorts.length > 0 && (
        <Panel title="Shorts" sub={c.subs_from_shorts != null ? `Shorts přinesly ${signed(c.subs_from_shorts)} odběratelů` : null}>
          <div className="yt-shorts">
            {shorts.map((s, i) => (
              <article key={i} className="yt-short" style={{ "--c": PALETTE[(i + 1) % PALETTE.length] }}>
                <span className="small muted">{[csDate(s.published), s.length_s && `${Math.round(s.length_s)} s`].filter(Boolean).join(" · ")}</span>
                <b className="small">{s.title}</b>
                <strong>{whole(s.views)}<span className="small muted"> zhlédnutí</span></strong>
                {s.stayed_pct != null && <Meter value={s.stayed_pct} color={PALETTE[(i + 1) % PALETTE.length]} label="Zůstali sledovat" note={pct(s.stayed_pct)} />}
                <div className="yt-mini">
                  <span>♥ {whole(s.likes)}</span>
                  <span>+{whole(s.subscribers)} odb.</span>
                  <span>💬 {whole(s.comments)}</span>
                </div>
              </article>
            ))}
          </div>
        </Panel>
      )}

      <div className="yt-audience">
        {has(a.ages) && (
          <Panel title="Věk diváků">
            <div style={{ height: 210 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={a.ages} margin={{ top: 8, right: 4, bottom: 0, left: 0 }} barCategoryGap="18%">
                  <XAxis dataKey="label" stroke="#a3a3a3" tick={{ fontSize: 11 }} tickLine={false} axisLine={{ stroke: "#2c2c2c" }} interval={0} />
                  <YAxis hide />
                  <Tooltip contentStyle={TOOLTIP} cursor={{ fill: "rgb(255 255 255 / 0.05)" }} formatter={(v) => [pct(v), "Podíl"]} />
                  <Bar dataKey="pct" radius={[6, 6, 0, 0]} isAnimationActive={false}>
                    {a.ages.map((g, i) => {
                      const top = Math.max(...a.ages.map((x) => x.pct || 0));
                      return <Cell key={i} fill={g.pct === top ? "#8efc09" : "#00fffc"} fillOpacity={g.pct === top ? 1 : 0.55} />;
                    })}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Panel>
        )}
        {has(a.gender) && (
          <Panel title="Pohlaví">
            <Split items={a.gender} colors={["#00fffc", "#ff5fa2"]} />
          </Panel>
        )}
        {has(a.countries) && (
          <Panel title="Země">
            <Bars items={a.countries} />
          </Panel>
        )}
        {has(a.devices) && (
          <Panel title="Zařízení" sub="Podle doby sledování">
            <div className="yt-donut">
              <ResponsiveContainer width="100%" height={180}>
                <PieChart>
                  <Pie data={a.devices.filter((x) => x.pct != null)} dataKey="pct" nameKey="label" innerRadius="58%" outerRadius="92%" paddingAngle={2} stroke="none" isAnimationActive={false}>
                    {a.devices.map((x, i) => <Cell key={i} fill={PALETTE[i % PALETTE.length]} />)}
                  </Pie>
                  <Tooltip contentStyle={TOOLTIP} formatter={(v, n) => [pct(v), n]} />
                </PieChart>
              </ResponsiveContainer>
              <div className="yt-legend">
                {a.devices.filter((x) => x.pct != null).map((x, i) => (
                  <span key={x.label}><i style={{ background: PALETTE[i % PALETTE.length] }} />{x.label} <b>{pct(x.pct)}</b></span>
                ))}
              </div>
            </div>
          </Panel>
        )}
        {has(a.behaviour) && (
          <Panel title="Jací diváci to jsou">
            <Split items={a.behaviour} colors={["#8efc09", "#ffc94d", "#ff5fa2"]} />
            {a.subscriber_watch_pct != null && <Meter value={a.subscriber_watch_pct} color="#b48cff" label="Doba sledování od odběratelů" note={pct(a.subscriber_watch_pct)} />}
          </Panel>
        )}
        {has(a.formats) && (
          <Panel title="Vracející se diváci podle formátu">
            <Split items={a.formats} colors={["#00fffc", "#8efc09", "#ff9f43"]} />
          </Panel>
        )}
      </div>

      {d.also_watched?.length > 0 && (
        <Panel title="Vaši diváci sledují také">
          <div className="yt-tags">
            {d.also_watched.map((ch) => (
              <span key={ch.name} className="cmp-chip">
                {ch.name}
                {ch.subscribers != null && <span className="muted">{big(ch.subscribers)}</span>}
              </span>
            ))}
          </div>
        </Panel>
      )}
    </div>
  );
}
