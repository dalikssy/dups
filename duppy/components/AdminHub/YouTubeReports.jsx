"use client";
import { useCallback, useEffect, useState } from "react";
import { api } from "./api";
import YouTubeReport from "@/components/Portal/YouTubeReport";
import { csDate } from "@/lib/ytReport";

const toBase64 = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1]);
    reader.onerror = () => reject(new Error("The file could not be read."));
    reader.readAsDataURL(file);
  });

// Detailed YouTube numbers for one client: upload a YouTube Studio export,
// let Claude read it, check the result, save it for the client's portal.
export default function YouTubeReports({ clientId }) {
  const [reports, setReports] = useState(null);
  const [file, setFile] = useState(null);
  const [text, setText] = useState("");
  const [reading, setReading] = useState(false);
  const [draft, setDraft] = useState(null);
  const [json, setJson] = useState("");
  const [open, setOpen] = useState(null);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");
  const base = `/clients/${clientId}/youtube`;

  const load = useCallback(async () => {
    try {
      setReports((await api(base)).reports);
    } catch (e) {
      setError(e.message);
    }
  }, [base]);

  useEffect(() => {
    load();
  }, [load]);

  async function read(e) {
    e.preventDefault();
    setError("");
    setSaved("");
    setReading(true);
    try {
      const body = file ? { pdf: await toBase64(file), text } : { text };
      const { data, notes } = await api(`${base}/extract`, { method: "POST", body });
      setDraft({ as_of: data.as_of || new Date().toISOString().slice(0, 10), data, notes });
      setJson(JSON.stringify(data, null, 2));
    } catch (err) {
      setError(err.message);
    } finally {
      setReading(false);
    }
  }

  function editJson(value) {
    setJson(value);
    try {
      setDraft({ ...draft, data: JSON.parse(value) });
      setError("");
    } catch {
      setError("The numbers are not valid JSON yet. Fix them or undo the change before saving.");
    }
  }

  async function save() {
    setError("");
    try {
      const { id } = await api(base, { method: "POST", body: draft });
      setDraft(null);
      setFile(null);
      setText("");
      setOpen(id);
      setSaved("Saved. The client sees it in their portal.");
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function remove(r) {
    if (!window.confirm(`Delete the YouTube report from ${csDate(r.as_of)}? This cannot be undone.`)) return;
    try {
      await api(`${base}?id=${r.id}`, { method: "DELETE" });
      if (open === r.id) setOpen(null);
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  const shown = reports?.find((r) => r.id === open);
  const pdfBase = `/adminhub/clients/${clientId}/youtube`;

  return (
    <section className="panel stack">
      <h2>YouTube detail</h2>
      <p className="muted">
        Upload the YouTube Studio export as a PDF, or paste the numbers. Claude reads them (about 30 seconds, a few cents),
        you check the result and save it. The client sees it in Czech in their portal; the team notes stay in the hub.
      </p>
      {error && <p className="note bad" role="alert">{error}</p>}
      {saved && <p className="note ok" role="status">{saved}</p>}

      {reports?.length > 0 && (
        <div className="cmp-list">
          {reports.map((r) => (
            <div key={r.id} className="glass cmp-card">
              <b>{csDate(r.as_of, true)}</b>
              <div className="row" style={{ gap: 8 }}>
                <button className="btn sm" type="button" onClick={() => setOpen(open === r.id ? null : r.id)}>{open === r.id ? "Close" : "Open"}</button>
                <a className="btn sm quiet" href={`${pdfBase}/${r.id}/pdf`}>PDF</a>
                <button className="btn sm quiet danger" type="button" onClick={() => remove(r)}>Delete</button>
              </div>
              <span className="small muted">
                {[r.data?.channel?.subscribers != null && `${r.data.channel.subscribers.toLocaleString("cs-CZ")} subscribers`, `${r.data?.videos?.length || 0} videos`, `${r.data?.shorts?.length || 0} Shorts`].filter(Boolean).join(" · ")}
              </span>
            </div>
          ))}
        </div>
      )}

      {shown && (
        <div className="stack" style={{ gap: 14 }}>
          {shown.notes && (
            <div className="glass hub-chart">
              <span className="tag">Team notes_ (only the team sees these)</span>
              <ul className="yt-notes">{shown.notes.split("\n").filter(Boolean).map((n, i) => <li key={i}>{n}</li>)}</ul>
            </div>
          )}
          <YouTubeReport key={shown.id} reports={[shown, ...reports.filter((r) => r.id !== shown.id && r.as_of < shown.as_of)]} pdfBase={pdfBase} />
        </div>
      )}

      {!draft && (
        <form className="stack yt-form" onSubmit={read}>
          <label className="lbl">
            YouTube Studio export (PDF)
            <input className="field" type="file" accept="application/pdf" onChange={(e) => setFile(e.target.files?.[0] || null)} />
          </label>
          <label className="lbl">
            Or paste the data
            <textarea className="field" rows={4} value={text} onChange={(e) => setText(e.target.value)} placeholder="Copy the numbers from YouTube Studio or from your notes." />
          </label>
          <div className="row">
            <button className="btn primary" type="submit" disabled={reading || (!file && !text.trim())}>
              {reading ? "Claude is reading the data…" : "Read the data"}
            </button>
          </div>
        </form>
      )}

      {draft && (
        <div className="stack" style={{ gap: 14 }}>
          <div className="glass hub-chart">
            <h3>Check before saving</h3>
            <p className="small muted">This is exactly what the client will see. Compare it with the source; fix anything below.</p>
            <label className="lbl" style={{ maxWidth: 220 }}>
              Data from
              <input className="field" type="date" value={draft.as_of} onChange={(e) => setDraft({ ...draft, as_of: e.target.value })} />
            </label>
            <label className="lbl">
              Team notes, one per line (the client never sees these)
              <textarea className="field" rows={6} value={draft.notes} onChange={(e) => setDraft({ ...draft, notes: e.target.value })} />
            </label>
            <details>
              <summary className="small">Edit the numbers directly</summary>
              <textarea className="field" rows={16} spellCheck={false} style={{ fontFamily: "var(--mono)", fontSize: 12, marginTop: 10 }} value={json} onChange={(e) => editJson(e.target.value)} />
            </details>
            <div className="row">
              <button className="btn primary" type="button" onClick={save}>Save for the client</button>
              <button className="btn quiet" type="button" onClick={() => setDraft(null)}>Discard</button>
            </div>
          </div>
          <YouTubeReport reports={[{ id: 0, as_of: draft.as_of, data: draft.data }]} />
        </div>
      )}
    </section>
  );
}
