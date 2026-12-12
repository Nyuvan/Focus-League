"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import type { ActiveFocusSession, DailyFocusSummary, PrivateSessionLogEntry, SessionCategoryId, SessionResult } from "../domain/session";
import { LOCAL_SESSION_LOGS_KEY, SESSION_CATEGORIES, formatElapsed } from "../domain/session";
import { cancelSessionAction, endSessionAction, startSessionAction } from "./actions";

type Props = { active: ActiveFocusSession | null; today: DailyFocusSummary; alias: string | null };
type LocalSession = { id: string; categoryId: SessionCategoryId; startedAt: string; expiresAt: string; serverNow: string; note: string };
type LocalRecord = PrivateSessionLogEntry & { date: string };
const LOCAL_ACTIVE_KEY = "focusleague.localActiveSession";
const noteDraftKey = (id: string) => `focusleague.sessionNote.${id}`;

/* The one-second tick lives here so the panel (note field, Today card)
   does not re-render every second while a session runs. */
function LiveTimer({ startedAt, serverOffset }: { startedAt: string; serverOffset: number }) {
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    const tick = () => setElapsed(Math.max(0, Math.floor((Date.now() + serverOffset - new Date(startedAt).getTime()) / 1000)));
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [startedAt, serverOffset]);
  const qualifyingPct = Math.min(100, Math.round((elapsed / 1800) * 100));
  return (
    <>
      <p className="focus-home-clock numeric mt-1 tabular-nums" aria-label={`Elapsed time ${formatElapsed(elapsed)}`}>
        {formatElapsed(elapsed)}
      </p>
      <div className="mt-4 max-w-xl">
        <div className="h-1.5 overflow-hidden rounded-full bg-surface-3" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={qualifyingPct} aria-label="Progress toward the 30-minute qualifying time">
          <div className="h-full w-full origin-left rounded-full bg-accent focus-progress" style={{ transform: `scaleX(${qualifyingPct / 100})` }} />
        </div>
        <p className="text-small mt-2 tabular-nums text-muted">
          {elapsed < 1800 ? `${formatElapsed(elapsed)} of 30:00 to qualify` : "Qualified — this session scores when you end it"}
        </p>
      </div>
    </>
  );
}

