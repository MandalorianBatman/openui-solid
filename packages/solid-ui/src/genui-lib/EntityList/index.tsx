// Solid port of @openuidev/react-ui (MIT, Thesys Inc.): same schema, name and description.
import { defineComponent } from "openui-solid";
import { For, Show } from "solid-js";
import { Markdown } from "../../shared/Markdown";
import { asArray } from "../helpers";
import { EntityListSchema, type EntityListRow } from "./schema";

export {
  EntityListSchema,
  EntityListRowSchema,
  type EntityListProps,
  type EntityListRow,
} from "./schema";

type RowType = "header" | "body" | "footer";

function Row(props: { row: EntityListRow | undefined; type: RowType }) {
  return (
    <div class={["oui-entity-list__row", `oui-entity-list__row--${props.type}`]}>
      <span class="oui-entity-list__left">
        <Markdown inline text={props.row?.left} />
      </span>
      <span
        class={[
          "oui-entity-list__right",
          { "oui-entity-list__right--number": props.row?.rightVariant === "number" },
        ]}
      >
        <Markdown inline text={props.row?.right} />
      </span>
    </div>
  );
}

export const EntityList = defineComponent({
  name: "EntityList",
  props: EntityListSchema,
  description:
    "Two-column key/value rows (left label, right value). size 'default' supports optional header and footer rows; rightVariant 'number' uses tabular numbers.",
  component: (p) => {
    const full = () => (p.props.size ?? "default") === "default";
    return (
      <div class={["oui-entity-list", `oui-entity-list--${p.props.size ?? "default"}`]}>
        <Show when={full() && p.props.header}>{(h) => <Row row={h()} type="header" />}</Show>
        <For each={asArray(p.props.rows) as EntityListRow[]} keyed={false}>
          {(row) => <Row row={row()} type="body" />}
        </For>
        <Show when={full() && p.props.footer}>{(f) => <Row row={f()} type="footer" />}</Show>
      </div>
    );
  },
});
