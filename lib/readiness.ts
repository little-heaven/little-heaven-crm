// "Ready to go live" check for a plan or service. Pure code, so the server (to block enabling) and the
// browser (to show a checklist) use exactly the same rules.
// MUST = blocks enabling. TIPS = worth doing but never blocks.
type S = {
  kind?: string; title?: string; short?: string; about?: string; audiences?: string[]; included?: string[]; excluded?: string[]; how?: string[];
  priceAmount?: number; plans?: unknown[]; priceUnit?: string; duration?: string; booking?: string; faqs?: unknown[]; metaTitle?: string; metaDescription?: string;
};
export type Check = { ok: boolean; label: string; help: string };

export function readiness(s: S) {
  const n = (a?: unknown[]) => (Array.isArray(a) ? a.length : 0);
  const priced = (s.priceAmount ?? 0) > 0 || n(s.plans) > 0;
  const must: Check[] = [
    { ok: (s.title || "").trim().length >= 3, label: "Name", help: "Add a clear name." },
    { ok: (s.audiences || []).length > 0, label: "Care group", help: "Pick where it shows: Baby, Mom or Baby & Mom." },
    { ok: (s.short || "").trim().length >= 30, label: "One-line description", help: "At least a full sentence (30 characters)." },
    { ok: (s.about || "").trim().length >= 80, label: "Full explanation", help: "Explain the service in a few sentences (at least 80 characters): what it is, who it is for." },
    { ok: priced, label: "Price", help: "Add a price, or options by duration." },
    { ok: !!(s.priceUnit || "").trim(), label: "Price unit", help: "Say what the price is for, e.g. per session or per hour." },
    { ok: !!((s.duration || "").trim() || (s.booking || "").trim() || n(s.plans) > 0), label: "Duration or booking", help: "Add how long it takes or how it is booked." },
    { ok: n(s.included) >= 3, label: "What is included (3 or more)", help: "List at least 3 things the customer gets." },
    { ok: n(s.excluded) >= 1, label: "What is not included", help: "List at least 1 thing it does not cover, so expectations are clear." },
    { ok: n(s.how) >= 2, label: "How it works (2 steps or more)", help: "Describe the steps from enquiry to the visit." },
  ];
  const tips: Check[] = [
    { ok: n(s.faqs) >= 2, label: "2 or more FAQs", help: "Answers to common questions help customers and search." },
    { ok: !!(s.metaTitle || "").trim() && !!(s.metaDescription || "").trim(), label: "Search title and description", help: "Optional. They are written automatically if left empty." },
  ];
  const missing = must.filter((c) => !c.ok);
  // Coming-soon items are not bookable, so they only need the basics.
  const soon = s.kind === "soon";
  const basics = must.filter((c) => ["Name", "Care group", "One-line description"].includes(c.label) && !c.ok);
  const blocking = soon ? basics : missing;
  return { must, tips, missing: blocking, ready: blocking.length === 0 };
}
