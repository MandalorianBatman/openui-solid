import { z } from "zod/v4";
import { CheckBoxGroup } from "../CheckBoxGroup/index.js";
import { Chips } from "../Chips/index.js";
import { DatePicker } from "../DatePicker/index.js";
import { Input } from "../Input/index.js";
import { OptionCards } from "../OptionCards/index.js";
import { RadioGroup } from "../RadioGroup/index.js";
import { Select } from "../Select/index.js";
import { Slider } from "../Slider/index.js";
import { TextArea } from "../TextArea/index.js";

export const FormControlSchema = z.object({
  label: z.string(),
  input: z.union([
    Input.ref,
    TextArea.ref,
    Select.ref,
    DatePicker.ref,
    Slider.ref,
    CheckBoxGroup.ref,
    RadioGroup.ref,
    Chips.ref,
    OptionCards.ref,
  ]),
  hint: z.string().optional(),
});
