"use client";

import { ThemeProvider as NextThemeProvider } from "next-themes";
import type { ReactNode } from "react";

/**
 * Toggles the `light` class on <html>. The palette is dark-first, so dark is
 * the default and `.light` is the override — see jasmond-design-tokens.
 *
 * Never branch on theme in component logic; that is what the token blocks are
 * for.
 */
export function ThemeProvider({ children }: { children: ReactNode }) {
  return (
    <NextThemeProvider
      attribute="class"
      defaultTheme="dark"
      enableSystem={false}
      // Only `light` is a real override class; dark is :root.
      value={{ dark: "dark", light: "light" }}
      disableTransitionOnChange
    >
      {children}
    </NextThemeProvider>
  );
}
