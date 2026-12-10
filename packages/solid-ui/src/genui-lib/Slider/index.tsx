// Solid port of @openuidev/react-ui (MIT, Thesys Inc.): same schema, name and description.
import {
  defineComponent,
  parseStructuredRules,
  useFormName,
  useFormValidation,
  useIsStreaming,
  useSetDefaultValue,
  useStateField,
} from "openui-solid";
import { createEffect, createMemo, For } from "solid-js";
import { SliderSchema } from "./schema";

export { SliderSchema } from "./schema";

export const Slider = defineComponent({
  name: "Slider",
  props: SliderSchema,
  description: "Numeric slider input; supports continuous and discrete (stepped) variants",
  component: (p) => {
    const isStreaming = useIsStreaming();
    const validation = useFormValidation();
    const field = useStateField(
      () => p.props.name,
      () => p.props.value,
    );
    const rules = createMemo(() => parseStructuredRules(p.props.rules));

    const min = () => p.props.min ?? 0;
    const max = () => p.props.max ?? 100;
    const step = () => p.props.step ?? (p.props.variant === "discrete" ? 1 : (max() - min()) / 100);
    // One entry per thumb: a two-number value (or defaultValue) makes it a range slider.
    const values = createMemo<number[]>(() => {
      const v = (field.value as number[] | undefined) ?? p.props.defaultValue;
      return Array.isArray(v) && v.length > 0 ? v.slice(0, 2) : [min()];
    });
    const percent = (v: number) =>
      max() > min() ? Math.min(100, Math.max(0, ((v - min()) / (max() - min())) * 100)) : 0;

    useSetDefaultValue({
      formName: useFormName(),
      componentType: "Slider",
      name: () => p.props.name,
      defaultValue: () => p.props.defaultValue,
    });

    createEffect(
      () => ({ streaming: isStreaming(), name: field.name, rules: rules() }),
      ({ streaming, name, rules }) => {
        if (streaming || rules.length === 0 || !validation) return;
        validation.registerField(name, rules, () => field.value ?? p.props.defaultValue);
        return () => validation.unregisterField(name);
      },
    );

    const setThumb = (index: number, raw: number) => {
      const next = [...values()];
      // Keep a range's thumbs ordered.
      next[index] = index === 0 ? Math.min(raw, next[1] ?? raw) : Math.max(raw, next[0] ?? raw);
      field.setValue(next);
    };

    return (
      <div class="oui-slider">
        <div class="oui-slider__head">
          <label class="oui-slider__label" for={`${field.name}-0`}>
            {p.props.label || field.name}
          </label>
          <output class="oui-slider__value">{values().join(" - ")}</output>
        </div>
        <div class="oui-slider__inputs">
          <For each={values()} keyed={false}>
            {(value, i) => (
              <input
                id={`${field.name}-${i}`}
                aria-label={
                  values().length > 1
                    ? `${p.props.label || field.name} ${i === 0 ? "minimum" : "maximum"}`
                    : undefined
                }
                name={i === 0 ? field.name : `${field.name}-${i}`}
                type="range"
                class="oui-slider__input"
                style={{ "--oui-slider-fill": `${percent(value())}%` }}
                min={min()}
                max={max()}
                step={step()}
                value={value()}
                disabled={isStreaming()}
                onInput={(e) => setThumb(i, e.currentTarget.valueAsNumber)}
                onChange={() => {
                  if (rules().length) validation?.validateField(field.name, values()[0], rules());
                }}
              />
            )}
          </For>
        </div>
      </div>
    );
  },
});
