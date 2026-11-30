import Anthropic from "@anthropic-ai/sdk";
import { sql } from "./db";
import { HttpError } from "./errors";
import { YT_SCHEMA, conform } from "../ytReport";

// Detailed YouTube reports: the team uploads a YouTube Studio export (PDF or
// pasted text), Claude turns it into structured numbers, the team checks and
// saves them, and the client sees them in the portal.

const MODEL = "claude-opus-5-5";
const FALLBACK = { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" };
let client;
const anthropic = () => (client ||= new Anthropic());

const EXTRACT_SYSTEM = `You read an export of a creator's YouTube Studio analytics and fill in a fixed set of fields.

Rules:
- Take every number from the document. Never estimate, calculate or invent a value that is not there; use null for anything the document does not give.
- Write numbers as plain numbers. "106,0 tis." is 106000, "3 261" is 3261, "+1,4 tis." is 1400.
- When the document gives a range ("75–80 %", "4,6–4,7 tis. hodin"), use the middle of it (77.5, 4650).
- Percentages are 0 to 100. Durations like "5:50" or "11:44" become seconds (350, 704).
- Dates are YYYY-MM-DD.
- Keep titles exactly as published, emoji included. short_title is a short Czech label a client would recognise, like "Ep.1 – Zpátky doma".
- Answer with one JSON object that follows this JSON schema, and nothing else:
${JSON.stringify(YT_SCHEMA)}
- team_notes are the problems and observations an agency team should act on (settings that are off, missing profile details, what works and what does not), written in Czech, one short sentence each. Include the ones the document itself points out.`;

export async function extractReport({ pdf, text }) {
  const content = [];
  if (pdf) {
    if (typeof pdf !== "string" || pdf.length > 20e6) throw new HttpError(400, "The PDF is too large.");
    content.push({ type: "document", source: { type: "base64", media_type: "application/pdf", data: pdf } });
  }
  const pasted = typeof text === "string" ? text.trim().slice(0, 200000) : "";
  if (!pdf && !pasted) throw new HttpError(400, "Upload a PDF or paste the data.");
  content.push({ type: "text", text: pasted ? `Here is the YouTube data.\n\n${pasted}` : "Here is the YouTube data." });

  const message = await anthropic().beta.messages.create({
    model: MODEL,
    max_tokens: 16000,
    output_config: { effort: "medium" },
    system: EXTRACT_SYSTEM,
    messages: [{ role: "user", content }],
    ...FALLBACK,
  });
  if (message.stop_reason === "refusal") throw new HttpError(422, "The model declined to read this document.");
  if (message.stop_reason === "max_tokens") throw new HttpError(502, "The reading was cut off. Try again.");
  const answer = message.content.filter((b) => b.type === "text").map((b) => b.text).join("");
  const json = answer.slice(answer.indexOf("{"), answer.lastIndexOf("}") + 1);
  let parsed;
  try {
    parsed = JSON.parse(json);
  } catch {
    throw new HttpError(502, "The data could not be read. Try again.");
  }
  const data = conform(YT_SCHEMA, parsed);
  const notes = (data.team_notes || []).filter(Boolean).join("\n");
  delete data.team_notes;
  return { data, notes };
}

const isDate = (value) => typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value));

// The report the team checked. as_of identifies it: saving the same date again replaces it.
export async function saveReport(clientId, input, user) {
  const data = input?.data;
  if (!data || typeof data !== "object" || Array.isArray(data)) throw new HttpError(400, "There is no report to save.");
  const asOf = isDate(input?.as_of) ? input.as_of : isDate(data.as_of) ? data.as_of : null;
  if (!asOf) throw new HttpError(400, "Pick the date the data is from.");
  const json = JSON.stringify({ ...data, as_of: asOf });
  if (json.length > 500000) throw new HttpError(400, "The report is too large.");
  const notes = typeof input?.notes === "string" ? input.notes.slice(0, 10000) : null;
  const exists = (await sql`select id from hub_clients where id = ${clientId}`)[0];
  if (!exists) throw new HttpError(404, "Client not found.");
  const rows = await sql`
    insert into hub_yt_reports (client_id, as_of, data, notes, created_by)
    values (${clientId}, ${asOf}, ${json}::jsonb, ${notes}, ${user?.email ?? null})
    on conflict (client_id, as_of) do update set data = excluded.data, notes = excluded.notes, updated_at = now()
    returning id`;
  return { id: rows[0].id };
}

// All reports of a client, newest first. Clients never get the team's notes.
export async function listReports(clientId, { forClient = false } = {}) {
  const rows = await sql`
    select id, to_char(as_of, 'YYYY-MM-DD') as as_of, data, notes, updated_at
    from hub_yt_reports where client_id = ${clientId} order by as_of desc`;
  return forClient ? rows.map(({ notes, ...r }) => r) : rows;
}

export async function getReport(clientId, id, { forClient = false } = {}) {
  const rows = await sql`
    select r.id, to_char(r.as_of, 'YYYY-MM-DD') as as_of, r.data, r.notes, r.updated_at, c.name as client
    from hub_yt_reports r join hub_clients c on c.id = r.client_id
    where r.id = ${id} and r.client_id = ${clientId}`;
  if (!rows[0]) throw new HttpError(404, "Report not found.");
  if (forClient) delete rows[0].notes;
  return rows[0];
}

export async function deleteReport(clientId, id) {
  await sql`delete from hub_yt_reports where id = ${id} and client_id = ${clientId}`;
}
