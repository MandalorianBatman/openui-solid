import {
  parseStructuredRules,
  useFormName,
  useFormValidation,
  useGetFieldValue,
  useIsStreaming,
  useSetDefaultValue,
  useSetFieldValue,
} from "openui-solid";
import { createMemo } from "solid-js";
import { useFieldAria } from "./fieldContext.js";
import {
  getStoredDefaultValue,
  normalizeSelection,
  toggleSelection,
  type SelectionDefaultValue,
  type SelectionType,
} from "./selectionFieldUtils.js";
import { useFieldRules } from "./useFieldRules.js";

interface SelectionFieldProps {
  name: string;
  type?: SelectionType;
  items?: unknown;
  rules?: Parameters<typeof parseStructuredRules>[0];
  defaultValue?: SelectionDefaultValue;
}

/**
 * Form state for a field of selectable items (Chips, OptionCards): the items that carry a value,
 * the current selection, and a `toggle` that stores and validates it under `componentType`.
 */
export function useSelectionField<Item extends { value?: string }>(
  componentType: string,
  defaultType: SelectionType,
  p: { props: SelectionFieldProps },
) {
  const formName = useFormName();
  const getFieldValue = useGetFieldValue();
  const setFieldValue = useSetFieldValue();
  const isStreaming = useIsStreaming();
  const validation = useFormValidation();

  const type = () => p.props.type ?? defaultType;
  const rules = createMemo(() => parseStructuredRules(p.props.rules));
  const items = createMemo(() =>
    ((p.props.items ?? []) as Array<{ props: Partial<Item> }>).filter((item) => item?.props?.value),
  );
  const storedDefault = createMemo(() => getStoredDefaultValue(type(), p.props.defaultValue));
  const selection = createMemo(() =>
    normalizeSelection(type(), getFieldValue(formName(), p.props.name), p.props.defaultValue),
  );

  useSetDefaultValue({
    formName,
    componentType,
    name: () => p.props.name,
    defaultValue: storedDefault,
  });

  const aria = useFieldAria(() => p.props.name, rules);

  useFieldRules(
    () => p.props.name,
    rules,
    (name) => {
      const value = getFieldValue(formName(), name) ?? storedDefault();
      if (type() === "single") return typeof value === "string" && value ? value : undefined;
      return Array.isArray(value) && value.length > 0 ? value : undefined;
    },
  );

  const toggle = (itemValue: string) => {
    if (isStreaming()) return;
    const next = toggleSelection(type(), selection(), itemValue);
    const stored = type() === "single" ? next[0] : next;
    setFieldValue(formName(), componentType, p.props.name, stored, true);
    if (rules().length) {
      const value = type() === "single" ? next[0] : next.length > 0 ? next : undefined;
      validation?.validateField(p.props.name, value, rules());
    }
  };

  return { items, selection, toggle, aria, isStreaming };
}
