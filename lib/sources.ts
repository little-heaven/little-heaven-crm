// Works out where a visit came from: the referring site and the utm tags, mapped to a source and a channel.
// Pure functions, no server imports.

export type Origin = { source: string; channel: string; refHost: string };

const AI: [RegExp, string][] = [
  [/(^|\.)chatgpt\.com$|(^|\.)chat\.openai\.com$|(^|\.)openai\.com$/, "ChatGPT"],
  [/(^|\.)claude\.ai$|(^|\.)anthropic\.com$/, "Claude"],
  [/(^|\.)perplexity\.ai$/, "Perplexity"],
  [/(^|\.)gemini\.google\.com$|(^|\.)bard\.google\.com$|(^|\.)aistudio\.google\.com$/, "Gemini"],
  [/(^|\.)copilot\.microsoft\.com$|(^|\.)copilot\.cloud\.microsoft$/, "Copilot"],
  [/(^|\.)grok\.com$|(^|\.)x\.ai$/, "Grok"],
  [/(^|\.)deepseek\.com$|(^|\.)chat\.deepseek\.com$/, "DeepSeek"],
  [/(^|\.)you\.com$/, "You.com"],
  [/(^|\.)phind\.com$/, "Phind"],
  [/(^|\.)poe\.com$/, "Poe"],
  [/(^|\.)meta\.ai$/, "Meta AI"],
  [/(^|\.)kagi\.com$/, "Kagi"],
];
const SEARCH: [RegExp, string][] = [
  [/(^|\.)google\.[a-z.]+$/, "Google"],
  [/(^|\.)bing\.com$/, "Bing"],
  [/(^|\.)duckduckgo\.com$/, "DuckDuckGo"],
  [/(^|\.)search\.yahoo\.com$|(^|\.)yahoo\.com$/, "Yahoo"],
  [/(^|\.)ecosia\.org$/, "Ecosia"],
  [/(^|\.)search\.brave\.com$/, "Brave Search"],
  [/(^|\.)yandex\.[a-z.]+$/, "Yandex"],
  [/(^|\.)baidu\.com$/, "Baidu"],
  [/(^|\.)startpage\.com$/, "Startpage"],
];
const SOCIAL: [RegExp, string][] = [
  [/(^|\.)instagram\.com$/, "Instagram"],
  [/(^|\.)facebook\.com$|(^|\.)fb\.com$|(^|\.)fb\.me$|(^|\.)l\.facebook\.com$/, "Facebook"],
  [/(^|\.)whatsapp\.com$|(^|\.)wa\.me$/, "WhatsApp"],
  [/(^|\.)youtube\.com$|(^|\.)youtu\.be$/, "YouTube"],
  [/(^|\.)linkedin\.com$|(^|\.)lnkd\.in$/, "LinkedIn"],
  [/(^|\.)twitter\.com$|(^|\.)x\.com$|(^|\.)t\.co$/, "X (Twitter)"],
  [/(^|\.)pinterest\.[a-z.]+$/, "Pinterest"],
  [/(^|\.)reddit\.com$/, "Reddit"],
  [/(^|\.)t\.me$|(^|\.)telegram\.org$/, "Telegram"],
  [/(^|\.)threads\.net$/, "Threads"],
  [/(^|\.)quora\.com$/, "Quora"],
];
const EMAIL = /(^|\.)mail\.google\.com$|(^|\.)outlook\.(live|office)\.com$|(^|\.)mail\.yahoo\.com$/;

