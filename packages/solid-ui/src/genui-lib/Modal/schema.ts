import { reactive } from "openui-solid";
import { z } from "zod/v4";
import { ContentChildUnion } from "../unions.js";

export const ModalSchema = z.object({
  title: z.string(),
  open: reactive(z.boolean().optional()),
  children: z.array(ContentChildUnion),
  size: z.enum(["sm", "md", "lg"]).optional(),
});
