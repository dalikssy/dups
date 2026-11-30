import { PDFDocument } from "pdf-lib";
import { LOGOS } from "../../components/Brand/logoData.js";
import { BLACK, DIM, Doc, ENERGY, H, LINE, M, PAD, SPACE, W, WHITE, block, roundRect } from "./auditPdf";
import { bar, hex, tiles } from "./campaignPdf";
import { plainText } from "../campaignFields";
import { PALETTE, big, clock, csDate, hrs, pct, signed, usd, whole } from "../ytReport";

// The detailed YouTube report as a branded PDF, in Czech, with the same
// numbers as the portal page.

const INNER = W - 2 * M;
const shown = (items) => (items || []).filter((i) => i.pct != null);

// Coloured dots with labels, in `cols` columns.
function legend(doc, items, colors = PALETTE, cols = 3) {
  const colW = INNER / cols;
  for (let i = 0; i < items.length; i += cols) {
    const row = items.slice(i, i + cols).map((item) => block(`${plainText(item.label)}  ${pct(item.pct)}`, { style: "strong", size: 9, width: colW - 18 }));
    const height = Math.max(...row.map((b) => b.height));
    doc.ensure(height + SPACE.sm);
    row.forEach((b, j) => {
      const x = M + j * colW;
      doc.path(roundRect(x, doc.y + 1, 7, 7, 2), { color: hex(colors[(i + j) % colors.length]) });
      doc.draw(b, x + 14, doc.y);
    });
    doc.y += height + SPACE.sm;
  }
}

function split(doc, items, colors = PALETTE, cols = 3) {
  const rows = shown(items);
  if (!rows.length) return;
  doc.ensure(14 + SPACE.md + 20);
  bar(doc, M, doc.y, INNER, rows.map((r, i) => ({ value: r.pct, color: colors[i % colors.length] })), rows.reduce((t, r) => t + r.pct, 0), 14);
  doc.y += 14 + SPACE.md;
  legend(doc, rows, colors, cols);
}

// Labelled bars, one per line, scaled to the largest value.
function bars(doc, items, labelW = 110) {
  const rows = shown(items);
  const top = Math.max(...rows.map((r) => r.pct), 1);
  rows.forEach((r, i) => {
    const label = block(plainText(r.label), { style: "strong", size: 9, width: labelW });
    doc.ensure(label.height + SPACE.sm);
    doc.draw(label, M, doc.y);
    doc.draw(block(pct(r.pct), { style: "number", size: 9, width: INNER, align: "right" }), M, doc.y);
    bar(doc, M + labelW, doc.y - 0.5, INNER - labelW - 60, [{ value: r.pct, color: PALETTE[i % PALETTE.length] }], top);
    doc.y += label.height + SPACE.sm + 2;
  });
}

function subhead(doc, text) {
  const b = block(text, { style: "label", size: 7, color: DIM, width: INNER });
  doc.ensure(b.height + SPACE.md + 40);
  doc.y += doc.draw(b, M, doc.y) + SPACE.md;
}

function cover(doc, report) {
  const d = report.data || {};
  const c = d.channel || {};
  doc.newPage({ plain: true });

  const motif = [0.3, 0.42, 0.38, 0.58, 0.5, 0.74, 0.66, 1];
  motif.forEach((v, i) => {
    const h = v * 230;
    const x = W - M - (motif.length - i) * 34 + 8;
    doc.path(roundRect(x, 70 + 230 - h, 26, h, 8), { color: hex(PALETTE[i % PALETTE.length]), opacity: 0.35 + 0.55 * (i / (motif.length - 1)) });
  });

  const logo = LOGOS.full;
  doc.path(logo.d, { x: M, y: M, scale: 22 / logo.height, color: WHITE });

  const width = INNER - 20;
  let y = H * 0.44;
  y += doc.draw(block("YouTube report_", { style: "label", size: 8.5, color: ENERGY, width }), M, y) + SPACE.md;
  y += doc.draw(block(plainText(c.name || report.client), { style: "display", size: 32, width }), M, y) + SPACE.md;
  const meta = [c.handle, `Stav k ${csDate(report.as_of, true)}`].filter(Boolean).join("  ·  ");
  y += doc.draw(block(meta, { style: "label", size: 7.5, color: hex("#00fffc"), width }), M, y) + SPACE.sm;
  if (d.period_label) y += doc.draw(block(plainText(d.period_label), { size: 10, color: DIM, width }), M, y);
  doc.y = y + SPACE.lg;

  tiles(doc, [
    { label: "Odběratelé", value: whole(c.subscribers), color: "#8efc09", size: 22, sub: c.subscribers_gained != null ? `${signed(c.subscribers_gained)} za období` : null },
    { label: "Zhlédnutí", value: big(c.views), color: "#00fffc", size: 22 },
    { label: "Doba sledování", value: hrs(c.watch_hours), color: "#ff5fa2", size: 22 },
  ]);

  doc.path(`M${M} ${H - M - SPACE.md}H${W - M}`, { borderColor: LINE, borderWidth: 0.75 });
  doc.draw(block(`Připraveno ${csDate(new Date().toISOString(), true)}`, { style: "label", size: 7, color: DIM, width: 300 }), M, H - M);
  doc.draw(block("www.dupscaled.com", { style: "label", size: 7, color: DIM, width: INNER, align: "right" }), M, H - M);
}

