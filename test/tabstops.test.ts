import { describe, expect, it } from "vitest";
import AutoMathPlugin from "../src/plugin";
import { DEFAULT_SETTINGS } from "../src/constants";
import { leaveGroup, nextCell, nextGap, tabTarget } from "../src/tabstops";
import { FakeEditor } from "./fakeEditor";

/** A text with `|` for the cursor, as the text and the cursor offset. */
function at(marked: string): { text: string; cursor: number } {
    const cursor = marked.indexOf("|");
    return { text: marked.slice(0, cursor) + marked.slice(cursor + 1), cursor };
}

describe("nextGap / leaveGroup", () => {
    it("goes to the next empty gap", () => {
        const { text, cursor } = at("\\frac{a|}{}");
        expect(nextGap(text, cursor)).toBe(9);
    });

    it("finds no gap when none is left, and not the one the cursor is in", () => {
        const { text, cursor } = at("\\frac{a}{b|}");
        expect(nextGap(text, cursor)).toBeNull();
        expect(nextGap("\\frac{}{}", 6)).toBe(8);
    });

    it("sees an empty [] as a gap", () => {
        expect(nextGap("\\sqrt[]{}", 0)).toBe(6);
    });

    it("goes out past the closing bracket when no gap is left", () => {
        const { text, cursor } = at("\\frac{a}{b|} + 1");
        expect(leaveGroup(text, cursor)).toBe(11);
        expect(leaveGroup("abc", 1)).toBeNull();
    });
});

describe("nextCell", () => {
    const text = "\\begin{aligned}\na &= b \\\\\n&= c\n\\end{aligned}";

    it("goes to the next cell inside an environment, past the = of an aligned line", () => {
        const first = text.indexOf("\na") + 1;
        const second = nextCell(text, first);
        expect(text.slice(second ?? 0, (second ?? 0) + 1)).toBe("b");
        const third = nextCell(text, second ?? 0);
        expect(third).toBe(text.indexOf("&=", second ?? 0));
    });

    it("walks a matrix cell by cell", () => {
        const matrix = "\\begin{pmatrix}\n1 &  \\\\\n & \n\\end{pmatrix}";
        const second = nextCell(matrix, matrix.indexOf("1") + 1) ?? 0;
        expect(matrix.slice(second - 2, second)).toBe("& ");
        const row = nextCell(matrix, second) ?? 0;
        expect(matrix.slice(row, row + 3)).toBe(" & ");
        const last = nextCell(matrix, row) ?? 0;
        expect(matrix.slice(last, last + 1)).toBe("\n");
    });

    it("is null outside an environment and in the last cell", () => {
        expect(nextCell("a & b", 0)).toBeNull();
        expect(nextCell(text, text.indexOf("c"))).toBeNull();
        expect(nextCell(text, text.length)).toBeNull();
    });
});

describe("tabTarget", () => {
    it("takes the nearer of the next gap and the next cell", () => {
        // in a matrix cell holding a fraction, the fraction's own gap comes before the next cell
        const { text, cursor } = at("\\begin{pmatrix}\n\\frac{|}{} & 2\n\\end{pmatrix}");
        expect(tabTarget(text, cursor)).toBe(text.indexOf("{}", cursor) + 1);
        // with the gap behind it, the next cell is the nearer
        const { text: t2, cursor: c2 } = at("\\begin{pmatrix}\n1| & 2 & \\frac{}{}\n\\end{pmatrix}");
        expect(t2.slice(tabTarget(t2, c2) ?? 0, (tabTarget(t2, c2) ?? 0) + 1)).toBe("2");
    });

    it("leaves the group when there is no gap and no environment", () => {
        const { text, cursor } = at("\\frac{a}{b|} + 1");
        expect(tabTarget(text, cursor)).toBe(11);
    });

    it("is null when there is nowhere to go", () => {
        expect(tabTarget("x + 1", 2)).toBeNull();
    });
});

describe("_tabJump", () => {
    function createPlugin(): AutoMathPlugin {
        const plugin = new AutoMathPlugin();
        plugin.settings = { ...DEFAULT_SETTINGS, tabThroughGaps: true };
        return plugin;
    }

    /** An editor with the text, the cursor at `|`. */
    function editorAt(marked: string): FakeEditor {
        const flat = marked.replace("|", "");
        const editor = new FakeEditor(flat, { line: 0, ch: 0 });
        editor.setCursor(editor.offsetToPos(marked.indexOf("|")));
        return editor;
    }

    it("goes to the next gap of an inline formula", () => {
        const editor = editorAt("so $\\frac{a|}{}$ end");
        expect(createPlugin()._tabJump(editor as never)).toBe(true);
        expect(editor.getCursor()).toEqual({ line: 0, ch: 13 });
    });

    it("leaves the group, then the inline formula, when nothing is left in it", () => {
        const plugin = createPlugin();
        const editor = editorAt("so $\\frac{a}{b|}$ end");
        expect(plugin._tabJump(editor as never)).toBe(true);
        expect(editor.getCursor()).toEqual({ line: 0, ch: 15 }); // out of the brace, before the closing $
        expect(plugin._tabJump(editor as never)).toBe(true);
        expect(editor.getCursor()).toEqual({ line: 0, ch: 16 }); // past the closing $
        expect(plugin._tabJump(editor as never)).toBe(false); // outside: Tab is left alone
    });

    it("walks the cells of a matrix across the lines of a display block", () => {
        const editor = editorAt("$$\n\\begin{pmatrix}\n1| &  \\\\\n & \n\\end{pmatrix}\n$$");
        const plugin = createPlugin();
        expect(plugin._tabJump(editor as never)).toBe(true);
        expect(editor.getCursor()).toEqual({ line: 2, ch: 4 });
        expect(plugin._tabJump(editor as never)).toBe(true);
        expect(editor.getCursor().line).toBe(3);
    });

    it("leaves Tab alone outside formulas and at the end of a block", () => {
        const plugin = createPlugin();
        expect(plugin._tabJump(editorAt("plain| text {}") as never)).toBe(false);
        expect(plugin._tabJump(editorAt("$$\nx + 1|\n$$") as never)).toBe(false);
    });

    it("does not treat a price as a formula", () => {
        expect(createPlugin()._tabJump(editorAt("costs $5| and {}") as never)).toBe(false);
    });
});
