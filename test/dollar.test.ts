import { describe, expect, it } from "vitest";
import AutoMathPlugin from "../src/plugin";
import { DEFAULT_SETTINGS } from "../src/constants";
import { DEFAULT_RULES } from "../src/rules";
import { dollarEdit, inlineOpenAt } from "../src/dollar";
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

describe("dollarEdit / closing the formula", () => {
    it("closes $x with a second $ and keeps the cursor before it", () => {
        expect(apply("$x")).toEqual({ text: "$x$", cursor: 2 });
    });

    it("closes a formula that starts after text and before text", () => {
        expect(apply("so $y", " follows")).toEqual({ text: "so $y$ follows", cursor: 5 });
    });

    it("works for a command start and a non-Latin letter", () => {
        expect(apply("$\\")?.text).toBe("$\\$");
        expect(apply("$ж")?.text).toBe("$ж$");
    });

    it("leaves a price and a space after $ as typed", () => {
        expect(apply("costs $5")).toBeNull();
        expect(apply("costs $ ")).toBeNull();
    });

    it("leaves $$, an escaped \\$ and a $ glued to a word as typed", () => {
        expect(apply("$$x")).toBeNull();
        expect(apply("\\$x")).toBeNull();
        expect(apply("US$y")).toBeNull();
        expect(apply("5$y")).toBeNull();
    });

    it("does nothing when another $ follows on the line (the pairing would break)", () => {
        expect(apply("a $x", " and $y$")).toBeNull();
    });

    it("does nothing when the $ before is a closing one", () => {
        expect(apply("$a$ and $b$c")).toBeNull();
    });

    it("does nothing inside a display block", () => {
        expect(apply("$x", "", { inDisplay: true, displayOpenAbove: true })).toBeNull();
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

describe("_maybeAutoCloseDollar", () => {
    function createPlugin(): AutoMathPlugin {
        const plugin = new AutoMathPlugin();
        plugin.settings = { ...DEFAULT_SETTINGS, autoCloseDollar: true };
        (plugin as unknown as { _rules: unknown })._rules = plugin._sanitizeRules(DEFAULT_RULES);
        return plugin;
    }

    it("closes the formula and places the cursor before the closing $", () => {
        const editor = new FakeEditor("$x", { line: 0, ch: 2 });
        expect(createPlugin()._maybeAutoCloseDollar(editor as never)).toBe(true);
        expect(editor.text()).toBe("$x$");
        expect(editor.getCursor()).toEqual({ line: 0, ch: 2 });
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
