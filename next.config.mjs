import { resolveApiBase } from "./config/release.ts";

const production = process.env.NODE_ENV === "production";
const apiBase = resolveApiBase(process.env.NEXT_PUBLIC_API_BASE_URL, production);

/** @type {import('next').NextConfig} */
export default {
  output: "export", // static SPA export; the portal is fully client-rendered
  env: { NEXT_PUBLIC_API_BASE_URL: apiBase },
};
