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
