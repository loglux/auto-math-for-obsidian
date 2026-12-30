import { describe, expect, it } from "vitest";
import { distance, explain, findFormulas, findProblems, nearCommands, type Judge } from "../src/formula-check";

const KNOWN = new Set(["frac", "sqrt", "alpha", "text", "left", "right", "begin", "end", "sum", "int", "mathscr"]);

/** A judge that gives the messages MathJax gives (read from Obsidian's own drawing of these formulas). */
const judge: Judge = (latex) => {
    let depth = 0;
    for (let i = 0; i < latex.length; i++) {
        if (latex[i] === "\\") i++;
        else if (latex[i] === "{") depth++;
        else if (latex[i] === "}" && --depth < 0) return "Extra close brace or missing open brace";
    }
    if (depth > 0) return "Missing close brace";
    const stack: string[] = [];
    for (const m of latex.matchAll(/\\\\|\\(begin|end)\{([A-Za-z*]+)\}/g)) {
        if (m[1] === "begin") stack.push(m[2]);
        else if (m[1] === "end") {
            const open = stack.pop();
            if (open === undefined) return `Extra \\end{${m[2]}}`;
            if (open !== m[2]) return `\\begin{${open}} ended with \\end{${m[2]}}`;
        }
    }
    if (stack.length) return `Missing \\end{${stack[stack.length - 1]}}`;
    const lefts = (latex.match(/\\left/g) ?? []).length;
    const rights = (latex.match(/\\right/g) ?? []).length;
    if (lefts > rights) return "Extra \\left or missing \\right";
    if (rights > lefts) return "Missing \\left or extra \\right";
    for (const m of latex.matchAll(/\\([A-Za-z]+)/g)) {
        if (!KNOWN.has(m[1]) && !["lcm"].includes(m[1])) return `Undefined control sequence \\${m[1]}`;
    }
    return null;
};
const commands = [...KNOWN];

describe("findFormulas", () => {
    it("finds inline and display formulas with the offsets of their LaTeX", () => {
        const text = "a $x+1$ b\n\n$$\ny=2\n$$\n";
        const found = findFormulas(text);
        expect(found.map((f) => [f.latex, f.display])).toEqual([
            ["x+1", false],
            ["\ny=2\n", true],
        ]);
        for (const f of found) expect(text.slice(f.from, f.to)).toBe(f.latex);
    });

    it("reads $$...$$ on one line, even two in a line", () => {
        const found = findFormulas("$$a$$ and $$b$$");
        expect(found.map((f) => f.latex)).toEqual(["a", "b"]);
        expect(found.every((f) => f.display)).toBe(true);
    });

    it("leaves prices, escaped dollars and a space inside the dollars alone", () => {
        expect(findFormulas("costs $5 and $6")).toEqual([]);
        expect(findFormulas("a \\$x\\$ b")).toEqual([]);
        expect(findFormulas("$ x $")).toEqual([]);
    });

    it("skips fenced code and code spans", () => {
        expect(findFormulas("```\n$x$\n```\nand `$y$` here")).toEqual([]);
        expect(findFormulas("~~~\n$$a$$\n~~~\n$z$").map((f) => f.latex)).toEqual(["z"]);
    });

    it("does not let a block run past a blank line", () => {
        expect(findFormulas("$$\na\n\nb\n$$")).toEqual([]);
    });
});

describe("explain", () => {
    it("is null for a formula that typesets", () => {
        expect(explain("\\frac{a}{b}", false, judge, commands)).toBeNull();
    });

    it("closes open braces", () => {
        const p = explain("\\frac{a}{b", false, judge, commands);
        expect(p?.message).toBe("A { is not closed.");
        expect(p?.fixes).toEqual([{ label: "Close the brace: add }", latex: "\\frac{a}{b}" }]);
        expect(explain("{{a", false, judge, commands)?.fixes[0].latex).toBe("{{a}}");
    });

    it("removes the first extra close brace", () => {
        const p = explain("a}b", false, judge, commands);
        expect(p?.message).toBe("This } closes nothing: there is no { before it.");
        expect(p?.fixes[0].latex).toBe("ab");
    });

    it("offers the right \\end for a mismatch and for a missing one", () => {
        const mismatch = explain("\\begin{aligned}a\\end{align}", true, judge, commands);
        expect(mismatch?.fixes[0].latex).toBe("\\begin{aligned}a\\end{aligned}");
        const missing = explain("\\begin{aligned}\na &= b", true, judge, commands);
        expect(missing?.message).toBe("\\begin{aligned} is never ended.");
        expect(missing?.fixes[0].latex).toBe("\\begin{aligned}\na &= b\n\\end{aligned}");
    });

    it("adds before the trailing line break, so a block keeps its closing $$ on its own line", () => {
        const p = explain("\n\\begin{aligned}\nx &= 1\n", true, judge, commands);
        expect(p?.fixes[0].latex).toBe("\n\\begin{aligned}\nx &= 1\n\\end{aligned}\n");
        expect(explain("\n\\sqrt{a\n", true, (l) => (l.includes("}") ? null : "Missing close brace"), commands)?.fixes[0].latex).toBe("\n\\sqrt{a}\n");
    });

    it("spots a doubled backslash before end", () => {
        const p = explain("\\begin{aligned}a\\\\end{aligned}", true, judge, commands);
        expect(p?.message).toContain("one backslash too many");
        expect(p?.fixes[0].latex).toBe("\\begin{aligned}a\\end{aligned}");
    });

    it("closes a \\left with \\right.", () => {
        expect(explain("\\left( a", false, judge, commands)?.fixes[0].latex).toBe("\\left( a \\right.");
        expect(explain("a \\right)", false, judge, commands)?.fixes).toEqual([]);
    });

    it("suggests the nearest known command for a typo, and only if the formula then typesets", () => {
        const p = explain("\\farc{a}{b}", false, judge, commands);
        expect(p?.message).toBe("\\farc is not a command MathJax knows: a typo?");
        expect(p?.fixes).toEqual([{ label: "Change \\farc to \\frac", latex: "\\frac{a}{b}" }]);
        // a command far from every known one gets the message and no button
        const far = explain("\\zzzzzz", false, judge, commands);
        expect(far?.fixes).toEqual([]);
        expect(far?.message).toBe("\\zzzzzz is not a command MathJax knows.");
    });

    it("never offers a fix that still fails", () => {
        // closing the brace leaves the unknown command: no button
        const p = explain("\\farc{a", false, judge, commands);
        expect(p?.fixes).toEqual([]);
    });
});

describe("findProblems", () => {
    it("lists only the formulas that fail, with their place", () => {
        const text = "ok $\\frac{a}{b}$ bad $\\frac{a$ ok\n\n$$\n\\begin{aligned}x\n$$";
        const found = findProblems(text, judge, commands);
        expect(found.map((f) => f.formula.latex)).toEqual(["\\frac{a", "\n\\begin{aligned}x\n"]);
        expect(text.slice(found[0].formula.from, found[0].formula.to)).toBe("\\frac{a");
    });
});

describe("nearCommands / distance", () => {
    it("counts a swap of neighbours as one step", () => {
        expect(distance("farc", "frac")).toBe(1);
        expect(distance("sqr", "sqrt")).toBe(1);
    });

    it("is stricter for a short name", () => {
        expect(nearCommands("fra", ["frac", "sum"])).toEqual(["frac"]);
        expect(nearCommands("sim", ["sum", "int"])).toEqual(["sum"]);
        expect(nearCommands("xyz", ["sum", "int"])).toEqual([]);
    });
});
