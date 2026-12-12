import {
  defineComponent,
  parseStructuredRules,
  useFormValidation,
  useIsStreaming,
  useStateField,
} from "openui-solid";
import { createMemo, Show } from "solid-js";
import { toInputDate } from "../../components/_shared/utils/date.js";
import { useFieldAria } from "../fieldContext.js";
import { useFieldRules } from "../useFieldRules.js";
import { DatePickerSchema } from "./schema.js";

export { DatePickerSchema } from "./schema.js";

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

    const aria = useFieldAria(() => field.name, rules);

    useFieldRules(
      () => field.name,
      rules,
      () => field.value,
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
            aria-required={aria.required()}
            aria-invalid={aria.invalid()}
            aria-describedby={aria.describedBy()}
            value={toInputDate(field.value)}
            disabled={isStreaming()}
            onFocus={() => validation?.clearFieldError(field.name)}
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
            id={field.name}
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
            aria-required={aria.required()}
            aria-invalid={aria.invalid()}
            aria-describedby={aria.describedBy()}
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
