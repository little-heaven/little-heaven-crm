"use client";
import dynamic from "next/dynamic";

// The portal uses react-router and browser-only APIs (sessionStorage, window),
// so it is loaded on the client only.
const Portal = dynamic(() => import("./Portal"), { ssr: false });

export default function ClientApp() { return <Portal />; }
