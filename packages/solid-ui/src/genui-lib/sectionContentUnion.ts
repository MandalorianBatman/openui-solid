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

import { Buttons } from "./Buttons/index.js";
import { FollowUpBlock } from "./FollowUpBlock/index.js";
import { Form } from "./Form/index.js";
import { ListBlock } from "./ListBlock/index.js";
import { Steps } from "./Steps/index.js";
import { Table } from "./Table/index.js";
import { TagBlock } from "./TagBlock/index.js";

// Content allowed inside a SectionBlock section.
// Does NOT include SectionBlock (no nesting), Tabs, or Accordion (avoids circular deps).
export const SectionContentChildUnion = z.union([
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
  Steps.ref,
  ListBlock.ref,
  FollowUpBlock.ref,
]);
