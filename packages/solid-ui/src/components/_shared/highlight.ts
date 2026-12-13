// A small dependency-free syntax highlighter for CodeBlock. It classifies comments, strings,
// numbers, keywords and punctuation per language and returns tokens, never HTML. It makes one
// linear pass over the text and never throws, so code that is cut off mid-stream (an unterminated
// string or comment) just highlights as far as it goes.

export type TokenType = "comment" | "string" | "number" | "keyword" | "punct" | "plain";
export type Token = { type: TokenType; text: string };

type Grammar = {
  keywords: ReadonlySet<string>;
  ignoreCase?: boolean;
  /** Line comment openers. */
  line?: readonly string[];
  /** Block comment opener and closer. */
  block?: readonly [open: string, close: string];
  /** Characters that open a string. A backtick string may span lines, the others end at the line. */
  quotes: string;
  /** Python and Java style `"""` strings that span lines. */
  triple?: boolean;
  /** Words may contain `-` and start with `@` (CSS, YAML, shell, HTML). */
  dashWords?: boolean;
  /** `<tag attr="x">` markup: only tags are highlighted, not the text between them. */
  markup?: boolean;
  /** `'a'` is a character, but `'a` is a lifetime (Rust). */
  charLiteral?: boolean;
  /** `#fff` colors (CSS). */
  hexColor?: boolean;
};

const words = (list: string): ReadonlySet<string> => new Set(list.split(/\s+/));

const JS =
  "async await break case catch class const continue debugger default delete do else export extends finally for function get if import in instanceof let new of return set static super switch this throw try typeof var void while with yield from as true false null undefined NaN Infinity";
const TS = `${JS} interface type enum implements namespace declare readonly abstract keyof private protected public satisfies is infer unknown never any`;

const js: Grammar = {
  keywords: words(JS),
  line: ["//"],
  block: ["/*", "*/"],
  quotes: "\"'`",
};
const ts: Grammar = { ...js, keywords: words(TS) };
const json: Grammar = { keywords: words("true false null"), quotes: '"' };
const python: Grammar = {
  keywords: words(
    "and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield match case True False None",
  ),
  line: ["#"],
  quotes: "\"'",
  triple: true,
};
const bash: Grammar = {
  keywords: words(
    "if then else elif fi for while until do done case esac in function select return exit export local readonly declare unset echo cd source alias set shift test read printf true false",
  ),
  line: ["#"],
  quotes: "\"'`",
  dashWords: true,
};
const markup: Grammar = {
  keywords: words(""),
  block: ["<!--", "-->"],
  quotes: "\"'",
  dashWords: true,
  markup: true,
};
const css: Grammar = {
  keywords: words(
    "@media @import @keyframes @font-face @supports @layer @charset @container @property important inherit initial unset none auto and not",
  ),
  block: ["/*", "*/"],
  quotes: "\"'",
  dashWords: true,
  hexColor: true,
};
const scss: Grammar = { ...css, line: ["//"] };
const sql: Grammar = {
  keywords: words(
    "select from where and or not insert into values update set delete create alter drop table index view database join inner outer left right full cross on group by order having limit offset as distinct union all case when then else end null is in like between exists primary key foreign references default unique check constraint with returning asc desc int integer varchar text boolean date timestamp true false",
  ),
  ignoreCase: true,
  line: ["--"],
  block: ["/*", "*/"],
  quotes: "\"'`",
};
const go: Grammar = {
  keywords: words(
    "break case chan const continue default defer else fallthrough for func go goto if import interface map package range return select struct switch type var true false nil iota string int int64 float64 bool byte rune error any",
  ),
  line: ["//"],
  block: ["/*", "*/"],
  quotes: "\"'`",
};
const rust: Grammar = {
  keywords: words(
    "as async await break const continue crate dyn else enum extern false fn for if impl in let loop match mod move mut pub ref return self Self static struct super trait true type unsafe use where while i32 i64 u8 u32 u64 usize f64 bool str String Vec Option Result Some None Ok Err",
  ),
  line: ["//"],
  block: ["/*", "*/"],
  quotes: '"',
  charLiteral: true,
};
const java: Grammar = {
  keywords: words(
    "abstract assert boolean break byte case catch char class const continue default do double else enum extends final finally float for goto if implements import instanceof int interface long native new package private protected public record return short static super switch synchronized this throw throws transient try var void volatile while true false null String",
  ),
  line: ["//"],
  block: ["/*", "*/"],
  quotes: "\"'",
  triple: true,
};
const yaml: Grammar = {
  keywords: words("true false null yes no on off True False"),
  line: ["#"],
  quotes: "\"'",
  dashWords: true,
};
// Any other language: the keywords and comment styles most of them share.
const generic: Grammar = {
  keywords: words(
    "if else elif for while do return function func fn def class struct enum interface import from export const let var new this self try catch except finally throw raise switch case break continue in is not and or async await public private static void int string bool true false null nil none",
  ),
  line: ["//", "#"],
  block: ["/*", "*/"],
  quotes: "\"'`",
};

const grammars: Record<string, Grammar> = {
  js,
  javascript: js,
  mjs: js,
  cjs: js,
  jsx: js,
  ts,
  typescript: ts,
  tsx: ts,
  json,
  jsonc: { ...json, line: ["//"], block: ["/*", "*/"] },
  python,
  py: python,
  bash,
  sh: bash,
  shell: bash,
  zsh: bash,
  html: markup,
  xml: markup,
  svg: markup,
  css,
  scss,
  sql,
  go,
  golang: go,
  rust,
  rs: rust,
  java,
  yaml,
  yml: yaml,
};

