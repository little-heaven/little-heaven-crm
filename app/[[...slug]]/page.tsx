import ClientApp from "../ClientApp";

// Single catch-all route: react-router handles all in-app navigation.
export function generateStaticParams() { return [{ slug: [] }]; }

export default function Page() { return <ClientApp />; }
