// Solid port of @openuidev/react-ui (MIT, Thesys Inc.): same schema, name and description.
import { defineComponent } from "openui-solid";
import { safeUrl } from "../../shared/CardBlockLayout";
import { TextBlock } from "../../shared/TextBlock";
import { ImageTextLargeSchema } from "./schema";

export * from "./schema";

export const ImageTextLarge = defineComponent({
  name: "ImageTextLarge",
  props: ImageTextLargeSchema,
  description:
    "A full-width banner image above a bold title and optional subtitle. src must be a real image URL.",
  component: (p) => (
    <div class="oui-image-text-large">
      <div class="oui-image-text-large__image">
        {safeUrl(p.props.src) ? (
          <img src={safeUrl(p.props.src)} alt={p.props.alt ?? p.props.title ?? ""} loading="lazy" />
        ) : null}
      </div>
      <div class="oui-image-text-large__content">
        <TextBlock variant="highlight-text" primary={p.props.title} secondary={p.props.subtitle} />
      </div>
    </div>
  ),
});
