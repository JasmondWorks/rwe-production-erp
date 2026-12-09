"use client";

import { useTheme } from "next-themes";
import { Moon, Sun } from "lucide-react";

import { Button } from "../button";

/**
 * Theme toggle, decided in CSS rather than in render.
 *
 * `resolvedTheme` is undefined on the server — there is no way to know the
 * visitor's choice before their JS runs — so rendering the icon from it made
 * the server emit a Sun and the client immediately swap to a Moon, which
 * React reports as a hydration mismatch.
 *
 * Both icons are rendered and `.light` on <html> picks one, which is the rule
 * ThemeProvider already states: never branch on theme in component logic, let
 * the token/class layer do it. The label stays constant for the same reason —
 * an aria-label cannot be swapped by CSS, and a label that changes between
 * server and client is the same bug in a less visible place.
 */
export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();

  return (
    <Button
      variant="ghost"
      size="icon-sm"
      aria-label="Toggle light and dark theme"
      // Read at click time only, where the client always knows the answer.
      onClick={() => setTheme(resolvedTheme === "light" ? "dark" : "light")}
    >
      <Sun className="[.light_&]:hidden" aria-hidden />
      <Moon className="hidden [.light_&]:block" aria-hidden />
    </Button>
  );
}
