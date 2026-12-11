// Building blocks for the Renderer slots (react-lang components/index.tsx).
import type { Element } from "solid-js";

// ─── Loading style injection (once per document) ───

let loadingStyleInjected = false;
function ensureLoadingStyle() {
  if (loadingStyleInjected || typeof document === "undefined") return;
  loadingStyleInjected = true;
  const style = document.createElement("style");
  style.textContent = "@keyframes openui-solid-spin { to { transform: rotate(360deg); } }";
  document.head.appendChild(style);
}

/** The default query loader: a small spinner in the top-right corner. */
export function Spinner(): Element {
  ensureLoadingStyle();
  return (
    <div
      role="status"
      aria-label="Loading data"
      style={{
        position: "absolute",
        top: "8px",
        right: "8px",
        width: "16px",
        height: "16px",
        border: "2px solid #e5e7eb",
        "border-top-color": "#3b82f6",
        "border-radius": "50%",
        animation: "openui-solid-spin 0.6s linear infinite",
        "z-index": 10,
      }}
    />
  );
}

/**
 * Fades content while queries load. `transition` is listed first so the serialized style
 * attribute keeps the order the renderer has always produced.
 */
export const dimStyle = (dimmed: boolean) => ({
  transition: "opacity 0.2s ease",
  opacity: dimmed ? 0.7 : 1,
});
