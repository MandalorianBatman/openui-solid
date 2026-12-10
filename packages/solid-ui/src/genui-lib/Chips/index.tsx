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
import { ChipsSchema, type ChipItemProps } from "./schema";

export * from "./schema";

export const Chips = defineComponent({
  name: "Chips",
  props: ChipsSchema,
  description:
    "A form field of compact selectable chips for choosing one or many short options; the selection is stored under `name`.",
  component: (p) => {
    const formName = useFormName();
    const getFieldValue = useGetFieldValue();
    const setFieldValue = useSetFieldValue();
    const isStreaming = useIsStreaming();
    const validation = useFormValidation();

    const type = () => p.props.type ?? "multiple";
    const rules = createMemo(() => parseStructuredRules(p.props.rules));
    const items = createMemo(() =>
      ((p.props.items ?? []) as Array<{ props: Partial<ChipItemProps> }>).filter(
        (item) => item?.props?.value,
      ),
    );
    const storedValue = () => getFieldValue(formName(), p.props.name);
    const storedDefault = createMemo(() => getStoredDefaultValue(type(), p.props.defaultValue));
    const selection = createMemo(() =>
      normalizeSelection(type(), storedValue(), p.props.defaultValue),
    );

    useSetDefaultValue({
      formName,
      componentType: "Chips",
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
      setFieldValue(formName(), "Chips", p.props.name, stored, true);
      if (rules().length) {
        const value = type() === "single" ? next[0] : next.length > 0 ? next : undefined;
        validation?.validateField(p.props.name, value, rules());
      }
    };

    return (
      <div class="oui-chips" role="group" aria-label={p.props.name}>
        <For each={items()} keyed={false}>
          {(item) => (
            <button
              type="button"
              class={["oui-chip", { "oui-chip--selected": selection().includes(item().props.value!) }]}
              aria-pressed={selection().includes(item().props.value!) ? "true" : "false"}
              disabled={isStreaming() || !!item().props.disabled}
              onClick={() => toggle(item().props.value!)}
            >
              <Show when={item().props.icon}>
                <span class="oui-chip__icon">
                  <RenderNode value={item().props.icon} />
                </span>
              </Show>
              {item().props.label}
            </button>
          )}
        </For>
      </div>
    );
  },
});
