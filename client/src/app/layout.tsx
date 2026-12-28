import type { Metadata, Viewport } from "next";
import { Nunito, Nunito_Sans, Tangerine } from "next/font/google";
import type { ReactNode } from "react";
import { AppShell } from "@/components/shell/app-shell";
import { Providers } from "@/components/shell/providers";
import "./globals.css";

const tangerine = Tangerine({
  variable: "--font-tangerine",
  subsets: ["latin"],
  weight: "700",
  display: "swap",
});

const nunito = Nunito({ variable: "--font-nunito", subsets: ["latin"], display: "swap" });

const nunitoSans = Nunito_Sans({
  variable: "--font-nunito-sans",
  subsets: ["latin"],
  display: "swap",
});

const DESCRIPTION =
  "Upload PDFs, organize them into folders, and get cited answers from an agentic RAG assistant.";

export const metadata: Metadata = {
  title: { default: "DocuAgent", template: "%s · DocuAgent" },
  description: DESCRIPTION,
  applicationName: "DocuAgent",
  keywords: ["DocuAgent", "agentic RAG", "document management", "PDF chat", "AI workspace"],
  authors: [{ name: "Ashwin Pulipati", url: "https://github.com/Ashwin-Pulipati" }],
  creator: "Ashwin Pulipati",
  openGraph: {
    type: "website",
    locale: "en_US",
    title: "DocuAgent - Agentic RAG",
    description: DESCRIPTION,
    siteName: "DocuAgent",
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f3f1fa" },
    { media: "(prefers-color-scheme: dark)", color: "#1b1a2c" },
  ],
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${tangerine.variable} ${nunito.variable} ${nunitoSans.variable}`}
    >
      <body>
        <Providers>
          <AppShell>{children}</AppShell>
        </Providers>
      </body>
    </html>
  );
}
