import { defineComponent, RenderNode } from "openui-solid";
import { createMemo, createSignal, For, Show } from "solid-js";
import { z } from "zod/v4";
import { asArray } from "../helpers.js";
import { ColSchema } from "./schema.js";

export { ColSchema } from "./schema.js";

const PAGE_SIZE = 10;
const PAGER_BUTTON_CLASS =
  "oui-icon-button oui-icon-button--secondary oui-icon-button--small oui-icon-button--square";

export const Col = defineComponent({
  name: "Col",
  props: ColSchema,
  description: "Column definition — holds label + data array",
  component: () => null,
});

type ColNode = { props?: { label?: string; type?: string; data?: unknown } };
type ColDef = { label: string; type?: string; data: unknown[] };

function formatCell(cell: unknown, type: string | undefined): string {
  if (cell == null) return "";
  if (type === "number" && typeof cell === "number") return cell.toLocaleString();
  return String(cell);
}

export const Table = defineComponent({
  name: "Table",
  props: z.object({
    columns: z.array(Col.ref),
  }),
  description: "Data table — column-oriented. Each Col holds its own data array.",
  component: (p) => {
    const [page, setPage] = createSignal(0);

    const cols = createMemo<ColDef[]>(() =>
      (asArray(p.props.columns) as (ColNode | null | undefined)[])
        .filter((c): c is Required<ColNode> => c != null && !!c.props)
        .map((c) => ({
          label: c.props.label ?? "",
          type: c.props.type,
          data: asArray(c.props.data ?? []),
        })),
    );
    const rowCount = createMemo(() => Math.max(0, ...cols().map((c) => c.data.length)));
    const totalPages = createMemo(() => Math.ceil(rowCount() / PAGE_SIZE));
    // Rows keep arriving while streaming, so clamp rather than trust the stored page.
    const safePage = createMemo(() => Math.min(page(), Math.max(0, totalPages() - 1)));
    const visibleRows = createMemo(() => {
      const start = safePage() * PAGE_SIZE;
      const end = Math.min(start + PAGE_SIZE, rowCount());
      return Array.from({ length: Math.max(0, end - start) }, (_, i) => start + i);
    });

    return (
      <Show when={cols().length > 0}>
        <div class="oui-table">
          <div class="oui-table__scroll">
            <table class="oui-table__table">
              <thead>
                <tr>
                  <For each={cols()} keyed={false}>
                    {(col) => (
                      <th class={{ "oui-table__cell--number": col().type === "number" }}>
                        {col().label}
                      </th>
                    )}
                  </For>
                </tr>
              </thead>
              <tbody>
                <For each={visibleRows()} keyed={false}>
                  {(ri) => (
                    <tr>
                      <For each={cols()} keyed={false}>
                        {(col) => {
                          const cell = () => col().data[ri()];
                          return (
                            <td class={{ "oui-table__cell--number": col().type === "number" }}>
                              <Show
                                when={typeof cell() === "object" && cell() !== null}
                                fallback={formatCell(cell(), col().type)}
                              >
                                <RenderNode value={cell()} />
                              </Show>
                            </td>
                          );
                        }}
                      </For>
                    </tr>
                  )}
                </For>
              </tbody>
            </table>
          </div>
          <Show when={totalPages() > 1}>
            <div class="oui-table__pager">
              <button
                type="button"
                class={PAGER_BUTTON_CLASS}
                aria-label="Previous page"
                disabled={safePage() === 0}
                onClick={() => setPage(Math.max(0, safePage() - 1))}
              >
                ‹
              </button>
              <span class="oui-table__page">
                {safePage() + 1} / {totalPages()}
              </span>
              <button
                type="button"
                class={PAGER_BUTTON_CLASS}
                aria-label="Next page"
                disabled={safePage() >= totalPages() - 1}
                onClick={() => setPage(Math.min(totalPages() - 1, safePage() + 1))}
              >
                ›
              </button>
            </div>
          </Show>
        </div>
      </Show>
    );
  },
});
