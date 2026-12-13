import {
  defineComponent,
  useFormName,
  useIsStreaming,
  useSetDefaultValue,
  useStateField,
} from "openui-solid";
import { createMemo, For, Show } from "solid-js";
import { useFieldAria } from "../fieldContext.js";
import { checkedByName } from "../selectionFieldUtils.js";
import { createSwitchGroupSchema, SwitchItemSchema } from "./schema.js";

export { SwitchItemSchema } from "./schema.js";

type SwitchItemNode = {
  props: { name?: string; label?: string; description?: string; defaultChecked?: boolean };
};

export const SwitchItem = defineComponent({
  name: "SwitchItem",
  props: SwitchItemSchema,
  description: "Individual switch toggle",
  component: () => null,
});

export const SwitchGroup = defineComponent({
  name: "SwitchGroup",
  props: createSwitchGroupSchema(SwitchItem),
  description: "Group of switch toggles",
  component: (p) => {
    const isStreaming = useIsStreaming();
    const field = useStateField(
      () => p.props.name,
      () => p.props.value,
    );
    const items = createMemo(() =>
      ((p.props.items ?? []) as SwitchItemNode[]).filter((item) => item?.props?.name),
    );

    const aggregate = createMemo(() =>
      checkedByName(items(), field.value as Record<string, boolean> | undefined),
    );

    // A SwitchGroup takes no rules; the helper is used for its group label only.
    const aria = useFieldAria(
      () => field.name,
      () => [],
    );

    useSetDefaultValue({
      formName: useFormName(),
      componentType: "SwitchGroup",
      name: () => p.props.name,
      defaultValue: () =>
        items().some((item) => item.props.defaultChecked) ? aggregate() : undefined,
    });

    return (
      <Show when={items().length > 0}>
        <div
          id={aria.id}
          class={["oui-switch-group", `oui-switch-group--${p.props.variant || "clear"}`]}
          role="group"
          aria-labelledby={aria.labelledBy}
          aria-label={aria.groupLabel()}
          aria-describedby={aria.describedBy()}
        >
          <For each={items()} keyed={false}>
            {(item) => (
              <label class="oui-switch">
                <span class="oui-choice__text">
                  <span class="oui-choice__label">{item().props.label ?? item().props.name}</span>
                  <Show when={item().props.description}>
                    <span class="oui-choice__description">{item().props.description}</span>
                  </Show>
                </span>
                <input
                  type="checkbox"
                  role="switch"
                  class="oui-switch__input"
                  name={item().props.name}
                  checked={aggregate()[item().props.name as string] ?? false}
                  disabled={isStreaming()}
                  onChange={(e) =>
                    field.setValue({
                      ...aggregate(),
                      [item().props.name as string]: e.currentTarget.checked,
                    })
                  }
                />
              </label>
            )}
          </For>
        </div>
      </Show>
    );
  },
});
