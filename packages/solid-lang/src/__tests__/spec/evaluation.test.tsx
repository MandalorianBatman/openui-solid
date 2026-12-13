// OpenUI Lang 1.0, language.md sections 2 and 3 (program model and evaluation): references,
// operators, built-in functions, @Each and custom functions, through the Solid <Renderer>.
import { defineFunction } from "@openuidev/lang-core";
import { describe, expect, it } from "vitest";
import * as z from "zod/v4";
import { Renderer } from "../../Renderer.js";
import { createLibrary, defineComponent } from "../../library.js";
import { mount } from "../fixtures/render.js";
import { clickLabelled, dataOf, evaluated, settle, show, stored, text } from "./helpers.js";

describe("2.3 References", () => {
  it("lets a statement refer to one defined later", async () => {
    const m = await show('root = Stack([later])\nlater = Text("late")');
    expect(text(m)).toBe("late");
  });

  it("draws a statement referenced twice twice", async () => {
    const m = await show('root = Stack([t, t])\nt = Text("dup")');
    expect(m.container.querySelectorAll('[data-oui="Text"]')).toHaveLength(2);
  });

  it("leaves an unresolved reference out of an array literal", async () => {
    expect(await dataOf(["[a, b]"], "a = 1")).toEqual([[1]]);
  });

  // lang-core 1.3.0 counts the unresolved element: @Count([a, b]) is 2.
  it.fails(
    "known deviation (lang-core 1.3.0): an unresolved reference inside a computed array is not counted",
    async () => {
      expect(await dataOf(["@Count([a, b])"], "a = 1")).toEqual([1]);
    },
  );
});

describe("3.1 Values", () => {
  it("reads a component instance as null for a member, 0 for a number, true for a condition", async () => {
    expect(await dataOf(["c2.text", "c2 + 1", "c2 ? 1 : 2"], 'c2 = Text("x")')).toEqual([
      null,
      1,
      1,
    ]);
  });
});

describe("3.2 Operators", () => {
  it("compares loosely, with numbers read as numbers", async () => {
    expect(await dataOf(['"10" > 9', '"a" != "a"', "null == null"])).toEqual([true, false, true]);
  });

  it("draws strings, numbers and booleans in a component slot as text, and null as nothing", async () => {
    const { drawn } = await evaluated(["1", "true", "null", '"s"']);
    expect(drawn).toBe("p1trues");
  });
});

describe("3.4 Built-in functions", () => {
  it("counts arrays and gives 0 for anything else; First and Last give null for no element", async () => {
    expect(
      await dataOf([
        "@Count([1, 2, 3])",
        '@Count("x")',
        "@First([4, 5])",
        "@Last([4, 5])",
        "@First([])",
        "@Last(3)",
      ]),
    ).toEqual([3, 0, 4, 5, null, null]);
  });

  it("sums, averages and bounds numbers, reading strings and booleans as numbers; empty gives 0", async () => {
    expect(
      await dataOf([
        '@Sum([1, "2", true])',
        "@Avg([2, 4])",
        "@Avg([])",
        "@Min([3, 1, 2])",
        "@Max([3, 1, 2])",
        "@Min([])",
        "@Sum(5)",
      ]),
    ).toEqual([4, 3, 0, 1, 3, 0, 0]);
  });

  it("filters with == != > < >= <= and contains (case-sensitive), by dot path; an unknown operator matches nothing, a missing one means ==", async () => {
    const rows =
      'rows = [{s: "open", n: 1, c: {name: "Al"}}, {s: "closed", n: 2, c: {name: "Bo"}}, {s: "open", n: 3}]';
    expect(
      await dataOf(
        [
          '@Count(@Filter(rows, "s", "==", "open"))',
          '@Count(@Filter(rows, "s", "!=", "open"))',
          '@Count(@Filter(rows, "n", ">", 1))',
          '@Count(@Filter(rows, "n", "<", 2))',
          '@Count(@Filter(rows, "n", ">=", 2))',
          '@Count(@Filter(rows, "n", "<=", 1))',
          '@Count(@Filter(rows, "s", "contains", "pe"))',
          '@Count(@Filter(rows, "s", "contains", "PE"))',
          '@Count(@Filter(rows, "s", null, "open"))',
          '@Count(@Filter(rows, "s", "~", "open"))',
          '@Filter([1, 2, 3], "", ">", 1)',
          '@Count(@Filter(rows, "c.name", "==", "Al"))',
          '@Filter(5, "a", "==", 1)',
          '@Count(@Filter(rows, "n", "==", "1"))',
        ],
        rows,
      ),
    ).toEqual([2, 1, 2, 1, 2, 1, 2, 0, 2, 0, [2, 3], 1, [], 1]);
  });

  it("sorts ascending or descending by a field or a dot path, keeping equal keys in order", async () => {
    const rows =
      'rows = [{k: 1, i: "a", c: {v: 1}}, {k: 0, i: "b", c: {v: 3}}, {k: 1, i: "c", c: {v: 2}}]';
    expect(
      await dataOf(
        ['@Sort([3, 1, 2], "", "desc")', '@Sort(rows, "k").i', '@Sort(rows, "c.v", "desc").i'],
        rows,
      ),
    ).toEqual([
      [3, 2, 1],
      ["b", "a", "c"],
      ["b", "c", "a"],
    ]);
  });

  it("rounds half up, to a number of decimals, and maps over lists and nested lists", async () => {
    expect(
      await dataOf(
        [
          "@Round(2.5)",
          "@Round(1.234, 2)",
          "@Round([1.26, [2.71]], 1)",
          "@Abs([-1, null])",
          "@Floor(-1.5)",
          '@Ceil("1.2")',
          "@Round(rows.a, 0)",
        ],
        "rows = [{a: 1.6}, {a: 2.4}]",
      ),
    ).toEqual([3, 1.23, [1.3, [2.7]], [1, 0], -2, 2, [2, 2]]);
  });
});

