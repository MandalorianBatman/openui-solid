import {
  defineComponent,
  useGetFieldValue,
  useIsStreaming,
  useSetFieldValue,
  useTriggerAction,
} from "openui-solid";
import {
  createEffect,
  createMemo,
  createSignal,
  For,
  Match,
  Show,
  Switch,
  untrack,
} from "solid-js";
import { toInputDate } from "../../components/_shared/utils/date.js";
import {
  EditableTableSchema,
  type EditableTableData,
  type EditableTableDataRow,
} from "./schema.js";

export * from "./schema.js";

type Cell = string | number;

export const EditableTable = defineComponent({
  name: "EditableTable",
  props: EditableTableSchema,
  description:
    "Spreadsheet-like table whose cells the user can edit inline (text, number, url, date, select columns); edits are saved back as a form field",
  component: (p) => {
    const isStreaming = useIsStreaming();
    const getFieldValue = useGetFieldValue();
    const setFieldValue = useSetFieldValue();
    const triggerAction = useTriggerAction();

    const columns = () => p.props.columns ?? [];
    const tableName = () => p.props.name ?? "";

    // The saved field value, else the streamed data. Streamed rows can be half-built ({ id } with no
    // values yet), so they are normalised here. Each streamed chunk (and each save) yields a fresh
    // array, so the memo compares by content: only a real change of the source resets rows.
    const source = createMemo(
      () => normalizeRows(getFieldValue(tableName(), tableName()) ?? p.props.data),
      { equals: sameRows },
    );
    // Rows follow the source and reset whenever it changes; edits overwrite them locally until saved.
    const [rows, setRows] = createSignal<EditableTableData>(() => source());

    // Baseline for counting changed cells, captured once streaming ends.
    const [baseline, setBaseline] = createSignal<EditableTableData | undefined>(undefined);
    createEffect(
      () => isStreaming(),
      (streaming) => {
        // A one-off snapshot when the answer completes, not a dependency.
        if (!streaming && untrack(baseline) === undefined) setBaseline(untrack(rows));
      },
    );

    const changedCount = createMemo(() => {
      const base = baseline();
      if (!base) return 0;
      const byId = new Map(rows().map((r) => [r.id, r]));
      // A row that was added or removed since the baseline counts as one change.
      let count = rows().filter((r) => !base.some((b) => b.id === r.id)).length;
      for (const b of base) {
        const row = byId.get(b.id);
        if (!row) {
          count++;
          continue;
        }
        // Number cells hold the typed text until saved, so "5" and 5 are the same cell.
        for (let i = 0; i < columns().length; i++) {
          if (String(row.values[i] ?? "") !== String(b.values[i] ?? "")) count++;
        }
      }
      return count;
    });

    const edit = (rowIndex: number, colIndex: number, value: Cell) =>
      setRows((rs) =>
        rs.map((r, i) => {
          if (i !== rowIndex) return r;
          const values = [...r.values];
          values[colIndex] = value;
          return { ...r, values } satisfies EditableTableDataRow;
        }),
      );

    const reset = () => {
      const base = baseline();
      if (base) setRows(base);
    };

    const save = () => {
      // Number cells are converted only here, so typing "1.0" on the way to "1.05" is never rewritten.
      const cols = columns();
      const saved = rows().map((r) => ({
        ...r,
        values: r.values.map((v, i) =>
          cols[i]?.type === "number" && v !== "" && !isNaN(Number(v)) ? Number(v) : v,
        ),
      }));
      setFieldValue(tableName(), "EditableTable", tableName(), saved);
      triggerAction("Save Changes", tableName());
      setBaseline(saved);
    };

    return (
      <div class="oui-editable-table">
        <div class="oui-editable-table__scroll">
          <table class="oui-editable-table__table">
            <thead>
              <tr>
                <For each={columns()} keyed={false}>
                  {(col) => (
                    <th
                      scope="col"
                      style={col().width ? { "min-width": `${col().width}px` } : undefined}
                    >
                      {col().header}
                    </th>
                  )}
                </For>
              </tr>
            </thead>
            <tbody>
              <For each={rows()} keyed={false}>
                {(row, ri) => (
                  <tr>
                    <For each={columns()} keyed={false}>
                      {(col, ci) => {
                        const value = () => row().values[ci] ?? "";
                        const label = () => `${col().header} (row ${ri + 1})`;
                        return (
                          <td>
                            <Switch
                              fallback={
                                <input
                                  class="oui-editable-table__input"
                                  type={col().type === "url" ? "url" : "text"}
                                  aria-label={label()}
                                  value={String(value())}
                                  disabled={isStreaming()}
                                  onInput={(e) => edit(ri, ci, e.currentTarget.value)}
                                />
                              }
                            >
                              <Match when={col().type === "number"}>
                                <input
                                  class="oui-editable-table__input oui-editable-table__input--number"
                                  // A text field with a decimal keypad: <input type="number"> reports a
                                  // half-typed "1." as "1", and writing that back would eat the dot.
                                  // The text is kept as typed and converted to a number on save.
                                  type="text"
                                  inputmode="decimal"
                                  aria-label={label()}
                                  value={String(value())}
                                  disabled={isStreaming()}
                                  onInput={(e) => edit(ri, ci, e.currentTarget.value)}
                                />
                              </Match>
                              <Match when={col().type === "date-single"}>
                                <input
                                  class="oui-editable-table__input"
                                  type="date"
                                  aria-label={label()}
                                  value={toInputDate(value())}
                                  disabled={isStreaming()}
                                  onInput={(e) => edit(ri, ci, e.currentTarget.value)}
                                />
                              </Match>
                              <Match when={col().type === "select"}>
                                <select
                                  class="oui-editable-table__input"
                                  aria-label={label()}
                                  value={String(value())}
                                  disabled={isStreaming()}
                                  onChange={(e) => edit(ri, ci, e.currentTarget.value)}
                                >
                                  <For each={col().options ?? []} keyed={false}>
                                    {(o) => <option value={o().value}>{o().label}</option>}
                                  </For>
                                </select>
                              </Match>
                            </Switch>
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
        <Show when={changedCount() > 0}>
          <div class="oui-editable-table__changes">
            <span class="oui-editable-table__count">{changedCount()} changes made</span>
            <span class="oui-editable-table__buttons">
              <button
                type="button"
                class="oui-button oui-button--secondary oui-button--small"
                onClick={reset}
              >
                Reset
              </button>
              <button
                type="button"
                class="oui-button oui-button--primary oui-button--small"
                onClick={save}
              >
                Save Changes
              </button>
            </span>
          </div>
        </Show>
      </div>
    );
  },
});

/** Content equality for normalised rows; cheaper than serialising them on every chunk. */
function sameRows(a: EditableTableData, b: EditableTableData): boolean {
  return (
    a.length === b.length &&
    a.every((row, i) => {
      const other = b[i]!;
      return (
        row.id === other.id &&
        row.values.length === other.values.length &&
        row.values.every((v, j) => v === other.values[j])
      );
    })
  );
}

/** Rows as the component can draw them: streamed rows may still lack an id or their values. */
function normalizeRows(data: unknown): EditableTableData {
  if (!Array.isArray(data)) return [];
  return data
    .filter((r): r is Partial<EditableTableDataRow> => r != null && typeof r === "object")
    .map((r) => ({
      id: typeof r.id === "string" ? r.id : String(r.id ?? ""),
      values: Array.isArray(r.values) ? r.values.map((v) => v ?? "") : [],
    }));
}
