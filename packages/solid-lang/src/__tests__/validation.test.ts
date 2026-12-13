// createFormValidation: lang-core's field validator with its errors readable through Solid.
import { parseRules } from "@openuidev/lang-core";
import { createRenderEffect, createRoot, flush } from "solid-js";
import { describe, expect, it } from "vitest";
import { createFormValidation } from "../validation.js";

describe("createFormValidation", () => {
  it("records, reads and clears field errors", () => {
    createRoot((dispose) => {
      const validation = createFormValidation();
      const rules = parseRules(["required"]);

      expect(validation.validateField("name", "", rules)).toBe(false);
      flush();
      expect(validation.getFieldError("name")).toBeTypeOf("string");
      expect(validation.errors["name"]).toBe(validation.getFieldError("name"));
      expect("name" in validation.errors).toBe(true);
      expect(Object.keys(validation.errors)).toEqual(["name"]);

      expect(validation.validateField("name", "Ada", rules)).toBe(true);
      flush();
      expect(validation.getFieldError("name")).toBeUndefined();

      validation.validateField("name", "", rules);
      validation.clearFieldError("name");
      flush();
      expect(validation.getFieldError("name")).toBeUndefined();
      dispose();
    });
  });

  it("re-runs a reader of one field's error only when that error changes", () => {
    createRoot((dispose) => {
      const validation = createFormValidation();
      const rules = parseRules(["required"]);
      const runs = { a: 0, b: 0 };
      for (const name of ["a", "b"] as const) {
        createRenderEffect(
          () => (runs[name]++, validation.errors[name]),
          () => {},
        );
      }
      flush();

      validation.validateField("a", "", rules);
      flush();
      validation.validateField("a", "x", rules);
      flush();
      expect(runs).toEqual({ a: 3, b: 1 });

      validation.validateField("b", "", rules);
      flush();
      expect(runs).toEqual({ a: 3, b: 2 });
      dispose();
    });
  });

  it("validates every registered field at once", () => {
    createRoot((dispose) => {
      const validation = createFormValidation();
      let value = "";
      validation.registerField("email", parseRules(["required", "email"]), () => value);
      expect(validation.validateForm()).toBe(false);
      flush();
      expect(validation.errors["email"]).toBeTypeOf("string");

      value = "a@b.c";
      expect(validation.validateForm()).toBe(true);
      flush();
      expect(validation.errors["email"]).toBeUndefined();

      validation.unregisterField("email");
      value = "";
      expect(validation.validateForm()).toBe(true);
      dispose();
    });
  });
});