describe("3.5 @Each", () => {
  it("draws the template once per element and gives [] for a value that is not an array", async () => {
    const m = await show(
      'root = Stack([@Each(items, "it", Text(it.n)), @Each(5, "z", Text("no"))])\nitems = [{n: "A"}, {n: "B"}]',
    );
    expect(text(m)).toBe("AB");
  });

  it("binds the loop variable over a statement of the same name", async () => {
    const m = await show(
      'root = Stack(@Each(items, "x", Text(x)))\nx = "STATEMENT"\nitems = ["a", "b"]',
    );
    expect(text(m)).toBe("ab");
  });

  it("gives an action in the template the element of its own row", async () => {
    const m = await show(
      'root = Stack(@Each(rows, "t", Button(t.id, Action([@Set($sel, t.id)]))))\nrows = [{id: "r1"}, {id: "r2"}]',
    );
    await clickLabelled(m, "r2");
    expect(stored(m, "$sel")).toBe("r2");
  });

  // lang-core 1.3.0 binds the inner variable to the outer element, and the inner rows draw nothing.
  it.fails(
    "known deviation (lang-core 1.3.0): a nested @Each may reuse the variable name of the outer one",
    async () => {
      const m = await show(
        'root = Stack([@Each(outer, "x", Stack(@Each(x.kids, "x", Text(x))))])\nouter = [{kids: ["a", "b"]}, {kids: ["c"]}]',
      );
      expect(text(m)).toBe("abc");
    },
  );
});

describe("3.6 Custom functions", () => {
  it("drops excess arguments and reports excess-args", async () => {
    const result = await evaluated(['@Upper("a", "b")']);
    expect(result.data).toEqual(["A"]);
    expect(result.errors.map((e) => e.code)).toContain("excess-args");
  });

  // lang-core 1.3.0 reports type-mismatch for an argument that is wrong only at run time.
  it.fails(
    "known deviation (lang-core 1.3.0): an argument invalid at run time is a runtime-error",
    async () => {
      const result = await evaluated(["@Upper(n)", "1"], "n = {a: 1}");
      expect(result.data).toEqual([null, 1]);
      expect(result.errors.map((e) => e.code)).toContain("runtime-error");
    },
  );

  it("turns a throwing function and a wrong return type into null plus runtime-error, and contains a throwing component", async () => {
    const Show = defineComponent({
      name: "Show",
      description: "",
      props: z.object({ v: z.any() }),
      component: (p) => <span data-show>{JSON.stringify(p.props.v ?? null)}</span>,
    });
    const Boom = defineComponent({
      name: "Boom",
      description: "",
      props: z.object({ v: z.any() }),
      component: () => {
        throw new Error("render boom");
      },
    });
    const Box = defineComponent({
      name: "Box",
      description: "",
      props: z.object({ children: z.array(z.any()) }),
      component: (p) => <div>{p.renderNode(p.props.children)}</div>,
    });
    const library = createLibrary({
      components: [Box, Show, Boom],
      functions: [
        defineFunction({
          name: "Throws",
          description: "",
          params: z.object({ x: z.number() }),
          fn: () => {
            throw new Error("fn boom");
          },
        }),
        defineFunction({
          name: "BadRet",
          description: "",
          params: z.object({ x: z.number() }),
          returns: z.string(),
          fn: () => 42 as never,
        }),
      ],
      root: "Box",
    });
    let reported: { code: string }[] = [];
    const container = mount(() => (
      <Renderer
        response={'root = Box([Show(@Throws(n)), Show(@BadRet(1)), Boom(1), Show("ok")])\nn = 1'}
        library={library}
        onError={(errors) => (reported = errors)}
      />
    ));
    await settle();
    const shown = [...container.querySelectorAll("[data-show]")].map((el) => el.textContent);
    const codes = reported.map((error) => error.code);
    expect(shown).toEqual(["null", "null", '"ok"']);
    expect(codes.filter((code) => code === "runtime-error")).toHaveLength(2);
    expect(codes).toContain("render-error");
  });
});
