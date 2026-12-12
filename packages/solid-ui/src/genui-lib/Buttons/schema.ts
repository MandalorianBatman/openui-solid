import { z } from "zod/v4";
import { Button } from "../Button/index.js";

export const ButtonsSchema = z.object({
  buttons: z.array(Button.ref),
  direction: z.enum(["row", "column"]).optional(),
});
