import { Component, type ReactNode } from "react";

export class RouteErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    if (this.state.failed) return <section role="alert" className="rounded-2xl border border-red-200 bg-white p-8">
      <h1 className="font-display text-2xl font-semibold">This page could not be displayed</h1>
      <p className="mt-3 text-ink-soft">Reload the page to try again, or choose another section from the menu.</p>
      <button onClick={() => window.location.reload()} className="mt-5 rounded-xl bg-blue px-4 py-3 font-semibold text-white">Reload page</button>
    </section>;
    return this.props.children;
  }
}
