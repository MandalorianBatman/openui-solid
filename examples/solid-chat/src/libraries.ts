// The two OpenUI component libraries the demo renders with. Each is created once at module scope:
// handing <Renderer> a new library object starts a new message.
import type { Library } from "openui-solid";
import { openuiChatLibrary, openuiLibrary } from "openui-solid-ui";

/** "standard": root Stack, free layout. "chat": root Card, adds FollowUpBlock, SectionBlock, sources. */
export type LibraryName = "standard" | "chat";

export const libraries: Record<LibraryName, Library> = {
  standard: openuiLibrary,
  chat: openuiChatLibrary,
};
