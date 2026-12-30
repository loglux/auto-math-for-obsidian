import { describe, expect, it } from "vitest";
import AutoMathPlugin from "../src/plugin";
import { DEFAULT_SETTINGS } from "../src/constants";
import { DEFAULT_RULES } from "../src/rules";
import { dollarEdit, inlineOpenAt, insideCode } from "../src/dollar";
import { FakeEditor } from "./fakeEditor";

const outside = { inDisplay: false, displayOpenAbove: false };

/** The line after the edit and the cursor in it, for a line where the cursor stands at the end of `typed` (before `rest`). */
function apply(typed: string, rest = "", context = outside): { text: string; cursor: number } | null {
    const line = typed + rest;
    const edit = dollarEdit(line, typed.length, context);
    if (!edit) return null;
    const text = line.slice(0, edit.from) + edit.text + line.slice(edit.to);
    return { text, cursor: edit.from + edit.cursor };
}

describe("inlineOpenAt", () => {
    it("is open after a single $ and closed after a pair", () => {
        expect(inlineOpenAt("a $x", 4)).toBe(true);
        expect(inlineOpenAt("a $x$ b", 7)).toBe(false);
    });

    it("ignores $$ and an escaped \\$", () => {
        expect(inlineOpenAt("$$x", 3)).toBe(false);
        expect(inlineOpenAt("cost \\$5 and $x", 15)).toBe(true);
        expect(inlineOpenAt("cost \\$5", 8)).toBe(false);
    });
});

describe("dollarEdit / a plain $ and a character", () => {
    it("is left as typed: prices, variables, letters and commands after a $", () => {
        for (const typed of ["$x", "so $y", "costs $5", "$\\", "$\u0436", "$HOME", "$32.3", "US$y", "\\$x", "$$x"]) {
            expect(apply(typed)).toBeNull();
        }
    });
});

describe("dollarEdit / stepping over the closing $", () => {
    it("steps over the $ that closes the formula instead of adding another", () => {
        expect(apply("$x$", "$")).toEqual({ text: "$x$", cursor: 3 });
    });

    it("keeps the text after the formula", () => {
        expect(apply("$x$", "$ and more")).toEqual({ text: "$x$ and more", cursor: 3 });
    });

    it("does nothing for a $ before a $$ pair or outside a formula", () => {
        expect(apply("a $", "$")).toBeNull();
        expect(apply("a $b$ c $", "$")).toBeNull();
    });
});

describe("dollarEdit / $ and a space", () => {
    it("makes an empty formula, the space is the gesture and is not typed", () => {
        expect(apply("so $ ")).toEqual({ text: "so $$", cursor: 4 });
        expect(apply("a $ ", "b")).toEqual({ text: "a $$b", cursor: 3 });
        expect(apply("$ ")).toEqual({ text: "$$", cursor: 1 });
    });

    it("leaves $ after a word, a digit or a backslash, and $$ , alone", () => {
        expect(apply("US$ ")).toBeNull();
        expect(apply("5$ ")).toBeNull();
        expect(apply("\\$ ")).toBeNull();
        expect(apply("x = $$ ")).toBeNull();
    });

    it("does nothing after the closing $ of a formula, before another $, or inside a block", () => {
        expect(apply("$x$ ")).toBeNull();
        expect(apply("a $ ", " and $b$")).toBeNull();
        expect(apply("$ ", "", { inDisplay: true, displayOpenAbove: true })).toBeNull();
    });

    it("keeps \"$$ \" as the display block on an empty line", () => {
        expect(apply("$$ ")).toEqual({ text: "$$\n\n$$", cursor: 3 });
    });
});

describe("insideCode", () => {
    const at = (text: string, line: number, ch: number) => {
        const lines = text.split("\n");
        return insideCode((n) => lines[n] ?? "", line, ch);
    };

    it("is true inside a fenced block and on its fence lines, false before and after it", () => {
        const note = "intro\n```sh\n$ npm i\n```\nafter $x";
        expect(at(note, 0, 5)).toBe(false);
        expect(at(note, 1, 5)).toBe(true);
        expect(at(note, 2, 2)).toBe(true);
        expect(at(note, 3, 3)).toBe(true);
        expect(at(note, 4, 7)).toBe(false);
    });

    it("an open fence runs to the end, a longer fence is not closed by a shorter one", () => {
        expect(at("```\ncode", 1, 4)).toBe(true);
        expect(at("````\n```\n$x", 2, 2)).toBe(true);
        expect(at("~~~\n```\n~~~\nout", 3, 3)).toBe(false);
    });

    it("is true inside a code span of the line and false outside it", () => {
        expect(at("run `echo $HOME", 0, 15)).toBe(true);
        expect(at("run `ls` then $x", 0, 16)).toBe(false);
        expect(at("a ``x ` y`` b $", 0, 15)).toBe(false);
        expect(at("a ``x ` $", 0, 10)).toBe(true);
    });
});

