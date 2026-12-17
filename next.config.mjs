import { resolveApiBase } from "./config/release.ts";

const production = process.env.NODE_ENV === "production";
const apiBase = resolveApiBase(process.env.NEXT_PUBLIC_API_BASE_URL, production);

/** @type {import('next').NextConfig} */
export default {
  // API routes live in app/api/v1, so the default same-origin base is /api/v1.
  env: { NEXT_PUBLIC_API_BASE_URL: apiBase },
};
