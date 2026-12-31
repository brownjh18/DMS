import type { Metadata, Viewport } from "next";
import "./globals.css";
import { ServiceWorker } from "@/components/service-worker";

export const metadata: Metadata = {
  title: { default: "DMS — Church Management", template: "%s · DMS" },
  description: "Church organisational structure, service planning, approvals, and FreeShow integration.",
  manifest: "/manifest.webmanifest",
};

export const viewport: Viewport = { themeColor: "#151a2c", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body>{children}<ServiceWorker /></body></html>;
}