const OWN = /(^|\.)littleheaven\.in$/;
export const hostOf = (url: string): string => { try { return new URL(url).hostname.replace(/^www\./, "").toLowerCase(); } catch { return ""; } };
const title = (s: string) => s.replace(/[-_+]/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

const find = (list: [RegExp, string][], host: string) => list.find(([re]) => re.test(host))?.[1];

// utm_source values that people use, mapped to a known name.
const UTM_NAMES: Record<string, string> = {
  chatgpt: "ChatGPT", "chatgpt.com": "ChatGPT", openai: "ChatGPT", claude: "Claude", "claude.ai": "Claude", perplexity: "Perplexity",
  gemini: "Gemini", copilot: "Copilot", grok: "Grok", deepseek: "DeepSeek",
  google: "Google", bing: "Bing", instagram: "Instagram", ig: "Instagram", facebook: "Facebook", fb: "Facebook",
  whatsapp: "WhatsApp", youtube: "YouTube", linkedin: "LinkedIn", twitter: "X (Twitter)", x: "X (Twitter)",
};

export function classify(referrer: string, utm: { source?: string; medium?: string; campaign?: string }, landingPath = ""): Origin {
  const host = hostOf(referrer);
  const us = (utm.source || "").toLowerCase().trim();
  const um = (utm.medium || "").toLowerCase().trim();
  const external = host && !OWN.test(host) ? host : "";

  // Google Business Profile and Maps links the team tags with utm, or arrive from Maps.
  if (/^(gbp|gmb|google[-_ ]?business|googlemaps|google[-_ ]?maps|maps)$/.test(us) || um === "gbp" || (external && /(^|\.)maps\.google\./.test(external)) || /google\.[a-z.]+\/maps/.test(referrer)) {
    return { source: "Google Business Profile", channel: "Maps & business profile", refHost: external };
  }
  // 1. A tagged AI source wins, then the referring site.
  const aiUtm = UTM_NAMES[us];
  if (aiUtm && ["ChatGPT", "Claude", "Perplexity", "Gemini", "Copilot", "Grok", "DeepSeek"].includes(aiUtm)) return { source: aiUtm, channel: "AI assistant", refHost: external };
  const ai = external && find(AI, external);
  if (ai) return { source: ai, channel: "AI assistant", refHost: external };

  // 2. Paid and email by tag.
  if (/^(cpc|ppc|paid|paidsearch|paid-social|display|ads?)$/.test(um)) return { source: UTM_NAMES[us] || (us ? title(us) : external || "Paid"), channel: "Paid", refHost: external };
  if (um === "email" || /^(email|newsletter|mailchimp)$/.test(us) || (external && EMAIL.test(external))) return { source: us ? title(us) : "Email", channel: "Email", refHost: external };

  // 3. Search and social by referring site, then by tag.
  const search = external && find(SEARCH, external);
  if (search) return { source: search, channel: "Organic search", refHost: external };
  const social = external && find(SOCIAL, external);
  if (social) return { source: social, channel: "Social", refHost: external };
  if (us) {
    const name = UTM_NAMES[us] || title(us);
    if (["Google", "Bing"].includes(name)) return { source: name, channel: "Organic search", refHost: external };
    if (["Instagram", "Facebook", "WhatsApp", "YouTube", "LinkedIn", "X (Twitter)"].includes(name)) return { source: name, channel: "Social", refHost: external };
    return { source: name, channel: "Campaign", refHost: external };
  }
  if (external) return { source: external, channel: "Referral", refHost: external };
  return { source: "Direct", channel: "Direct", refHost: "" };
}

export function parseUA(ua: string): { device: string; browser: string; os: string; bot: boolean } {
  const bot = /bot|crawl|spider|slurp|preview|headless|lighthouse|pingdom|uptime|monitor|facebookexternalhit|bytespider|gptbot|claudebot|perplexity|python-requests|curl\/|wget/i.test(ua);
  const device = /ipad|tablet/i.test(ua) ? "Tablet" : /mobi|android|iphone/i.test(ua) ? "Mobile" : "Desktop";
  const browser = /edg\//i.test(ua) ? "Edge" : /opr\/|opera/i.test(ua) ? "Opera" : /samsungbrowser/i.test(ua) ? "Samsung Internet" : /(chrome|crios)\//i.test(ua) ? "Chrome" : /(firefox|fxios)\//i.test(ua) ? "Firefox" : /safari\//i.test(ua) ? "Safari" : "Other";
  const os = /android/i.test(ua) ? "Android" : /iphone|ipad|ios/i.test(ua) ? "iOS" : /windows/i.test(ua) ? "Windows" : /mac os/i.test(ua) ? "macOS" : /linux/i.test(ua) ? "Linux" : "Other";
  return { device, browser, os, bot };
}
