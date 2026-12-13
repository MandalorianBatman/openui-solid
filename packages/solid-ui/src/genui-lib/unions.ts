import { z } from "zod/v4";

import { Callout } from "./Callout/index.js";
import { CardHeader } from "./CardHeader/index.js";
import { CodeBlock } from "./CodeBlock/index.js";
import { Image } from "./Image/index.js";
import { ImageBlock } from "./ImageBlock/index.js";
import { ImageGallery } from "./ImageGallery/index.js";
import { MarkDownRenderer } from "./MarkDownRenderer/index.js";
import { Separator } from "./Separator/index.js";
import { TextCallout } from "./TextCallout/index.js";
import { TextContent } from "./TextContent/index.js";

import {
  AreaChartCondensed,
  BarChartCondensed,
  HorizontalBarChart,
  LineChartCondensed,
  PieChart,
  RadarChart,
  RadialChart,
  ScatterChart,
  SingleStackedBarChart,
} from "./Charts/index.js";

import { IconButton } from "./IconButton/index.js";
import { Table } from "./Table/index.js";
import { TagBlock } from "./TagBlock/index.js";

import { Buttons } from "./Buttons/index.js";
import { Form } from "./Form/index.js";

import { Steps } from "./Steps/index.js";

import { FollowUpBlock } from "./FollowUpBlock/index.js";
import { ListBlock } from "./ListBlock/index.js";
import { SectionBlock } from "./SectionBlock/index.js";

import { CompositeCardBlock } from "./CompositeCardBlock/index.js";
import { ContextCardBlock } from "./ContextCardBlock/index.js";
import { EditableTable } from "./EditableTable/index.js";
import { EntityList } from "./EntityList/index.js";
import { InlineHeader } from "./InlineHeader/index.js";
import { OverviewCardBlock } from "./OverviewCardBlock/index.js";
import { SnippetCardBlock } from "./SnippetCardBlock/index.js";
import { VisualCardBlock } from "./VisualCardBlock/index.js";

export const ContentChildUnion = z.union([
  TextContent.ref,
  MarkDownRenderer.ref,
  CardHeader.ref,
  Callout.ref,
  TextCallout.ref,
  CodeBlock.ref,
  Image.ref,
  ImageBlock.ref,
  ImageGallery.ref,
  Separator.ref,
  HorizontalBarChart.ref,
  RadarChart.ref,
  PieChart.ref,
  RadialChart.ref,
  SingleStackedBarChart.ref,
  ScatterChart.ref,
  AreaChartCondensed.ref,
  BarChartCondensed.ref,
  LineChartCondensed.ref,
  Table.ref,
  TagBlock.ref,
  Form.ref,
  Buttons.ref,
  IconButton.ref,
  Steps.ref,
  InlineHeader.ref,
  EntityList.ref,
  EditableTable.ref,
  SnippetCardBlock.ref,
  OverviewCardBlock.ref,
  ContextCardBlock.ref,
  CompositeCardBlock.ref,
  VisualCardBlock.ref,
]);

// Chat-specific content union — no Stack, adds ListBlock / FollowUpBlock / SectionBlock
// (conversational features with no place in the base library). Everything else
// (InlineHeader, EntityList, EditableTable, card blocks) lives in the base
// ContentChildUnion above and is inherited here via the spread.
// Note: Tabs and Carousel are NOT included here to avoid circular deps (Tabs/schema.ts imports ContentChildUnion).
// ChatCardChildUnion (which adds Tabs + Carousel) is defined in openuiChatLibrary.tsx.
export const ChatContentChildUnion = z.union([
  ...ContentChildUnion.options,
  ListBlock.ref,
  FollowUpBlock.ref,
  SectionBlock.ref,
]);
