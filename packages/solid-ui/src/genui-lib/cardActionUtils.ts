import type { ActionPlan } from "openui-solid";
import { ACTION_STEPS, BuiltinActionType } from "openui-solid";

export type LegacyCardAction = { type: string; params: Record<string, unknown> };

/** Legacy action objects: `{ type?, params? }`, `{ type: "open_url", url }`, `{ type: "continue_conversation", context }`. */
type LegacyActionInput = {
  type?: string;
  params?: Record<string, unknown>;
  url?: string;
  context?: string;
};

/** Serialize item context for the ToAssistant `context` string (the only ActionPlan channel the executor forwards). */
function formatItemContext(context: Record<string, unknown>): string {
  return `Selected item: ${JSON.stringify(context)}`;
}

function isActionPlan(action: unknown): action is ActionPlan {
  return (
    typeof action === "object" &&
    action !== null &&
    Array.isArray((action as { steps?: unknown }).steps)
  );
}

function dropUndefined(context: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(Object.entries(context).filter(([, value]) => value !== undefined));
}

/**
 * Merge per-item click context (itemIndex, itemId, itemTitle, ...) into a card
 * block's `action` prop. Item context wins on key clash.
 *
 * - Legacy `{ type?, params? }` (and the bare `{ url }` / `{ context }` shapes):
 *   returns `{ type, params }` with url/context/params and item context merged.
 * - `ActionPlan` (`{ steps }`): returns a copy whose ToAssistant steps get the
 *   item context appended to their `context` string (the runtime forwards only
 *   `step.context` to the host for that step type); other steps untouched.
 * - `undefined`: returns a ContinueConversation action carrying the item context.
 */
export function withItemContext(
  action: unknown,
  itemContext: Record<string, unknown>,
): ActionPlan | LegacyCardAction {
  const context = dropUndefined(itemContext);

  if (action === undefined || action === null) {
    return { type: BuiltinActionType.ContinueConversation, params: context };
  }

  if (isActionPlan(action)) {
    if (Object.keys(context).length === 0) return action;
    const suffix = formatItemContext(context);
    return {
      ...action,
      steps: action.steps.map((step) => {
        if (step.type !== ACTION_STEPS.ToAssistant) return step;
        if (step.context == null) return { ...step, context: suffix };
        const existing =
          typeof step.context === "string" ? step.context : JSON.stringify(step.context);
        return { ...step, context: `${existing}\n${suffix}` };
      }),
    };
  }

  const legacy = action as LegacyActionInput;
  return {
    type: legacy.type ?? BuiltinActionType.ContinueConversation,
    params: {
      ...(legacy.params ?? {}),
      ...(legacy.url !== undefined ? { url: legacy.url } : {}),
      ...(legacy.context ? { context: legacy.context } : {}),
      ...context,
    },
  };
}

/** A string prop of a child element node (e.g. the `title` of a card's IconText), if present. */
export function getStringProp(node: unknown, key: string): string | undefined {
  const props =
    typeof node === "object" && node !== null && "props" in node
      ? (node as { props?: Record<string, unknown> }).props
      : undefined;
  const value = props?.[key];
  return typeof value === "string" ? value : undefined;
}