export async function youtubePdf(report) {
  const d = report.data || {};
  const c = d.channel || {};
  const a = d.audience || {};
  const videos = d.videos || [];
  const shorts = d.shorts || [];
  const name = plainText(c.name || report.client);

  const pdf = await PDFDocument.create();
  pdf.setTitle(`${name} · YouTube report · DUPSCALED`);
  pdf.setAuthor("DUPSCALED");
  pdf.setLanguage("cs-CZ");
  const doc = new Doc(pdf, `YouTube report  ·  ${name}`);

  cover(doc, report);
  doc.newPage();

  doc.section("Kanál", "Kanál v číslech", 120);
  tiles(doc, [
    { label: "Odběratelé", value: whole(c.subscribers), color: "#8efc09", sub: c.subscribers_gained != null ? `${signed(c.subscribers_gained)} za období` : null },
    { label: "Zhlédnutí", value: big(c.views), color: "#00fffc", sub: c.views_videos != null ? `videa ${big(c.views_videos)} · Shorts ${big(c.views_shorts)}` : null },
    { label: "Doba sledování", value: hrs(c.watch_hours), color: "#ff5fa2", sub: c.engaged_views != null ? `${big(c.engaged_views)} engaged views` : null },
    { label: "Měsíční diváci", value: big(c.monthly_viewers), color: "#ffc94d", sub: c.new_viewers_videos != null ? `noví: videa ${big(c.new_viewers_videos)} · Shorts ${big(c.new_viewers_shorts)}` : null },
    { label: "Za posledních 48 h", value: big(c.views_48h), color: "#b48cff", sub: "zhlédnutí" },
    { label: "Tržby", value: usd(c.revenue_usd), color: "#ff9f43", sub: c.partner_program ? plainText(c.partner_program) : null },
  ]);

  if (shown(d.traffic_sources).length) {
    doc.section("Návštěvnost", "Odkud diváci přicházejí", 80);
    split(doc, d.traffic_sources);
  }

  if (videos.length) {
    doc.section("Videa", "Porovnání dílů", 200);
    const most = Math.max(...videos.map((v) => v.views || 0), 1);
    videos.forEach((v, i) => {
      const title = block(plainText(v.short_title || v.title), { style: "strong", size: 9.5, width: INNER - 90 });
      doc.ensure(title.height + SPACE.sm + 8 + SPACE.md);
      doc.draw(title, M, doc.y);
      doc.draw(block(whole(v.views), { style: "number", size: 9.5, width: INNER, align: "right" }), M, doc.y);
      doc.y += title.height + SPACE.sm;
      bar(doc, M, doc.y, INNER, [{ value: v.views || 0, color: PALETTE[i % PALETTE.length] }], most);
      doc.y += 8 + SPACE.md;
    });

    // one table: metrics down, episodes across
    const inner = INNER - 2 * PAD;
    const labelW = inner * 0.34;
    const colW = (inner - labelW) / videos.length;
    const edge = (k) => labelW + (k + 1) * colW;
    const rows = [
      ["Zveřejněno", (v) => csDate(v.published)],
      ["Délka", (v) => clock(v.length_s)],
      ["Zhlédnutí", (v) => whole(v.views)],
      ["Engaged views", (v) => whole(v.engaged_views)],
      ["Doba sledování", (v) => hrs(v.watch_hours)],
      ["Noví odběratelé", (v) => (v.subscribers != null ? signed(v.subscribers) : "–")],
      ["Zobrazení miniatury", (v) => big(v.impressions)],
      ["CTR", (v) => pct(v.ctr_pct)],
      ["Prům. doba sledování", (v) => (v.avd_s != null ? `${clock(v.avd_s)} (${pct(v.avd_pct, 0)})` : pct(v.avd_pct, 0))],
      ["Líbí se", (v) => pct(v.likes_pct)],
      ["Komentáře", (v) => whole(v.comments)],
      ["Noví diváci", (v) => pct(v.new_viewers_pct, 0)],
    ];
    doc.y += SPACE.sm;
    doc.card([
      {
        gap: SPACE.md,
        blocks: videos.map((v, k) => block(plainText(v.short_title?.split(/\s[–-]\s/)[0] || `Díl ${k + 1}`).slice(0, 14), { style: "label", size: 6.5, color: hex(PALETTE[k % PALETTE.length]), width: edge(k), align: "right" })),
      },
      ...rows.map(([label, value], i) => ({
        gap: i < rows.length - 1 ? 8 : 0,
        blocks: [block(label, { size: 8.5, color: DIM, width: labelW }), ...videos.map((v, k) => block(value(v), { style: "strong", size: 8.5, width: edge(k), align: "right" }))],
      })),
    ]);
  }

  if (shorts.length) {
    doc.section("Shorts", "Krátká videa", 120);
    const inner = INNER - 2 * PAD;
    for (const [i, s] of shorts.entries()) {
      const facts = [
        `${whole(s.views)} zhlédnutí`,
        s.stayed_pct != null && `zůstalo ${pct(s.stayed_pct)}`,
        s.likes != null && `${whole(s.likes)} lajků`,
        s.subscribers != null && `${signed(s.subscribers)} odběratelů`,
        s.comments != null && `${whole(s.comments)} komentářů`,
      ].filter(Boolean).join("  ·  ");
      doc.card([
        { gap: SPACE.xs, blocks: [block([csDate(s.published), s.length_s && `${Math.round(s.length_s)} s`].filter(Boolean).join("  ·  "), { style: "label", size: 6.5, color: hex(PALETTE[(i + 1) % PALETTE.length]), width: inner })] },
        { gap: SPACE.sm, blocks: [block(plainText(s.title), { style: "strong", size: 10, width: inner })] },
        { gap: 0, blocks: [block(facts, { size: 8.5, color: DIM, width: inner })] },
      ]);
    }
  }

  if (shown(a.ages).length || shown(a.countries).length) {
    doc.section("Publikum", "Kdo se dívá", 120);
    if (shown(a.ages).length) {
      subhead(doc, "Věk");
      bars(doc, a.ages, 70);
      doc.y += SPACE.sm;
    }
    if (shown(a.gender).length) {
      subhead(doc, "Pohlaví");
      split(doc, a.gender, ["#00fffc", "#ff5fa2"], 2);
      doc.y += SPACE.sm;
    }
    if (shown(a.countries).length) {
      subhead(doc, "Země");
      bars(doc, a.countries);
      doc.y += SPACE.sm;
    }
    if (shown(a.devices).length) {
      subhead(doc, "Zařízení (podle doby sledování)");
      split(doc, a.devices, PALETTE, 4);
      doc.y += SPACE.sm;
    }
    if (shown(a.behaviour).length) {
      subhead(doc, "Jací diváci to jsou");
      split(doc, a.behaviour, ["#8efc09", "#ffc94d", "#ff5fa2"]);
      doc.y += SPACE.sm;
    }
    if (a.subscriber_watch_pct != null) {
      subhead(doc, "Doba sledování od odběratelů");
      split(doc, [{ label: "Odběratelé", pct: a.subscriber_watch_pct }, { label: "Neodběratelé", pct: 100 - a.subscriber_watch_pct }], ["#b48cff", "#333333"], 2);
    }
  }

  if (d.also_watched?.length) {
    doc.section("Publikum", "Vaši diváci sledují také", 60);
    const text = d.also_watched.map((ch) => `${plainText(ch.name)}${ch.subscribers != null ? ` (${big(ch.subscribers)})` : ""}`).join("   ·   ");
    const b = block(text, { style: "strong", size: 10, width: INNER });
    doc.ensure(b.height);
    doc.y += doc.draw(b, M, doc.y) + SPACE.md;
  }

  const closing = block("Děkujeme, tým DUPSCALED.", { style: "heading", size: 13, color: BLACK, width: INNER - 2 * PAD });
  const height = PAD * 2 + closing.height;
  doc.y += SPACE.lg;
  doc.ensure(height);
  doc.path(roundRect(M, doc.y, INNER, height, 14), { color: ENERGY });
  doc.draw(closing, M + PAD, doc.y + PAD);

  return pdf.save();
}

export function youtubePdfResponse(report, bytes) {
  const who = plainText(report.data?.channel?.name || report.client)
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^\w]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return new Response(bytes, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${who || "kanal"}-YouTube-report-${report.as_of}.pdf"`,
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}
