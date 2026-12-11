// The system prompt: OpenUI's own prompt for its standard library, plus the search tools this
// demo provides. With tools, the model can write Query("search_images", ...) and bind an
// ImageGallery to real photos, or list live web results; the app runs the queries once the
// answer is complete (src/tools.ts -> server/searchTools.ts).
import type { ToolSpec } from "openui-solid";
import { openuiAdditionalRules, openuiLibrary, openuiPromptOptions } from "openui-solid-ui";

const searchImages: ToolSpec = {
  name: "search_images",
  description:
    "Finds real, freely licensed photos (Wikimedia Commons) of places, landmarks, animals, food, objects or famous people. Returns items shaped for ImageGallery.",
  inputSchema: {
    type: "object",
    properties: {
      query: {
        type: "string",
        description: 'What the photos should show, e.g. "Senso-ji temple Tokyo"',
      },
      limit: { type: "number", description: "How many photos, 1-12 (default 6)" },
    },
    required: ["query"],
  },
  outputSchema: {
    type: "object",
    properties: {
      images: {
        type: "array",
        items: {
          type: "object",
          properties: {
            src: { type: "string" },
            alt: { type: "string" },
            details: { type: "string" },
          },
        },
      },
    },
  },
  annotations: { readOnlyHint: true },
};

const webSearch: ToolSpec = {
  name: "web_search",
  description:
    "Searches the web and returns current pages (title, url, snippet). Use it to show sources, news or links. You cannot read the results while writing: write your own content, and bind a list of sources to the results.",
  inputSchema: {
    type: "object",
    properties: {
      query: { type: "string" },
      limit: { type: "number", description: "How many results, 1-10 (default 5)" },
    },
    required: ["query"],
  },
  outputSchema: {
    type: "object",
    properties: {
      results: {
        type: "array",
        items: {
          type: "object",
          properties: {
            title: { type: "string" },
            url: { type: "string" },
            snippet: { type: "string" },
          },
        },
      },
    },
  },
  annotations: { readOnlyHint: true },
};

const hasWebSearch = !!process.env.MINIMAX_API_KEY?.trim();

const toolExample = `Example — Real photos and live web sources (tools):

root = Stack([title, intro, highlights, gallery, sourcesCard])
title = TextContent("Kyoto in two temples", "large-heavy")
intro = TextContent("Two very different sides of Kyoto's temple culture.")
highlights = Stack([kinkakuCard, ryoanjiCard], "row", "m", "stretch", "start", true)
kinkakuPhotos = Query("search_images", { query: "Kinkaku-ji", limit: 1 }, { images: [] })
kinkakuCard = Card([ImageBlock(kinkakuPhotos.images[0].src, "Kinkaku-ji"), CardHeader("Kinkaku-ji", "The Golden Pavilion")])
ryoanjiPhotos = Query("search_images", { query: "Ryoan-ji rock garden", limit: 1 }, { images: [] })
ryoanjiCard = Card([ImageBlock(ryoanjiPhotos.images[0].src, "Ryoan-ji"), CardHeader("Ryoan-ji", "Japan's most famous rock garden")])
photos = Query("search_images", { query: "Kyoto temples", limit: 6 }, { images: [] })
gallery = ImageGallery(photos.images)
${
  hasWebSearch
    ? `pages = Query("web_search", { query: "Kyoto temples visiting tips", limit: 5 }, { results: [] })
sourcesCard = Card([CardHeader("From the web", "Live search results"), sources])
sources = ListBlock(@Each(pages.results, "r", ListItem(r.title, r.snippet, null, "Open", Action([@OpenUrl(r.url)]))), "number", "small")`
    : `sourcesCard = Card([CardHeader("Plan your visit"), TextContent("Arrive before 8am to see the main hall without crowds.")])`
}`;

export const systemPrompt = openuiLibrary.prompt({
  ...openuiPromptOptions,
  tools: hasWebSearch ? [searchImages, webSearch] : [searchImages],
  // With tools present, OpenUI's prompt shows these after its standard examples (openuiPromptOptions).
  toolExamples: [toolExample],
  additionalRules: [
    ...openuiAdditionalRules,
    "Photos make answers better: whenever the answer is about real places, landmarks, animals, plants, food, products or people, include at least one photo.",
    'Get every photo from Query("search_images", { query }, { images: [] }) and bind ImageGallery, ImageBlock or Image to its results. NEVER write an image URL yourself, not from upload.wikimedia.org nor any other host: a URL you write is broken.',
    'Keep each search_images query to ONE subject in 2-4 words ("Kinkaku-ji", "Kyoto bamboo grove").',
    "A Query is a top-level statement: its arguments can use literals and $bindings (it runs again when they change), but never an @Each loop variable. For several subjects, write one named Query per subject (kinkakuPhotos = Query(...), ryoanjiPhotos = Query(...)) and reference each from its own card, or use one Query for the whole topic bound to an ImageGallery.",
    "Index arrays with brackets: photos.images[0].src is the first photo's URL. photos.images.src (dot on an array) plucks src from every photo into a list, for ImageGallery or Table columns; never write photos.images.0.src.",
    ...(hasWebSearch
      ? [
          'Use Query("web_search", { query }, { results: [] }) to add live sources, news or links, shown as a ListBlock of ListItems that open the page. Put the ListBlock in the layout, never the Query itself: a Query is data, not a component.',
        ]
      : []),
  ],
});
