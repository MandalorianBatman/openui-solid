// Light or dark: the user's saved choice, otherwise the system preference (and its changes).
import { createEffect, createMemo, createSignal, type Accessor } from "solid-js";
import { createMediaQuery } from "./media";

export type Theme = "light" | "dark";

const STORAGE_KEY = "openui-chat-theme";

function savedTheme(): Theme | null {
  try {
    const value = localStorage.getItem(STORAGE_KEY);
    return value === "light" || value === "dark" ? value : null;
  } catch {
    return null; // storage can be blocked
  }
}

export function createTheme(): { theme: Accessor<Theme>; toggle: () => void } {
  const systemDark = createMediaQuery("(prefers-color-scheme: dark)");
  const [chosen, setChosen] = createSignal<Theme | null>(savedTheme());
  const theme = createMemo<Theme>(() => chosen() ?? (systemDark() ? "dark" : "light"));

  createEffect(theme, (value) => {
    document.documentElement.dataset.theme = value;
  });

  function toggle() {
    const next = theme() === "dark" ? "light" : "dark";
    setChosen(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // The choice still applies for this visit.
    }
  }

  return { theme, toggle };
}
