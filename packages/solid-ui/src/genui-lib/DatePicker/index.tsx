import { defineComponent } from "openui-solid";
import { Show } from "solid-js";
import { toInputDate } from "../../components/_shared/utils/date.js";
import { useFormField } from "../useFormField.js";
import { DatePickerSchema } from "./schema.js";

export { DatePickerSchema } from "./schema.js";

export const DatePicker = defineComponent({
  name: "DatePicker",
  props: DatePickerSchema,
  description: "",
  component: (p) => {
    const { field, aria, isStreaming, validate, clearError } = useFormField(p);
    const range = () => {
      const v = field.value as { from?: unknown; to?: unknown } | undefined;
      return { from: toInputDate(v?.from), to: toInputDate(v?.to) };
    };

    const commit = (next: unknown) => {
      field.setValue(next);
      validate(next);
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
            id={aria.id}
            name={field.name}
            type="date"
            class="oui-input oui-date"
            aria-required={aria.required()}
            aria-invalid={aria.invalid()}
            aria-describedby={aria.describedBy()}
            value={toInputDate(field.value)}
            disabled={isStreaming()}
            onFocus={clearError}
            onChange={(e) => commit(e.currentTarget.value || undefined)}
          />
        }
      >
        <div
          class="oui-date-range"
          role="group"
          aria-labelledby={aria.labelledBy}
          aria-label={aria.groupLabel()}
        >
          <input
            id={aria.id}
            name={`${field.name}-from`}
            type="date"
            class="oui-input oui-date"
            aria-required={aria.required()}
            aria-invalid={aria.invalid()}
            aria-describedby={aria.describedBy()}
            aria-label="Start date"
            value={range().from}
            max={range().to || undefined}
            disabled={isStreaming()}
            onFocus={clearError}
            onChange={(e) => setEdge("from", e.currentTarget.value)}
          />
          <span class="oui-date-range__sep" aria-hidden="true">
            to
          </span>
          <input
            name={`${field.name}-to`}
            type="date"
            class="oui-input oui-date"
            aria-required={aria.required()}
            aria-invalid={aria.invalid()}
            aria-describedby={aria.describedBy()}
            aria-label="End date"
            value={range().to}
            min={range().from || undefined}
            disabled={isStreaming()}
            onFocus={clearError}
            onChange={(e) => setEdge("to", e.currentTarget.value)}
          />
        </div>
      </Show>
    );
  },
});
