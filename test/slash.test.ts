import { describe, expect, it } from "vitest";
import AutoMathPlugin from "../src/plugin";
import { DEFAULT_SETTINGS } from "../src/constants";
import { DEFAULT_RULES } from "../src/rules";
import { insideText, operandStart, slashFraction } from "../src/slash";
import { FakeEditor } from "./fakeEditor";

/** The text after the edit and the cursor in it; the text is given with `|` for the cursor, after the slashes. */
function typed(marked: string): { text: string; cursor: number } | null {
    const cursor = marked.indexOf("|");
    const text = marked.slice(0, cursor) + marked.slice(cursor + 1);
    const edit = slashFraction(text, cursor);
    if (!edit) return null;
    return { text: text.slice(0, edit.from) + edit.text + text.slice(edit.to), cursor: edit.from + edit.cursor };
}

describe("operandStart", () => {
    it("takes a number, a word, a command and a bracket group with its powers", () => {
        expect(operandStart("x+12", 4)).toBe(2);
        expect(operandStart("x+ab", 4)).toBe(2);
        expect(operandStart("x+\\alpha", 8)).toBe(2);
        expect(operandStart("x+(a+b)", 7)).toBe(2);
        expect(operandStart("x+y^2", 5)).toBe(2);
        expect(operandStart("x+\\sqrt{2}", 10)).toBe(2);
    });

    it("is the end itself when there is no operand", () => {
        expect(operandStart("x+", 2)).toBe(2);
        expect(operandStart("x + ", 4)).toBe(4);
        expect(operandStart("", 0)).toBe(0);
    });
});

describe("slashFraction", () => {
    it("makes the operand before // the numerator, the cursor in the denominator", () => {
        expect(typed("x+12//|")).toEqual({ text: "x+\\frac{12}{}", cursor: 12 });
        expect(typed("\\alpha//|")).toEqual({ text: "\\frac{\\alpha}{}", cursor: 14 });
    });

    it("takes a bracket group without its outer brackets", () => {
        expect(typed("(a+b)//|")).toEqual({ text: "\\frac{a+b}{}", cursor: 11 });
        // inner brackets stay
        expect(typed("((a)+b)//|")?.text).toBe("\\frac{(a)+b}{}");
    });

    it("makes an empty fraction with the cursor in the numerator when nothing stands before it", () => {
        expect(typed("x = //|")).toEqual({ text: "x = \\frac{}{}", cursor: 10 });
    });

    it("keeps the text after the cursor", () => {
        expect(typed("3//| + y")?.text).toBe("\\frac{3}{} + y");
    });

    it("leaves one slash, a third slash, a URL and words in \\text{} alone", () => {
        expect(typed("a/|")).toBeNull();
        expect(typed("a///|")).toBeNull();
        expect(typed("https://|")).toBeNull();
        expect(typed("\\text{a//|")).toBeNull();
    });
});

describe("insideText", () => {
    it("is true inside \\text{...} and the like, false after it closes", () => {
        expect(insideText("\\text{ab", 8)).toBe(true);
        expect(insideText("\\textbf{ab", 10)).toBe(true);
        expect(insideText("\\text{a{b}c", 11)).toBe(true);
        expect(insideText("\\text{ab} + 1", 13)).toBe(false);
        expect(insideText("\\frac{a", 7)).toBe(false);
        expect(insideText("\\mathrm{d", 9)).toBe(false);
    });
});

describe("_maybeSlashFraction", () => {
    function createPlugin(): AutoMathPlugin {
        const plugin = new AutoMathPlugin();
        plugin.settings = { ...DEFAULT_SETTINGS, slashFraction: true };
        (plugin as unknown as { _rules: unknown })._rules = plugin._sanitizeRules(DEFAULT_RULES);
        return plugin;
    }

    function editorAt(marked: string): FakeEditor {
        const editor = new FakeEditor(marked.replace("|", ""), { line: 0, ch: 0 });
        editor.setCursor(editor.offsetToPos(marked.indexOf("|")));
        return editor;
    }

    it("works in a formula that is still unclosed", () => {
        const editor = editorAt("so $a+12//|");
        expect(createPlugin()._maybeSlashFraction(editor as never)).toBe(true);
        expect(editor.text()).toBe("so $a+\\frac{12}{}");
        expect(editor.getCursor()).toEqual({ line: 0, ch: 16 });
    });

    it("works in a closed inline formula and keeps the closing $", () => {
        const editor = editorAt("$(a+b)//|$ end");
        expect(createPlugin()._maybeSlashFraction(editor as never)).toBe(true);
        expect(editor.text()).toBe("$\\frac{a+b}{}$ end");
    });

    it("works in the lines of a display block", () => {
        const editor = new FakeEditor("$$\nx = 2//", { line: 1, ch: 0 });
        editor.setCursor({ line: 1, ch: 7 });
        expect(createPlugin()._maybeSlashFraction(editor as never)).toBe(true);
        expect(editor.text()).toBe("$$\nx = \\frac{2}{}");
    });

    it("leaves URLs and text outside formulas alone", () => {
        const plugin = createPlugin();
        expect(plugin._maybeSlashFraction(editorAt("see https://|") as never)).toBe(false);
        expect(plugin._maybeSlashFraction(editorAt("a//|") as never)).toBe(false);
        // a price is not the start of a formula
        expect(plugin._maybeSlashFraction(editorAt("costs $5 or 6//|") as never)).toBe(false);
    });

    it("does nothing inside \\text{} of a formula", () => {
        expect(createPlugin()._maybeSlashFraction(editorAt("$\\text{a//|") as never)).toBe(false);
    });
});

describe("_maybeExpand / inside \\text{}", () => {
    function createPlugin(): AutoMathPlugin {
        const plugin = new AutoMathPlugin();
        plugin.settings = { ...DEFAULT_SETTINGS };
        (plugin as unknown as { _rules: unknown })._rules = plugin._sanitizeRules(DEFAULT_RULES);
        return plugin;
    }

    it("does not expand a trigger typed inside \\text{...}", () => {
        const editor = new FakeEditor("$\\text{the \\frac", { line: 0, ch: 16 });
        createPlugin()._maybeExpand(editor as never);
        expect(editor.text()).toBe("$\\text{the \\frac");
    });

    it("still expands after the \\text{...} is closed", () => {
        const editor = new FakeEditor("$\\text{the} \\frac", { line: 0, ch: 17 });
        createPlugin()._maybeExpand(editor as never);
        expect(editor.text()).toBe("$\\text{the} \\frac{}{}");
    });

    it("still expands the \\text trigger itself", () => {
        const editor = new FakeEditor("$\\text", { line: 0, ch: 6 });
        createPlugin()._maybeExpand(editor as never);
        expect(editor.text()).toBe("$\\text{}");
    });
});
