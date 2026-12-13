// Building blocks for the Renderer slots (react-lang components/index.tsx).
import { onSettled, type Element } from "solid-js";

/**
 * The default query loader: a small spinner in the top-right corner. It turns with the Web
 * Animations API, so the library adds no stylesheet to the document, and it stands still when
 * the user prefers reduced motion. Without that API (jsdom, the server) it is drawn still.
 */
export function Spinner(): Element {
  let ring!: HTMLDivElement;
  onSettled(() => {
    if (typeof ring.animate !== "function") return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const spin = ring.animate([{ transform: "rotate(0deg)" }, { transform: "rotate(360deg)" }], {
      duration: 600,
      iterations: Infinity,
    });
    return () => spin.cancel();
  });
  return (
    <div
      ref={ring}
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
        "z-index": 10,
      }}
    />
  );
}

/** The default content's notice that a query failed: one row above the answer. */
export const errorStyle = {
  display: "flex",
  "align-items": "center",
  gap: "8px",
  "margin-bottom": "8px",
  // The theme's colour when it defines one; otherwise the inherited text colour.
  color: "var(--openui-danger)",
};

/**
 * Fades content while queries load. `transition` is listed first so the serialized style
 * attribute keeps the order the renderer has always produced.
 */
export const dimStyle = (dimmed: boolean) => ({
  transition: "opacity 0.2s ease",
  opacity: dimmed ? 0.7 : 1,
});
