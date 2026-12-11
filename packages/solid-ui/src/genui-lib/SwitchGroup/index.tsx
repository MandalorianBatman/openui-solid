import {
  defineComponent,
  useFormName,
  useIsStreaming,
  useSetDefaultValue,
  useStateField,
} from "openui-solid";
import { createMemo, For, Show } from "solid-js";
import { checkedByName } from "../selectionFieldUtils";
import { createSwitchGroupSchema, SwitchItemSchema } from "./schema";

export { SwitchItemSchema } from "./schema";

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
          class={["oui-switch-group", `oui-switch-group--${p.props.variant || "clear"}`]}
          role="group"
          aria-label={field.name}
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