describe("dollarEdit / display block", () => {
    it("opens a block for $$ and a space on an empty line", () => {
        expect(apply("$$ ")).toEqual({ text: "$$\n\n$$", cursor: 3 });
    });

    it("keeps the indent and a quote prefix", () => {
        // the cursor is counted from the start of the line here: indent (2) + "$$\n" + indent (2)
        expect(apply("  $$ ")).toEqual({ text: "  $$\n  \n  $$", cursor: 7 });
        expect(apply("> $$ ")).toEqual({ text: "> $$\n> \n> $$", cursor: 7 });
    });

    it("does not open a block when text stands before the $$", () => {
        expect(apply("x = $$ ")).toBeNull();
    });

    it("does not open a block while a $$ above is still open", () => {
        expect(apply("$$ ", "", { inDisplay: true, displayOpenAbove: true })).toBeNull();
    });
});

describe("_maybeAutoCloseDollar / code", () => {
    function createPlugin(): AutoMathPlugin {
        const plugin = new AutoMathPlugin();
        plugin.settings = { ...DEFAULT_SETTINGS, autoCloseDollar: true };
        return plugin;
    }

    it("leaves $HOME and a shell prompt alone in a fenced block", () => {
        const home = new FakeEditor("```sh\necho $H", { line: 1, ch: 7 });
        expect(createPlugin()._maybeAutoCloseDollar(home as never)).toBe(false);
        expect(home.text()).toBe("```sh\necho $H");
        const prompt = new FakeEditor("```\n$ ", { line: 1, ch: 2 });
        expect(createPlugin()._maybeAutoCloseDollar(prompt as never)).toBe(false);
        expect(prompt.text()).toBe("```\n$ ");
    });

    it("leaves $HOME alone in a code span of the line", () => {
        const editor = new FakeEditor("run `echo $H", { line: 0, ch: 12 });
        expect(createPlugin()._maybeAutoCloseDollar(editor as never)).toBe(false);
    });

    it("still works after the code block is closed", () => {
        const editor = new FakeEditor("```\nx\n```\n$ ", { line: 3, ch: 2 });
        expect(createPlugin()._maybeAutoCloseDollar(editor as never)).toBe(true);
        expect(editor.text()).toBe("```\nx\n```\n$$");
        expect(editor.getCursor()).toEqual({ line: 3, ch: 1 });
    });
});

describe("_maybeAutoCloseDollar", () => {
    function createPlugin(): AutoMathPlugin {
        const plugin = new AutoMathPlugin();
        plugin.settings = { ...DEFAULT_SETTINGS, autoCloseDollar: true };
        (plugin as unknown as { _rules: unknown })._rules = plugin._sanitizeRules(DEFAULT_RULES);
        return plugin;
    }

    it("makes an empty formula for $ and a space, with the cursor between the dollars", () => {
        const editor = new FakeEditor("so $ ", { line: 0, ch: 5 });
        expect(createPlugin()._maybeAutoCloseDollar(editor as never)).toBe(true);
        expect(editor.text()).toBe("so $$");
        expect(editor.getCursor()).toEqual({ line: 0, ch: 4 });
    });

    it("leaves a plain $ and a letter alone", () => {
        const editor = new FakeEditor("so $x", { line: 0, ch: 5 });
        expect(createPlugin()._maybeAutoCloseDollar(editor as never)).toBe(false);
        expect(editor.text()).toBe("so $x");
    });

    it("opens a display block with the cursor on the empty middle line", () => {
        const editor = new FakeEditor("text\n$$ ", { line: 1, ch: 3 });
        expect(createPlugin()._maybeAutoCloseDollar(editor as never)).toBe(true);
        expect(editor.text()).toBe("text\n$$\n\n$$");
        expect(editor.getCursor()).toEqual({ line: 2, ch: 0 });
    });

    it("does not open a second block on the closing $$ line of an open one", () => {
        const editor = new FakeEditor("$$\nx\n$$ ", { line: 2, ch: 3 });
        expect(createPlugin()._maybeAutoCloseDollar(editor as never)).toBe(false);
        expect(editor.text()).toBe("$$\nx\n$$ ");
    });

    it("leaves the line alone for an ordinary letter", () => {
        const editor = new FakeEditor("abc", { line: 0, ch: 3 });
        expect(createPlugin()._maybeAutoCloseDollar(editor as never)).toBe(false);
    });
});
