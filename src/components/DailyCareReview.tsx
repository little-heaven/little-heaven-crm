import { useRef, useState } from "react";
import {
  api,
  type DailyCarePreview,
  type DailyCareReviewPayload,
} from "../api/client";

export function DailyCareReview({
  bookingId,
  onUpdated,
}: {
  bookingId: string;
  onUpdated: () => Promise<void>;
}) {
  const [preview, setPreview] = useState<DailyCarePreview | null>(null);
  const [dates, setDates] = useState<string[]>([]);
  const [note, setNote] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [open, setOpen] = useState(false);
  const attempt = useRef<DailyCareReviewPayload | null>(null);
  const inFlight = useRef(false);
  const load = async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError("");
    try {
      setPreview(await api.dailyCarePreview(bookingId));
      attempt.current = null;
      setConfirmed(false);
      setDates([]);
      setNote("");
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "Unable to load daily care"
      );
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  };
  const submit = async () => {
    if (inFlight.current || !preview || !confirmed || note.trim().length < 20)
      return;
    inFlight.current = true;
    setBusy(true);
    setError("");
    attempt.current ||= {
      expected_version: preview.version,
      client_operation_id: `care-review-${crypto.randomUUID()}`,
      legacy_visit_ids: preview.legacy_records.map((record) => record.visit_id),
      completed_dates: [...dates].sort(),
      evidence_note: note.trim(),
    };
    try {
      await api.reviewDailyCare(bookingId, attempt.current);
      setPreview(await api.dailyCarePreview(bookingId));
      await onUpdated();
      attempt.current = null;
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Review could not be confirmed. Retry the same review or reload its status."
      );
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  };
  const label = (date: string) =>
    new Date(`${date}T12:00:00Z`).toLocaleDateString("en-IN", {
      timeZone: "UTC",
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  return (
    <div className="mt-3 text-xs">
      <button
        type="button"
        aria-expanded={open}
        className="font-semibold text-blue underline"
        onClick={() => {
          setOpen((value) => !value);
          if (!open && !preview) void load();
        }}
      >
        Daily care records
      </button>
      {open && (
        <div className="mt-3 max-w-md space-y-3 rounded-xl border border-ink/10 bg-cream/70 p-4">
          {error && (
            <p role="alert" className="text-red-700">
              {error}
            </p>
          )}
          {busy && <p>Loading daily care…</p>}
          {preview && (
            <>
              <p className="font-semibold text-ink">
                {preview.plan_days} care days
              </p>
              {!preview.requires_review ? (
                <p className="text-emerald-700">
                  {preview.review
                    ? "Earlier care dates have been reviewed. Original records are retained."
                    : "The daily schedule does not need legacy reconciliation."}
                </p>
              ) : (
                <>
                  <p>
                    Review the original records and select only the dates you
                    can confirm. Unselected days remain open. This does not copy
                    the original report onto daily records.
                  </p>
                  {preview.legacy_records.map((record) => (
                    <div
                      key={record.visit_id}
                      className="rounded-lg bg-white p-3"
                    >
                      <p className="font-semibold">
                        Earlier care record · {record.status.replace(/_/g, " ")}
                      </p>
                      <p className="mt-1 whitespace-pre-wrap">
                        {record.summary || "No report was recorded."}
                      </p>
                      <p className="mt-1 text-ink-soft">
                        {record.checklist_items} recorded checklist items
                      </p>
                    </div>
                  ))}
                  <div className="grid max-h-60 grid-cols-2 gap-2 overflow-auto">
                    {preview.care_dates.map((date) => (
                      <label
                        key={date}
                        className="flex items-center gap-2 rounded-lg bg-white p-2"
                      >
                        <input
                          type="checkbox"
                          disabled={
                            busy ||
                            !!attempt.current ||
                            !preview.eligible_completed_dates.includes(date)
                          }
                          checked={dates.includes(date)}
                          onChange={(event) =>
                            setDates((current) =>
                              event.target.checked
                                ? [...current, date]
                                : current.filter((value) => value !== date)
                            )
                          }
                        />
                        {label(date)}
                      </label>
                    ))}
                  </div>
                  <label className="block font-semibold">
                    Evidence supporting the confirmed dates
                    <textarea
                      value={note}
                      disabled={busy || !!attempt.current}
                      onChange={(event) => setNote(event.target.value)}
                      minLength={20}
                      maxLength={4000}
                      rows={4}
                      className="mt-1 w-full rounded-lg border border-ink/20 bg-white p-2 font-normal"
                    />
                  </label>
                  <label className="flex gap-2">
                    <input
                      type="checkbox"
                      checked={confirmed}
                      disabled={busy || !!attempt.current}
                      onChange={(event) => setConfirmed(event.target.checked)}
                    />
                    I reviewed the evidence and confirm only the selected care
                    dates. Saving will stop any earlier active journey.
                  </label>
                  <button
                    type="button"
                    disabled={
                      busy ||
                      !confirmed ||
                      note.trim().length < 20 ||
                      ["completed", "cancelled", "no_show"].includes(
                        preview.status
                      )
                    }
                    onClick={() => void submit()}
                    className="rounded-lg bg-blue px-3 py-2 font-semibold text-white disabled:opacity-40"
                  >
                    {attempt.current
                      ? "Retry the same review"
                      : `Confirm ${dates.length} completed care dates`}
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => void load()}
                disabled={busy}
                className="ml-3 text-blue underline"
              >
                Reload status
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
