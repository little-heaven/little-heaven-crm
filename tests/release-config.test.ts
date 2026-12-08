import { expect, it } from "vitest";
import { resolveApiBase } from "../config/release";

it("builds a same-origin admin before the public hostname is available", () => {
  expect(resolveApiBase(undefined, true)).toBe("/api/v1");
  expect(resolveApiBase("/api/v1", true)).toBe("/api/v1");
  expect(resolveApiBase(undefined, false)).toBe("http://localhost:8000/api/v1");
  expect(resolveApiBase("https://d123cloudfront.cloudfront.net/api/v1/", true)).toBe("https://d123cloudfront.cloudfront.net/api/v1");
});
it.each([
  "http://localhost:8000/api/v1", "https://api.example.com/api/v1", "https://127.0.0.1/api/v1",
  "https://192.168.1.2/api/v1", "https://10.0.0.1/api/v1", "https://api.local/api/v1",
  "https://api.invalid/api/v1", "https://api.littleheaven.in/", "https://api.littleheaven.in/api/v1?token=private",
  "https://username:password@api.littleheaven.in/api/v1", "//api.littleheaven.in/api/v1",
])("rejects an unsafe or incorrect hosted API URL: %s", value => {
  expect(() => resolveApiBase(value, true)).toThrow();
});
