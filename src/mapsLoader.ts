let pending: Promise<void> | null = null;
type MapsWindow = Window & { google?: { maps?: { Map?: unknown } }; __lhMapsReady?: () => void };

export function loadMaps(key: string): Promise<void> {
  const target = window as MapsWindow;
  if (target.google?.maps?.Map) return Promise.resolve();
  if (pending) return pending;
  pending = new Promise<void>((resolve, reject) => {
    document.querySelector('script[data-lh-google-maps]')?.remove();
    const script = document.createElement("script");
    script.dataset.lhGoogleMaps = "true";
    let finished = false;
    const finish = (error?: Error) => {
      if (finished) return;
      finished = true;
      window.clearTimeout(timer); delete target.__lhMapsReady;
      if (error) { pending = null; script.remove(); reject(error); } else resolve();
    };
    const timer = window.setTimeout(() => finish(new Error("The map took too long to load. Subscription details remain available below.")), 20_000);
    target.__lhMapsReady = () => target.google?.maps?.Map ? finish() : finish(new Error("The map could not be loaded."));
    script.onerror = () => finish(new Error("The map could not be loaded. Check your connection and reopen this page."));
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(key)}&v=weekly&loading=async&callback=__lhMapsReady`;
    script.async = true;
    document.head.appendChild(script);
  });
  return pending;
}
