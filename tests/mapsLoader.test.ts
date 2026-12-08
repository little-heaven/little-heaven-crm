import { afterEach, expect, it, vi } from "vitest";

afterEach(() => { vi.useRealTimers(); delete (window as any).google; delete (window as any).__lhMapsReady; document.querySelector('script[data-lh-google-maps]')?.remove(); });

it("shares loading across simultaneous mounts and waits for the Maps callback", async () => {
  vi.resetModules(); const { loadMaps } = await import("../src/mapsLoader");
  const first = loadMaps("test-browser-key"); const second = loadMaps("test-browser-key");
  expect(first).toBe(second);
  expect(document.querySelectorAll('script[data-lh-google-maps]')).toHaveLength(1);
  (window as any).google = { maps: { Map: function Map() {} } };
  (window as any).__lhMapsReady(); await first;
});

it("times out failed loads and permits a fresh attempt", async () => {
  vi.resetModules(); vi.useFakeTimers(); const { loadMaps } = await import("../src/mapsLoader");
  const error = loadMaps("test-browser-key").catch(value => value);
  await vi.advanceTimersByTimeAsync(20_000);
  expect(await error).toBeInstanceOf(Error);
  expect(document.querySelector('script[data-lh-google-maps]')).toBeNull();
  const next = loadMaps("test-browser-key").catch(value => value);
  document.querySelector<HTMLScriptElement>('script[data-lh-google-maps]')!.dispatchEvent(new Event("error"));
  expect(await next).toBeInstanceOf(Error);
});