export function FocusSessionPanel({ active: initialActive, today: initialToday, alias }: Props) {
  const [active, setActive] = useState(initialActive);
  const [localActive, setLocalActive] = useState<LocalSession | null>(null);
  const [localRecords, setLocalRecords] = useState<LocalRecord[]>([]);
  const [today, setToday] = useState(initialToday);
  const [categoryId, setCategoryId] = useState<SessionCategoryId>("cp-dsa");
  const [result, setResult] = useState<SessionResult | null>(null);
  const [resultIsLocal, setResultIsLocal] = useState(alias === null);
  const [sessionNote, setSessionNote] = useState("");
  const [resultNote, setResultNote] = useState("");
  const [message, setMessage] = useState("");
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [serverOffset, setServerOffset] = useState(() => initialActive === null ? 0 : new Date(initialActive.serverNow).getTime() - Date.now());

  useEffect(() => {
    try {
      const rawRecords = window.localStorage.getItem(LOCAL_SESSION_LOGS_KEY);
      const records = rawRecords ? JSON.parse(rawRecords) as Array<Partial<LocalRecord>> : [];
      const safeRecords = Array.isArray(records) ? records.filter((record) => typeof record.date === "string" && Number.isFinite(record.durationSeconds) && (record.status === "completed" || record.status === "too_short")).map((record, index): LocalRecord => ({
        id: typeof record.id === "string" ? record.id : `local-${index}`,
        categoryId: SESSION_CATEGORIES.some((item) => item.id === record.categoryId) ? record.categoryId as SessionCategoryId : "cp-dsa",
        status: record.status as "completed" | "too_short",
        startedAt: typeof record.startedAt === "string" ? record.startedAt : `${record.date}T00:00:00.000Z`,
        endedAt: typeof record.endedAt === "string" ? record.endedAt : null,
        durationSeconds: record.durationSeconds as number,
        pointsAwarded: typeof record.pointsAwarded === "number" ? record.pointsAwarded : 0,
        note: typeof record.note === "string" ? record.note : null,
        date: record.date as string,
      })) : [];
      setLocalRecords(safeRecords);
      const todayKey = new Date().toISOString().slice(0, 10);
      const todayRecords = safeRecords.filter((record) => record.date === todayKey && record.status === "completed");
      if (alias === null) setToday((current) => ({ ...current, points: 0, minutes: todayRecords.reduce((sum, record) => sum + Math.floor(record.durationSeconds / 60), 0), sessions: todayRecords.length }));
      const rawActive = window.localStorage.getItem(LOCAL_ACTIVE_KEY);
      if (rawActive) {
        const restored = JSON.parse(rawActive) as LocalSession;
        if (typeof restored.startedAt === "string" && SESSION_CATEGORIES.some((item) => item.id === restored.categoryId)) setLocalActive({ ...restored, note: typeof restored.note === "string" ? restored.note : "" });
      }
    } catch {
      try { window.localStorage.removeItem(LOCAL_ACTIVE_KEY); window.localStorage.removeItem(LOCAL_SESSION_LOGS_KEY); } catch { /* Storage may be unavailable in private browsing. */ }
    }
  }, [alias, setToday]);

  // The private browser timer is a signed-out feature only; a league member
  // must never be silently downgraded to a session that cannot score.
  const visibleActive = alias === null ? localActive : active;
  useEffect(() => {
    if (visibleActive === null) { setSessionNote(""); return; }
    const currentNote = (alias === null ? localActive?.note : null) ?? ("intent" in visibleActive ? visibleActive.intent ?? "" : "");
    try { setSessionNote(window.localStorage.getItem(noteDraftKey(visibleActive.id)) ?? currentNote); }
    catch { setSessionNote(currentNote); }
  }, [visibleActive?.id]);

  function startLocal() {
    const now = new Date().toISOString();
    const session: LocalSession = { id: crypto.randomUUID(), categoryId, startedAt: now, expiresAt: new Date(Date.now() + 185 * 60_000).toISOString(), serverNow: now, note: "" };
    setLocalActive(session);
    setResultIsLocal(true);
    setSessionNote("");
    setResultNote("");
    setServerOffset(0);
    try { window.localStorage.setItem(LOCAL_ACTIVE_KEY, JSON.stringify(session)); }
    catch { setMessage("Your browser could not keep this timer after a refresh. Keep this tab open until you save it."); return; }
  }

  function start() {
    setMessage("");
    setResult(null);
    setResultNote("");
    setResultIsLocal(false);
    if (alias === null) {
      startLocal();
      return;
    }
    startTransition(async () => {
      const response = await startSessionAction({ categoryId, requestId: crypto.randomUUID() });
      if (!response.ok) {
        setMessage(response.message);
        return;
      }
      setActive(response.value);
      setServerOffset(new Date(response.value.serverNow).getTime() - Date.now());
      if (response.value.alreadyActive) setMessage("Your running session has been restored.");
    });
  }

  function updateSessionNote(note: string) {
    setSessionNote(note);
    if (localActive !== null) {
      const updated = { ...localActive, note };
      setLocalActive(updated);
      try { window.localStorage.setItem(LOCAL_ACTIVE_KEY, JSON.stringify(updated)); } catch { /* Keep the draft in memory if storage is unavailable. */ }
    } else if (active !== null) {
      try { window.localStorage.setItem(noteDraftKey(active.id), note); } catch { /* Keep the draft in memory if storage is unavailable. */ }
    }
  }

  function finish(kind: "end" | "cancel") {
    if (active === null && localActive === null) return;
    setMessage("");
    if (active === null && localActive !== null) {
      if (kind === "end") {
        setResultIsLocal(true);
        const durationSeconds = Math.max(0, Math.floor((Date.now() - new Date(localActive.startedAt).getTime()) / 1000));
        const status = durationSeconds >= 1800 ? "completed" : "too_short";
        const endedAt = new Date().toISOString();
        const record: LocalRecord = { id: localActive.id, categoryId: localActive.categoryId, status, startedAt: localActive.startedAt, endedAt, durationSeconds, pointsAwarded: 0, note: sessionNote.trim() || null, date: new Date(localActive.startedAt).toISOString().slice(0, 10) };
        const nextRecords = [...localRecords, record];
        setLocalRecords(nextRecords);
        try { window.localStorage.setItem(LOCAL_SESSION_LOGS_KEY, JSON.stringify(nextRecords)); }
        catch { setMessage("The session ended, but this browser could not save its history."); }
        if (status === "completed") setToday((old) => ({ ...old, minutes: old.minutes + Math.floor(durationSeconds / 60), sessions: old.sessions + 1 }));
        setResult({ status, durationSeconds, pointsAwarded: 0, capApplied: false });
        setResultNote(sessionNote.trim());
      } else {
        setMessage("Session discarded. It was not added to your history.");
      }
      setLocalActive(null);
      setConfirmCancel(false);
      try { window.localStorage.removeItem(LOCAL_ACTIVE_KEY); window.localStorage.removeItem(noteDraftKey(localActive.id)); } catch { /* Storage may be unavailable. */ }
      return;
    }
    const serverActive = active;
    if (serverActive === null) return;
    startTransition(async () => {
      const response = kind === "end"
        ? await endSessionAction({ sessionId: serverActive.id, note: sessionNote })
        : await cancelSessionAction({ sessionId: serverActive.id });
      if (!response.ok) { setMessage(response.message); return; }
      if (kind === "end") {
        const ended = response.value as SessionResult;
        setResult(ended);
        setResultIsLocal(false);
        setResultNote(sessionNote.trim());
        try { window.localStorage.removeItem(noteDraftKey(serverActive.id)); } catch { /* Storage may be unavailable. */ }
        setToday((old) => ({
          ...old,
          points: old.points + ended.pointsAwarded,
          minutes: old.minutes + (ended.status === "completed" ? Math.floor(ended.durationSeconds / 60) : 0),
          sessions: old.sessions + (ended.status === "completed" ? 1 : 0),
        }));
      }
      setActive(null);
      setConfirmCancel(false);
      if (kind === "cancel") {
        try { window.localStorage.removeItem(noteDraftKey(serverActive.id)); } catch { /* Storage may be unavailable. */ }
        setMessage("Session cancelled. No points were awarded.");
      }
    });
  }

  const categoryLabel = SESSION_CATEGORIES.find((item) => item.id === (visibleActive?.categoryId ?? categoryId))?.label;

  return (
    <div className="mx-auto max-w-6xl">
      {alias === null && <div className="mb-5 flex flex-wrap items-end justify-between gap-4 border-b border-rule pb-5">
        <div>
          <h1 className="type-h1">Make room for focus.</h1>
          <p className="reading mt-2 text-muted">Choose a category and start whenever you’re ready.</p>
        </div>
        <Link href="/enter" className="btn btn-secondary">Compete in the league</Link>
      </div>}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.55fr)_minmax(18rem,0.85fr)]">
        <section aria-labelledby="timer-heading" data-running={visibleActive ? "true" : "false"} className="card focus-card relative overflow-hidden p-6 sm:p-9">
          <div className="flex flex-wrap items-center justify-between gap-3">
            {alias === null
              ? <h2 id="timer-heading" className="type-h3">Focus session</h2>
              : <h1 id="timer-heading" className="type-h1">Focus session</h1>}
            <span className="text-small inline-flex items-center gap-2 rounded-pill border border-rule px-3 py-1.5 text-muted">
              <span aria-hidden="true" className={`size-2 rounded-full ${visibleActive ? "bg-success" : "bg-accent"}`} />
              {visibleActive ? "Timer running" : "Ready to focus"}
            </span>
          </div>
          <p className="mt-5 text-small text-muted">{visibleActive ? "Focused for" : "Focus time"}</p>
          {visibleActive ? (
            <LiveTimer startedAt={visibleActive.startedAt} serverOffset={serverOffset} />
          ) : (
            <p className="focus-home-clock numeric mt-1 tabular-nums" aria-label="Elapsed time zero">
              {formatElapsed(0)}
            </p>
          )}

          {visibleActive ? (
            <div className="reveal-in mt-6 border-t border-rule pt-5">
              <p className="font-semibold">{categoryLabel}</p>
              <p className="reading mt-1 text-small text-muted">{localActive ? alias === null ? "This session is saved privately in this browser. Enter the league to submit future sessions for points." : "This session is saved privately in this browser and won’t add league points." : "Thirty minutes qualifies for points. You can end at any time."}</p>
              <label className="field-label mt-5 block">
                Private session log <span className="font-normal text-muted">(optional)</span>
                <textarea
                  className="field-control mt-2 min-h-24 w-full resize-y"
                  rows={4}
                  maxLength={1000}
                  value={sessionNote}
                  onChange={(event) => updateSessionNote(event.target.value)}
                  aria-describedby="session-log-help"
                  placeholder="Jot down what you worked on or got done."
                />
                <span id="session-log-help" className="text-small mt-2 flex justify-between gap-3 font-normal text-muted">
                  <span>{localActive ? "Saved on this device when you end the session." : "Saved to your private session history when you end it."}</span>
                  <span className="tabular-nums">{sessionNote.length}/1000</span>
                </span>
              </label>
              <div className="mt-5 flex flex-wrap gap-3">
                <button type="button" className="btn btn-primary" onClick={() => finish("end")} disabled={isPending}>{isPending ? "Saving session…" : localActive ? "End session and save here" : "End session and save"}</button>
                {!confirmCancel ? (
                  <button type="button" className="btn btn-secondary" onClick={() => setConfirmCancel(true)} disabled={isPending}>Cancel session</button>
                ) : (
                  <div className="flex flex-wrap items-center gap-3" role="group" aria-label="Confirm session cancellation">
                    <span className="text-small text-muted">Discard this session?</span>
                    <button type="button" className="btn btn-secondary" onClick={() => setConfirmCancel(false)} disabled={isPending}>Keep focusing</button>
                    <button type="button" className="btn btn-ghost" onClick={() => finish("cancel")} disabled={isPending}>Discard session</button>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="mt-6 border-t border-rule pt-5">
              <p className="reading text-small text-muted">Pick a category and start. No task description or account needed.</p>
              <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                <label className="field-label sm:max-w-md">Category
                  <select className="field-control mt-2" value={categoryId} onChange={(event) => setCategoryId(event.target.value as SessionCategoryId)}>
                    {SESSION_CATEGORIES.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
                  </select>
                  <span className="text-small mt-2 block font-normal text-muted">{SESSION_CATEGORIES.find((item) => item.id === categoryId)?.detail}</span>
                </label>
                <button type="button" className="btn btn-primary" onClick={start} disabled={isPending}>{isPending ? "Starting timer…" : "Start timer"}</button>
              </div>
              <p className="text-small mt-4 text-muted">{alias === null ? "Your timer and history stay in this browser. Enter the league later if you want to compete." : "Sessions under 30 minutes are saved but earn no points."} <Link href="/rules" className="text-accent-text underline underline-offset-2">Scoring rules</Link></p>
            </div>
          )}
          {message && <p role="status" className={`mt-4 text-small ${localActive ? "text-muted" : "text-danger"}`}>{message}</p>}
          {result && <div role="status" data-qualified={result.status === "completed"} className="completion reveal-in mt-4 rounded-md border border-rule bg-surface-2 p-4">
            {resultIsLocal ? <><p className="font-semibold">{result.status === "completed" ? `Session saved here · ${Math.floor(result.durationSeconds / 60)} minutes` : "Session saved here · under 30 minutes"}</p><p className="text-small mt-1 text-muted">{alias === null ? "This private browser session does not add league points. Enter the league to submit future sessions." : "This private browser session does not add league points. League history and this device’s private history are kept separate."}</p></> : null}
            {!resultIsLocal && alias !== null && <>
            {result.status === "completed" ? <><p className="font-semibold">Session saved · {Math.floor(result.durationSeconds / 60)} minutes · {result.pointsAwarded} points</p><p className="text-small mt-1 text-muted">{result.capApplied ? "Today’s 300 point cap limited this award." : "Your score was added to today’s total."}</p></> : result.status === "too_short" ? <><p className="font-semibold">Session saved · under 30 minutes · 0 points</p><p className="text-small mt-1 text-muted">It’s recorded, but only sessions of 30 minutes or more qualify for points.</p></> : <p className="font-semibold">Session {result.status} · 0 points</p>}
            </>}
            {resultNote && <p className="text-small mt-3 whitespace-pre-wrap text-muted"><strong>Private session log:</strong> {resultNote}</p>}
          </div>}
        </section>

        <section aria-labelledby="today-heading" className="card flex flex-col p-6 sm:p-7">
          <h2 id="today-heading" className="type-h3">Today</h2>
          <p className="mt-2 text-small text-muted">{alias === null ? "Saved in this browser" : "UTC league day"}</p>
          <dl className="mt-5 border-y border-rule divide-y divide-rule">
            <div className="flex items-baseline justify-between gap-3 py-4"><dt className="text-small text-muted">{alias === null ? "League points" : "Points"}</dt><dd className="numeric text-xl font-semibold tabular-nums">{today.points}</dd></div>
            <div className="flex items-baseline justify-between gap-3 py-4"><dt className="text-small text-muted">Qualifying minutes</dt><dd className="numeric text-xl font-semibold tabular-nums">{today.minutes}</dd></div>
            <div className="flex items-baseline justify-between gap-3 py-4"><dt className="text-small text-muted">Qualifying sessions</dt><dd className="numeric text-xl font-semibold tabular-nums">{today.sessions}</dd></div>
          </dl>
          <p className="text-small mt-4 text-muted">{alias === null ? `${localRecords.length} session${localRecords.length === 1 ? "" : "s"} stored on this device. No account is needed to practise.` : localRecords.length > 0 ? `${localRecords.length} private session${localRecords.length === 1 ? "" : "s"} stored on this device; these are not submitted to your league history.` : "Your work remains private. The leaderboard shows your alias and score."}</p>
          <Link href="/leaderboard" className="mt-auto pt-5 text-small font-semibold text-accent-text">Open today’s leaderboard <span aria-hidden="true">↗</span></Link>
        </section>
      </div>
    </div>
  );
}
