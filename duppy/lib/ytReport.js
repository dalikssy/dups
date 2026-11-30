// The shape of a detailed YouTube report, shared by the extraction (as the
// JSON schema Claude is asked to fill in), the portal page and the PDF.
// The schema is too large for constrained decoding, so it goes to Claude in
// the prompt and conform() checks the answer against it.

const num = (description) => ({ type: "number", description });
const str = (description) => ({ type: "string", description });
const obj = (properties) => ({ type: "object", properties, required: Object.keys(properties), additionalProperties: false });
const list = (items, description) => ({ type: "array", items, description });
const shares = (description) => list(obj({ label: { type: "string" }, pct: num("Percent, 0-100") }), description);

export const YT_SCHEMA = obj({
  as_of: str("Date the data was taken, YYYY-MM-DD"),
  period_label: str("The period the channel totals cover, in Czech, e.g. 'Posledních 28 dní (2.–29. 11.)'"),
  channel: obj({
    name: str("Channel name"),
    handle: str("Handle with @"),
    subscribers: num("Total subscribers"),
    subscribers_gained: num("Net subscribers gained in the period"),
    subs_from_videos: num("Subscribers gained from long-form videos"),
    subs_from_shorts: num("Subscribers gained from Shorts"),
    views: num("Total views in the period"),
    views_videos: num("Views of long-form videos"),
    views_shorts: num("Views of Shorts"),
    views_48h: num("Views in the last 48 hours"),
    engaged_views: num("Engaged views"),
    watch_hours: num("Watch time in hours"),
    monthly_viewers: num("Monthly viewers"),
    new_viewers_videos: num("New viewers of long-form videos"),
    new_viewers_shorts: num("New viewers of Shorts"),
    returning_viewers: num("Regular / returning viewers"),
    revenue_usd: num("Revenue in US dollars"),
    partner_program: str("Partner programme status in a few Czech words, e.g. 'Přijat 30. 11. 2026'"),
  }),
  traffic_sources: shares("Where channel views came from (browse features, search, suggested, channel pages, other)"),
  audience: obj({
    behaviour: shares("New / casual / regular viewers"),
    countries: shares("Top countries"),
    ages: shares("Age groups, youngest first, label like '18–24'"),
    gender: shares("Male / female"),
    devices: shares("Devices by watch time"),
    formats: shares("Returning viewers by format watched (only videos, both, only Shorts)"),
    subtitles: shares("Watch time by subtitle language"),
    subscriber_watch_pct: num("Share of watch time from subscribers"),
  }),
  videos: list(
    obj({
      title: { type: "string", description: "Full title as published" },
      short_title: { type: "string", description: "Short Czech label, e.g. 'Ep.1 – Zpátky doma'" },
      video_id: str("YouTube video id"),
      published: str("YYYY-MM-DD"),
      length_s: num("Length in seconds"),
      views: num("Views"),
      engaged_views: num("Engaged views"),
      watch_hours: num("Watch time in hours"),
      subscribers: num("Subscribers gained"),
      impressions: num("Thumbnail impressions"),
      ctr_pct: num("Impressions click-through rate, percent"),
      avd_s: num("Average view duration in seconds"),
      avd_pct: num("Average percentage viewed"),
      likes_pct: num("Likes as percent of likes + dislikes"),
      comments: num("Comments"),
      new_viewers_pct: num("Share of new viewers, percent"),
      sources: list(obj({ label: { type: "string" }, views: num("Views from this source") }), "Traffic sources of this video"),
    }),
    "Long-form videos, oldest first",
  ),
  shorts: list(
    obj({
      title: { type: "string", description: "Title as published" },
      video_id: str("YouTube video id"),
      published: str("YYYY-MM-DD"),
      length_s: num("Length in seconds"),
      views: num("Views"),
      engaged_views: num("Engaged views"),
      stayed_pct: num("Percent who stayed to watch rather than swiping away"),
      likes: num("Likes"),
      subscribers: num("Subscribers gained"),
      comments: num("Comments"),
      new_viewers_pct: num("Share of new viewers, percent"),
    }),
    "Shorts, oldest first",
  ),
  also_watched: list(obj({ name: { type: "string" }, subscribers: num("That channel's subscribers") }), "Other channels this audience watches"),
  team_notes: list({ type: "string" }, "Problems and observations for the agency team, in Czech, one per item"),
});

// Brings any value into the schema's shape: known keys only, numbers as
// numbers, missing or unreadable values as null, at most 60 items a list.
export function conform(schema, value) {
  if (schema.type === "object") {
    const src = value && typeof value === "object" && !Array.isArray(value) ? value : {};
    return Object.fromEntries(Object.entries(schema.properties).map(([k, s]) => [k, conform(s, src[k])]));
  }
  if (schema.type === "array") return (Array.isArray(value) ? value : []).slice(0, 60).map((v) => conform(schema.items, v));
  if (schema.type === "number") {
    const n = typeof value === "string" ? Number(value.replace(/s/g, "").replace(",", ".")) : value;
    return typeof n === "number" && Number.isFinite(n) && n !== -1 ? n : null;
  }
  return typeof value === "string" && value.trim() ? value.trim().slice(0, 500) : null;
}

// --- formatting (Czech) ---------------------------------------------------

const cs = (options) => new Intl.NumberFormat("cs-CZ", options);
export const big = (n) => (n == null ? "–" : Math.abs(n) >= 10000 ? cs({ notation: "compact", maximumFractionDigits: 1 }).format(n) : cs({ maximumFractionDigits: 0 }).format(n));
export const whole = (n) => (n == null ? "–" : cs({ maximumFractionDigits: 0 }).format(n));
export const pct = (n, digits = 1) => (n == null ? "–" : `${cs({ maximumFractionDigits: digits }).format(n)} %`);
export const hrs = (n) => (n == null ? "–" : `${big(n)} h`);
export const usd = (n) => (n == null ? "–" : cs({ style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(n));
export const signed = (n) => (n == null ? "" : `${n >= 0 ? "+" : "−"}${big(Math.abs(n))}`);
export function clock(s) {
  if (s == null) return "–";
  const m = Math.floor(s / 60);
  return `${m}:${String(Math.round(s % 60)).padStart(2, "0")}`;
}
export const csDate = (iso, long = false) =>
  iso
    ? new Date(`${String(iso).slice(0, 10)}T00:00:00Z`).toLocaleDateString("cs-CZ", {
        day: "numeric",
        month: long ? "long" : "numeric",
        year: "numeric",
        timeZone: "UTC",
      })
    : "";

export const PALETTE = ["#8efc09", "#00fffc", "#ff5fa2", "#ffc94d", "#b48cff", "#ff9f43", "#5ad1ff"];

// The metrics the video chart can switch between.
export const VIDEO_METRICS = [
  { key: "views", label: "Zhlédnutí", format: big },
  { key: "ctr_pct", label: "CTR", format: (n) => pct(n) },
  { key: "avd_pct", label: "Udržení", format: (n) => pct(n, 0) },
  { key: "subscribers", label: "Odběratelé", format: big },
  { key: "impressions", label: "Zobrazení miniatury", format: big },
  { key: "watch_hours", label: "Doba sledování", format: hrs },
];
