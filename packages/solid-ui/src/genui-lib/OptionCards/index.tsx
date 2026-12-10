// Solid port of @openuidev/react-ui (MIT, Thesys Inc.): same schema, name and description.
import {
  defineComponent,
  parseStructuredRules,
  RenderNode,
  useFormName,
  useFormValidation,
  useGetFieldValue,
  useIsStreaming,
  useSetDefaultValue,
  useSetFieldValue,
} from "openui-solid";
import { createEffect, createMemo, For, Show } from "solid-js";
import { getStoredDefaultValue, normalizeSelection, toggleSelection } from "../selectionFieldUtils";
import { OptionCardsSchema, type OptionCardProps } from "./schema";

export * from "./schema";

/** An Image element carries a string `src`; anything else on top is treated as an icon. */
function isImageTopContent(topContent: unknown): boolean {
  const candidate = topContent as { type?: unknown; props?: { src?: unknown } } | null | undefined;
  return (
    typeof candidate === "object" &&
    candidate !== null &&
    candidate.type === "element" &&
    typeof candidate.props?.src === "string"
  );
}

export const OptionCards = defineComponent({
  name: "OptionCards",
  props: OptionCardsSchema,
  description:
    "A form field of selectable cards (title, optional subtitle, optional icon or image) laid out in a responsive grid for choosing one or many options; the selection is stored under `name`.",
  component: (p) => {
    const formName = useFormName();
    const getFieldValue = useGetFieldValue();
    const setFieldValue = useSetFieldValue();
    const isStreaming = useIsStreaming();
    const validation = useFormValidation();

    const type = () => p.props.type ?? "single";
    const rules = createMemo(() => parseStructuredRules(p.props.rules));
    const items = createMemo(() =>
      ((p.props.items ?? []) as Array<{ props: Partial<OptionCardProps> }>).filter(
        (item) => item?.props?.value,
      ),
    );
    const storedDefault = createMemo(() => getStoredDefaultValue(type(), p.props.defaultValue));
    const selection = createMemo(() =>
      normalizeSelection(type(), getFieldValue(formName(), p.props.name), p.props.defaultValue),
    );

    useSetDefaultValue({
      formName,
      componentType: "OptionCards",
      name: () => p.props.name,
      defaultValue: storedDefault,
    });

    createEffect(
      () => ({ streaming: isStreaming(), name: p.props.name, rules: rules() }),
      ({ streaming, name, rules }) => {
        if (streaming || rules.length === 0 || !validation) return;
        validation.registerField(name, rules, () => {
          const value = getFieldValue(formName(), name) ?? storedDefault();
          if (type() === "single") return typeof value === "string" && value ? value : undefined;
          return Array.isArray(value) && value.length > 0 ? value : undefined;
        });
        return () => validation.unregisterField(name);
      },
    );

    const toggle = (itemValue: string) => {
      if (isStreaming()) return;
      const next = toggleSelection(type(), selection(), itemValue);
      const stored = type() === "single" ? next[0] : next;
      setFieldValue(formName(), "OptionCards", p.props.name, stored, true);
      if (rules().length) {
        const value = type() === "single" ? next[0] : next.length > 0 ? next : undefined;
        validation?.validateField(p.props.name, value, rules());
      }
    };

    return (
      <div class="oui-option-cards" role="group" aria-label={p.props.name}>
        <For each={items()} keyed={false}>
          {(item) => (
            <button
              type="button"
              class={[
                "oui-option-card",
                { "oui-option-card--selected": selection().includes(item().props.value!) },
              ]}
              aria-pressed={selection().includes(item().props.value!) ? "true" : "false"}
              disabled={isStreaming() || !!item().props.disabled}
              onClick={() => toggle(item().props.value!)}
            >
              <Show when={item().props.topContent != null}>
                <span
                  class={[
                    "oui-option-card__top",
                    isImageTopContent(item().props.topContent)
                      ? "oui-option-card__top--image"
                      : "oui-option-card__top--icon",
                  ]}
                >
                  <RenderNode value={item().props.topContent} />
                </span>
              </Show>
              <span class="oui-option-card__title">{item().props.title}</span>
              <Show when={item().props.subtitle}>
                <span class="oui-option-card__subtitle">{item().props.subtitle}</span>
              </Show>
            </button>
          )}
        </For>
      </div>
    );
  },
});
