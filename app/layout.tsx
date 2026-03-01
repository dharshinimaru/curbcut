import type { Metadata } from "next";
import "./globals.css";
import ClientProviders from "./components/ClientProviders";

export const metadata: Metadata = {
  title: "ClearWay ♿ — Accessibility Map",
  description: "Live equity map and accessible route planner for Seattle",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased">
        <ClientProviders>{children}</ClientProviders>
      </body>
    </html>
  );
}
