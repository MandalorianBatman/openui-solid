// Solid port of @openuidev/react-ui (MIT, Thesys Inc.): same schema, name and description.
import {
  defineComponent,
  parseStructuredRules,
  useFormValidation,
  useIsStreaming,
  useStateField,
} from "openui-solid";
import { createEffect, createMemo, Show } from "solid-js";
import { DatePickerSchema } from "./schema";

export { DatePickerSchema } from "./schema";

/** Normalises a stored Date or date string to the "YYYY-MM-DD" a native date input expects. */
function toInputDate(value: unknown): string {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? "" : value.toISOString().slice(0, 10);
  }
  // A date still streaming in ("2024-0") is not a value the input accepts yet.
  const date = typeof value === "string" ? value.slice(0, 10) : "";
  return /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : "";
}

export const DatePicker = defineComponent({
  name: "DatePicker",
  props: DatePickerSchema,
  description: "",
  component: (p) => {
    const isStreaming = useIsStreaming();
    const validation = useFormValidation();
    const field = useStateField(
      () => p.props.name,
      () => p.props.value,
    );
    const rules = createMemo(() => parseStructuredRules(p.props.rules));
    const range = () => {
      const v = field.value as { from?: unknown; to?: unknown } | undefined;
      return { from: toInputDate(v?.from), to: toInputDate(v?.to) };
    };

    createEffect(
      () => ({ streaming: isStreaming(), name: field.name, rules: rules() }),
      ({ streaming, name, rules }) => {
        if (streaming || rules.length === 0 || !validation) return;
        validation.registerField(name, rules, () => field.value);
        return () => validation.unregisterField(name);
      },
    );

    const commit = (next: unknown) => {
      field.setValue(next);
      if (rules().length) validation?.validateField(field.name, next, rules());
    };
    const setEdge = (edge: "from" | "to", date: string) => {
      const next = { ...range(), [edge]: date || undefined };
      commit(next.from || next.to ? next : undefined);
    };

    return (
      <Show
        when={p.props.mode === "range"}
        fallback={
          <input
            id={field.name}
            name={field.name}
            type="date"
            class="oui-input oui-date"
            value={toInputDate(field.value)}
            disabled={isStreaming()}
            onFocus={() => validation?.clearFieldError(field.name)}
            onChange={(e) => commit(e.currentTarget.value || undefined)}
          />
        }
      >
        <div class="oui-date-range" role="group" aria-label={field.name}>
          <input
            id={field.name}
            name={`${field.name}-from`}
            type="date"
            class="oui-input oui-date"
            aria-label="Start date"
            value={range().from}
            max={range().to || undefined}
            disabled={isStreaming()}
            onFocus={() => validation?.clearFieldError(field.name)}
            onChange={(e) => setEdge("from", e.currentTarget.value)}
          />
          <span class="oui-date-range__sep" aria-hidden="true">
            to
          </span>
          <input
            name={`${field.name}-to`}
            type="date"
            class="oui-input oui-date"
            aria-label="End date"
            value={range().to}
            min={range().from || undefined}
            disabled={isStreaming()}
            onFocus={() => validation?.clearFieldError(field.name)}
            onChange={(e) => setEdge("to", e.currentTarget.value)}
          />
        </div>
      </Show>
    );
  },
});
