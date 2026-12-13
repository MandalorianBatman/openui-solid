import { defineComponent, useFormName, useTriggerAction, type ActionPlan } from "openui-solid";
import { createMemo, For, Show } from "solid-js";
import { z } from "zod/v4";
import { useImageSrc } from "../../components/_shared/imageSrc.js";
import { ListItem } from "../ListItem/index.js";

type Item = {
  props?: {
    title?: unknown;
    subtitle?: unknown;
    image?: { src: string; alt: string };
    actionLabel?: unknown;
    action?: unknown;
  };
};

export const ListBlock = defineComponent({
  name: "ListBlock",
  props: z.object({
    items: z.array(ListItem.ref),
    variant: z.enum(["number", "image"]).optional(),
    size: z.enum(["default", "small"]).optional(),
  }),
  description:
    "A list of items with number or image indicators. Each item can optionally have an action. size small renders a compact list.",
  component: (p) => {
    const triggerAction = useTriggerAction();
    const formName = useFormName();
    const items = createMemo(() => ((p.props.items ?? []) as Item[]).filter((i) => i != null));
    const variant = () => p.props.variant ?? "number";
    const hasSubtitle = createMemo(() => items().some((i) => !!i.props?.subtitle));

    return (
      <div class={["oui-list-block", `oui-list-block--${p.props.size ?? "default"}`]} role="list">
        <For each={items()} keyed={false}>
          {(item, index) => {
            const title = () => String(item().props?.title ?? "");
            const imageSrc = useImageSrc(() => item().props?.image?.src);
            const action = () => item().props?.action as ActionPlan | undefined;
            const body = (
              <>
                <span
                  class={[
                    "oui-list-item__indicator",
                    { "oui-list-item__indicator--top": hasSubtitle() },
                  ]}
                >
                  <Show
                    when={variant() === "image"}
                    fallback={<span class="oui-list-item__number">{index + 1}</span>}
                  >
                    <Show when={imageSrc()}>
                      {(src) => (
                        <img
                          class="oui-list-item__image"
                          src={src()}
                          alt={item().props?.image?.alt ?? ""}
                          referrerpolicy="no-referrer"
                          width={40}
                          height={40}
                        />
                      )}
                    </Show>
                  </Show>
                </span>
                <span class="oui-list-item__content">
                  <span class="oui-list-item__title">{title()}</span>
                  <Show when={item().props?.subtitle}>
                    <span class="oui-list-item__subtitle">{String(item().props?.subtitle)}</span>
                  </Show>
                </span>
                <Show when={action()}>
                  <span class="oui-list-item__action">
                    <Show when={item().props?.actionLabel}>
                      {String(item().props?.actionLabel)}
                    </Show>
                    <span aria-hidden="true">›</span>
                  </span>
                </Show>
              </>
            );
            return (
              <div class="oui-list-block__item" role="listitem">
                <Show when={action()} fallback={<div class="oui-list-item">{body}</div>}>
                  <button
                    type="button"
                    class="oui-list-item oui-list-item--action"
                    onClick={() => triggerAction(title(), formName(), action())}
                  >
                    {body}
                  </button>
                </Show>
              </div>
            );
          }}
        </For>
      </div>
    );
  },
});
