import type { Metadata } from "next";
import { IBM_Plex_Sans, JetBrains_Mono } from "next/font/google";
import { NuqsAdapter } from "nuqs/adapters/next/app";
import type { ReactNode } from "react";

import { getSessionAction } from "@/shared/auth/session";
import { APP_NAME } from "@/shared/config";

import { Providers } from "./providers";
import "./globals.css";

const ibmPlexSans = IBM_Plex_Sans({
  variable: "--font-ibm-plex-sans",
  subsets: ["latin"],
  weight: ["400", "600"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
  weight: ["400", "600"],
});

export const metadata: Metadata = {
  title: APP_NAME,
  description: "Component-to-distributor traceability for electronics assembly.",
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  // One session read per navigation, shared by every layer below.
  const initialUser = await getSessionAction();

  return (
    <html
      lang="en"
      className={`${ibmPlexSans.variable} ${jetbrainsMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="flex min-h-full flex-col">
        <NuqsAdapter>
          <Providers initialUser={initialUser}>{children}</Providers>
        </NuqsAdapter>
      </body>
    </html>
  );
}
