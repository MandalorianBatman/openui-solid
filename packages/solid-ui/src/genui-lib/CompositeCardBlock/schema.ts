import { defineComponent } from "openui-solid";
import { z } from "zod/v4";
import { actionPropSchema } from "../Action/schema.js";
import { BoldText } from "../BoldText/index.js";
import { Button } from "../Button/index.js";
import { AreaChartCondensed, BarChartCondensed, LineChartCondensed } from "../Charts/index.js";
import { EntityList } from "../EntityList/index.js";
import { IconText } from "../IconText/index.js";
import { Image } from "../Image/index.js";
import { ImageText } from "../ImageText/index.js";
import { ImageTextLarge } from "../ImageTextLarge/index.js";
import { ListBlock } from "../ListBlock/index.js";
import {
  MetricIndicatorInline,
  MetricIndicatorWithStrikethrough,
} from "../MetricIndicator/index.js";
import { TagBlock } from "../TagBlock/index.js";
import { Text } from "../Text/index.js";

export const CompositeCardBodyItemSchema = z.union([
  Text.ref,
  BoldText.ref,
  MetricIndicatorInline.ref,
  IconText.ref,
  Image.ref,
  AreaChartCondensed.ref,
  BarChartCondensed.ref,
  LineChartCondensed.ref,
  ListBlock.ref,
  TagBlock.ref,
  EntityList.ref,
]);

export const CompositeCardFooterSchema = z.object({
  price: z.union([BoldText.ref, MetricIndicatorWithStrikethrough.ref]).optional(),
  button: z.optional(Button.ref),
});

export const CompositeCardItemSchema = z.object({
  id: z.string().optional(),
  header: z
    .union([IconText.ref, ImageText.ref, ImageTextLarge.ref, Text.ref, Image.ref])
    .optional(),
  body: z.array(CompositeCardBodyItemSchema).default([]),
  footer: CompositeCardFooterSchema.optional(),
});

export type CompositeCardItemProps = z.infer<typeof CompositeCardItemSchema>;

export const CompositeCardItem = defineComponent({
  name: "CompositeCardItem",
  props: CompositeCardItemSchema,
  description:
    "A single card inside a CompositeCardBlock: an optional header (icon/image/text), a stack of body elements (text, metrics, charts, lists, tags), and an optional price/button footer.",
  component: () => null,
});

export const CompositeCardBlockSchema = z.object({
  items: z.array(CompositeCardItem.ref).min(2),
  layout: z.enum(["grid", "carousel"]).default("grid"),
  responsive: z.boolean().default(true),
  action: actionPropSchema.optional(),
  gap: z.union([z.number(), z.string()]).optional(),
});

export type CompositeCardBlockProps = z.infer<typeof CompositeCardBlockSchema>;
