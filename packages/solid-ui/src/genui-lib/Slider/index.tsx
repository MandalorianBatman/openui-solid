import { defineComponent, useFormName, useSetDefaultValue } from "openui-solid";
import { createMemo, createUniqueId, For, Show } from "solid-js";
import { useFormField } from "../useFormField.js";
import { SliderSchema } from "./schema.js";

export { SliderSchema } from "./schema.js";

export const Slider = defineComponent({
  name: "Slider",
  props: SliderSchema,
  description: "Numeric slider input; supports continuous and discrete (stepped) variants",
  component: (p) => {
    const { field, aria, isStreaming, validate } = useFormField(p, () => p.props.defaultValue);

    const min = () => p.props.min ?? 0;
    const max = () => p.props.max ?? 100;
    const step = () => p.props.step ?? (p.props.variant === "discrete" ? 1 : (max() - min()) / 100);
    // One entry per thumb: a two-number value (or defaultValue) makes it a range slider. A thumb
    // whose entry is not a number rests at its end of the track.
    const values = createMemo<number[]>(() => {
      const v = (field.value as unknown[] | undefined) ?? p.props.defaultValue;
      const entries = Array.isArray(v) && v.length > 0 ? v.slice(0, 2) : [min()];
      return entries.map((n, i) => (Number.isFinite(n) ? (n as number) : i === 0 ? min() : max()));
    });
    const label = () => p.props.label || field.name;
    // A range's thumbs are told apart by an ending: "<label> minimum". Inside a FormControl the
    // visible label is referenced (`aria-labelledby`, then the thumb's own `aria-label`).
    const thumbName = (index: number) =>
      values().length > 1 ? (index === 0 ? "minimum" : "maximum") : undefined;
    const percent = (v: number) =>
      max() > min() ? Math.min(100, Math.max(0, ((v - min()) / (max() - min())) * 100)) : 0;

    useSetDefaultValue({
      formName: useFormName(),
      componentType: "Slider",
      name: () => p.props.name,
      defaultValue: () => p.props.defaultValue,
    });

    const setThumb = (index: number, raw: number) => {
      const next = [...values()];
      // Keep a range's thumbs ordered.
      next[index] = index === 0 ? Math.min(raw, next[1] ?? raw) : Math.max(raw, next[0] ?? raw);
      field.setValue(next);
    };

    return (
      <div class="oui-slider">
        <div class="oui-slider__head">
          {/* Inside a FormControl its label names the first thumb. */}
          <Show when={!aria.labelledBy}>
            <label class="oui-slider__label" for={aria.id}>
              {label()}
            </label>
          </Show>
          <output class="oui-slider__value">{values().join(" - ")}</output>
        </div>
        <div class="oui-slider__inputs">
          <For each={values()} keyed={false}>
            {(value, i) => {
              const id = i === 0 ? aria.id : createUniqueId();
              const name = () => thumbName(i);
              return (
                <input
                  id={id}
                  aria-label={name() && (aria.labelledBy ? name() : `${label()} ${name()}`)}
                  aria-labelledby={
                    name() && aria.labelledBy ? `${aria.labelledBy} ${id}` : undefined
                  }
                  aria-required={aria.required()}
                  aria-invalid={aria.invalid()}
                  aria-describedby={aria.describedBy()}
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
                  onChange={() => validate(values()[0])}
                />
              );
            }}
          </For>
        </div>
      </div>
    );
  },
});