// Sticky regexes: each match starts exactly at `lastIndex`.
const NUMBER =
  /0[xXbBoO][\da-fA-F_]+[a-zA-Z]*|(?:\d[\d_]*\.?[\d_]*|\.\d[\d_]*)(?:[eE][+-]?\d+)?[a-zA-Z%]*/y;
const WORD = /[A-Za-z_$][\w$]*/y;
const DASH_WORD = /[@A-Za-z_$][\w$-]*/y;
const TAG = /<\/?[A-Za-z][\w:.-]*/y;
const CHAR = /'(?:\\.|[^'\\\n])'/y;
const HEX_COLOR = /#[\da-fA-F]{3,8}(?![\w-])/y;
const PUNCT = /[{}()[\];,.:<>+\-*/%=!&|^~?@#\\]/;
const DIGIT = /\d/;

function match(re: RegExp, text: string, at: number): string | undefined {
  re.lastIndex = at;
  return re.exec(text)?.[0];
}

/** The index just past the string that opens at `at`; an unterminated one ends at its line. */
function stringEnd(code: string, at: number, g: Grammar): number {
  const quote = code[at]!;
  if (g.triple && code.startsWith(quote.repeat(3), at)) {
    const end = code.indexOf(quote.repeat(3), at + 3);
    return end < 0 ? code.length : end + 3;
  }
  for (let i = at + 1; i < code.length; i++) {
    const c = code[i];
    if (c === "\\") i++;
    else if (c === quote) return i + 1;
    else if (c === "\n" && quote !== "`") return i;
  }
  return code.length;
}

/** The index just past the comment that opens at `at`, or -1 when none does. */
function commentEnd(code: string, at: number, g: Grammar): number {
  if (g.block && code.startsWith(g.block[0], at)) {
    const end = code.indexOf(g.block[1], at + g.block[0].length);
    return end < 0 ? code.length : end + g.block[1].length;
  }
  if (g.line?.some((open) => code.startsWith(open, at))) {
    const end = code.indexOf("\n", at);
    return end < 0 ? code.length : end;
  }
  return -1;
}

function tokenize(code: string, g: Grammar): Token[] {
  const tokens: Token[] = [];
  const emit = (type: TokenType, text: string) => {
    const last = tokens[tokens.length - 1];
    if (last && last.type === type && (type === "plain" || type === "punct")) last.text += text;
    else tokens.push({ type, text });
  };
  const word = g.dashWords ? DASH_WORD : WORD;
  let inTag = false;

  let i = 0;
  while (i < code.length) {
    const c = code[i]!;

    const comment = commentEnd(code, i, g);
    if (comment > i) {
      emit("comment", code.slice(i, comment));
      i = comment;
      continue;
    }

    if (g.markup) {
      if (!inTag) {
        const tag = match(TAG, code, i);
        if (tag) {
          const open = tag.startsWith("</") ? "</" : "<";
          emit("punct", open);
          emit("keyword", tag.slice(open.length));
          inTag = true;
          i += tag.length;
        } else {
          // Text between tags is plain.
          const next = code.indexOf("<", i + 1);
          const end = next < 0 ? code.length : next;
          emit("plain", code.slice(i, end));
          i = end;
        }
        continue;
      }
      if (c === ">") inTag = false;
    }

    if (g.quotes.includes(c)) {
      const end = stringEnd(code, i, g);
      emit("string", code.slice(i, end));
      i = end;
      continue;
    }

    const char = g.charLiteral && c === "'" ? match(CHAR, code, i) : undefined;
    if (char) {
      emit("string", char);
      i += char.length;
      continue;
    }

    const color = g.hexColor && c === "#" ? match(HEX_COLOR, code, i) : undefined;
    if (color) {
      emit("number", color);
      i += color.length;
      continue;
    }

    if (DIGIT.test(c) || (c === "." && DIGIT.test(code[i + 1] ?? ""))) {
      const number = match(NUMBER, code, i)!;
      emit("number", number);
      i += number.length;
      continue;
    }

    const name = match(word, code, i);
    if (name) {
      emit(g.keywords.has(g.ignoreCase ? name.toLowerCase() : name) ? "keyword" : "plain", name);
      i += name.length;
      continue;
    }

    emit(PUNCT.test(c) ? "punct" : "plain", c);
    i++;
  }
  return tokens;
}

// Own keys only, so a language called `constructor` or `__proto__` finds no grammar.
function grammarOf(language: string | undefined): Grammar | undefined {
  const name = language?.trim().toLowerCase() ?? "";
  return Object.hasOwn(grammars, name) ? grammars[name] : undefined;
}

/** Whether `language` (a Markdown fence name) has a grammar of its own rather than the generic one. */
export function isKnownLanguage(language: string): boolean {
  return grammarOf(language) !== undefined;
}

/** The tokens of `code` in `language` (a Markdown fence name; unknown languages get a generic grammar). */
export function highlight(code: string, language?: string): Token[] {
  return tokenize(code, grammarOf(language) ?? generic);
}

/** `highlight`, split into one token list per line (the newlines themselves are not tokens). */
export function highlightLines(code: string, language?: string): Token[][] {
  const lines: Token[][] = [[]];
  for (const token of highlight(code, language)) {
    token.text.split("\n").forEach((text, part) => {
      if (part > 0) lines.push([]);
      if (text) lines[lines.length - 1]!.push({ type: token.type, text });
    });
  }
  return lines;
}
