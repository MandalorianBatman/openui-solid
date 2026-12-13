// The exported component definitions compose into a library of the user's own.
import { render } from "@solidjs/web";
import { createLibrary, Renderer } from "openui-solid";
import { flush } from "solid-js";
import { expect, it } from "vitest";
import { Card, Separator, TextContent } from "../index.js";

it("renders a library built from three exported components", () => {
  const library = createLibrary({ root: "Card", components: [Card, TextContent, Separator] });
  const container = document.createElement("div");
  document.body.append(container);
  const dispose = render(
    () => (
      <Renderer
        response={'root = Card([TextContent("From a subset"), Separator()])'}
        isStreaming={false}
        library={library}
      />
    ),
    container,
  );
  flush();

  expect(Object.keys(library.components).sort()).toEqual(["Card", "Separator", "TextContent"]);
  expect(container.textContent).toContain("From a subset");
  expect(container.querySelector(".oui-card")).not.toBeNull();
  dispose();
  container.remove();
});
