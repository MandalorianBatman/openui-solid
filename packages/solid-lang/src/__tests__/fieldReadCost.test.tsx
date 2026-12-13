// What a field read costs: a tracked read walks the value to follow its nested changes, an
// untracked one (an event handler's) walks nothing. `deep` is the walk; it is spied, not changed.
import { createRenderEffect, createRoot, deep, flush } from "solid-js";
import { describe, expect, it, onTestFinished, vi } from "vitest";
import { settle } from "./fixtures/render.js";
import { mountHost, probed } from "./fixtures/runtimeHarness.js";

vi.mock("solid-js", async (importOriginal) => {
  const solid = await importOriginal<typeof import("solid-js")>();
  return { ...solid, deep: vi.fn(solid.deep) };
});

describe("getFieldValue", () => {
  it("walks the value only in a tracking scope, which still follows nested changes", async () => {
    mountHost("root = Stack([Probe()])");
    await settle();
    const ctx = probed.ctx!;
    const rows = Array.from({ length: 100 }, (_, id) => ({ id, label: `row ${id}` }));
    ctx.setFieldValue("f", "Table", "rows", rows);
    flush();

    vi.mocked(deep).mockClear();
    expect(ctx.getFieldValue("f", "rows")).toBe(rows);
    expect(deep).not.toHaveBeenCalled();

    const seen: unknown[] = [];
    createRoot((dispose) => {
      onTestFinished(dispose);
      createRenderEffect(
        () => seen.push(ctx.getFieldValue("f", "rows")),
        () => {},
      );
    });
    flush();
    expect(deep).toHaveBeenCalled();

    const edited = rows.map((row) => (row.id === 50 ? { ...row, label: "edited" } : row));
    ctx.setFieldValue("f", "Table", "rows", edited);
    flush();
    expect(seen).toEqual([rows, edited]);
  });
});
