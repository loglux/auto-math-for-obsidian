/**
 * Formulas that do not typeset, found in a note, explained, and where the fix is clear, with the fix (the idea is
 * Markulator's formula check). The judge of what is wrong is MathJax, passed in as a function, so a message is never
 * a guess and a fix is offered only if the formula typesets with it: a button never leads to another error. This file
 * has no Obsidian imports, so the tests need no app.
 */

/** The reason a formula does not typeset, or null when it does. */
export type Judge = (latex: string, display: boolean) => string | null;

export interface Formula {
    /** The LaTeX between the dollars. */
    latex: string;
    display: boolean;
    /** Where `latex` starts and ends in the text (offsets). */
    from: number;
    to: number;
}

export interface FormulaFix {
    label: string;
    /** The whole formula after the fix. */
    latex: string;
}

export interface FormulaProblem {
    /** One sentence for the author: what is wrong. */
    message: string;
    fixes: FormulaFix[];
}

export interface FoundProblem {
    formula: Formula;
    problem: FormulaProblem;
}

const LONGEST_DISPLAY = 4000;

/**
 * The formulas of a note: `$...$` in a line and `$$...$$` (one line or several). Pandoc's rules, which Obsidian follows
 * for the inline ones: no space after the opening `$` or before the closing one, no digit right after the closing
 * one, no line break inside. A block stops at a blank line. Code (fenced or in backticks) and `\$` are skipped.
 */
export function findFormulas(text: string): Formula[] {
    const found: Formula[] = [];
    const length = text.length;
    let fence: string | null = null;
    let i = 0;
    while (i < length) {
        if (i === 0 || text[i - 1] === "\n") {
            const lineEnd = text.indexOf("\n", i) < 0 ? length : text.indexOf("\n", i);
            const mark = /^[ \t]*(`{3,}|~{3,})/.exec(text.slice(i, lineEnd))?.[1];
            if (fence) {
                if (mark && mark[0] === fence[0] && mark.length >= fence.length) fence = null;
                i = lineEnd + 1;
                continue;
            }
            if (mark) {
                fence = mark;
                i = lineEnd + 1;
                continue;
            }
        }
        const c = text[i];
        if (c === "\\" && text[i + 1] !== "\n") {
            i += 2;
        } else if (c === "`") {
            let run = 1;
            while (text[i + run] === "`") run++;
            i = endOfCodeSpan(text, i + run, run) ?? i + run;
        } else if (c === "$" && text[i + 1] === "$") {
            const formula = readDisplay(text, i);
            if (formula) {
                found.push(formula);
                i = formula.to + 2;
            } else {
                i += 2;
            }
        } else if (c === "$") {
            const formula = readInline(text, i);
            if (formula) {
                found.push(formula);
                i = formula.to + 1;
            } else {
                i++;
            }
        } else {
            i++;
        }
    }
    return found;
}

/** Past the backtick run of exactly `run` characters that closes a code span begun before `from`, or null if none. */
function endOfCodeSpan(text: string, from: number, run: number): number | null {
    for (let k = from; k < text.length; k++) {
        if (text[k] !== "`") continue;
        let size = 1;
        while (text[k + size] === "`") size++;
        if (size === run) return k + size;
        k += size - 1;
    }
    return null;
}

function readDisplay(text: string, at: number): Formula | null {
    const start = at + 2;
    for (let k = start; k < text.length && k - start < LONGEST_DISPLAY; k++) {
        if (text[k] === "\\") {
            k++;
        } else if (text[k] === "$" && text[k + 1] === "$") {
            const latex = text.slice(start, k);
            return latex.trim() === "" ? null : { latex, display: true, from: start, to: k };
        } else if (text[k] === "\n" && /^[ \t]*\n/.test(text.slice(k + 1))) {
            return null;
        }
    }
    return null;
}

function readInline(text: string, at: number): Formula | null {
    const start = at + 1;
    if (start >= text.length || /\s/.test(text[start])) return null;
    for (let k = start; k < text.length; k++) {
        const c = text[k];
        if (c === "\n") return null;
        if (c === "\\") {
            k++;
        } else if (c === "$" && !/\s/.test(text[k - 1]) && !/\d/.test(text[k + 1] ?? "")) {
            return k === start ? null : { latex: text.slice(start, k), display: false, from: start, to: k };
        }
    }
    return null;
}

/** Commands that are used often, to compare a misspelt one with (together with the triggers of the rules). */
export const COMMON_COMMANDS = [
    "frac", "dfrac", "tfrac", "sqrt", "text", "left", "right", "begin", "end", "sum", "prod", "int", "lim", "infty",
    "cdot", "times", "binom", "overline", "underline", "mathrm", "mathbf", "mathbb", "mathcal", "mathit", "operatorname",
    "quad", "qquad", "ldots", "cdots", "leq", "geq", "neq", "approx", "pm", "to", "rightarrow", "Rightarrow", "alpha",
    "beta", "gamma", "delta", "theta", "lambda", "mu", "pi", "sigma", "omega", "Delta", "Sigma", "Omega", "sin", "cos",
    "tan", "log", "ln", "exp", "max", "min", "vec", "hat", "bar", "tilde", "partial", "nabla", "forall", "exists", "in",
    "subset", "cup", "cap", "equiv", "sim", "angle", "perp", "parallel", "circ", "displaystyle", "boxed", "cancel",
];

/** Edit distance where swapping two neighbours counts as one step (`farc` and `frac`). */
export function distance(a: string, b: string): number {
    const d: number[][] = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array<number>(b.length).fill(0)]);
    for (let j = 1; j <= b.length; j++) d[0][j] = j;
    for (let i = 1; i <= a.length; i++) {
        for (let j = 1; j <= b.length; j++) {
            const cost = a[i - 1] === b[j - 1] ? 0 : 1;
            d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
            if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
                d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
            }
        }
    }
    return d[a.length][b.length];
}

/** The known commands nearest to a misspelt one: one step away for a short name, two for a longer; at most two. */
export function nearCommands(name: string, known: readonly string[]): string[] {
    const limit = name.length <= 4 ? 1 : 2;
    let best = limit + 1;
    let near: string[] = [];
    for (const candidate of known) {
        if (candidate === name || Math.abs(candidate.length - name.length) > limit) continue;
        const steps = distance(name, candidate);
        if (steps < best) {
            best = steps;
            near = [candidate];
        } else if (steps === best && steps <= limit) {
            near.push(candidate);
        }
    }
    return near.slice(0, 2);
}

/** How many `{` are still open at the end (a `\{` is a brace to show, not a group). */
function openBraces(latex: string): number {
    let depth = 0;
    for (let i = 0; i < latex.length; i++) {
        const c = latex[i];
        if (c === "\\") i++;
        else if (c === "{") depth++;
        else if (c === "}" && depth > 0) depth--;
    }
    return depth;
}

/** Where the first `}` that closes nothing stands, or -1. */
function extraCloseBrace(latex: string): number {
    let depth = 0;
    for (let i = 0; i < latex.length; i++) {
        const c = latex[i];
        if (c === "\\") i++;
        else if (c === "{") depth++;
        else if (c === "}") {
            if (depth === 0) return i;
            depth--;
        }
    }
    return -1;
}

/** The environments begun and not ended, the innermost last. */
function openEnvironments(latex: string): string[] {
    const stack: string[] = [];
    // `\\` is matched first, so the `\end{...}` in `\\end{...}` (a line break and the word "end") is not a command
    for (const m of latex.matchAll(/\\\\|\\(begin|end)\{([A-Za-z*]+)\}/g)) {
        if (m[1] === undefined) continue;
        if (m[1] === "begin") stack.push(m[2]);
        else if (stack[stack.length - 1] === m[2]) stack.pop();
    }
    return stack;
}

/** `latex` with `addition` put before its trailing whitespace (a block's last line break stays before the `$$`). */
function addBeforeTrailing(latex: string, addition: string): string {
    const body = latex.trimEnd();
    return body + addition + latex.slice(body.length);
}

/** The problem with a formula that does not typeset, from the judge's message; null if the formula typesets. */
export function explain(
    latex: string,
    display: boolean,
    judge: Judge,
    commands: readonly string[] = COMMON_COMMANDS,
): FormulaProblem | null {
    const error = judge(latex, display);
    if (error === null) return null;
    const fixes: FormulaFix[] = [];
    const offer = (label: string, fixed: string) => {
        if (fixed !== latex && judge(fixed, display) === null && !fixes.some((fix) => fix.latex === fixed)) {
            fixes.push({ label, latex: fixed });
        }
    };
    const problem = (message: string): FormulaProblem => ({ message, fixes });

    const unknown = /^Undefined control sequence \\([A-Za-z]+)/.exec(error);
    if (unknown) {
        const name = unknown[1];
        for (const near of nearCommands(name, commands)) {
            offer(`Change \\${name} to \\${near}`, latex.replace(new RegExp(`\\\\${name}(?![A-Za-z])`, "g"), `\\${near}`));
        }
        return problem(`\\${name} is not a command MathJax knows${fixes.length > 0 ? ": a typo?" : "."}`);
    }
    if (/^Missing close brace/.test(error)) {
        const open = openBraces(latex);
        if (open > 0) {
            offer(open === 1 ? "Close the brace: add }" : `Close the ${open} braces: add ${"}".repeat(open)}`, addBeforeTrailing(latex, "}".repeat(open)));
        }
        return problem(`A { is not closed${open > 1 ? ` (${open} of them)` : ""}.`);
    }
    if (/^Extra close brace/.test(error)) {
        const at = extraCloseBrace(latex);
        if (at >= 0) offer("Remove the extra }", latex.slice(0, at) + latex.slice(at + 1));
        return problem("This } closes nothing: there is no { before it.");
    }
    const ended = /^\\begin\{([^}]+)\} ended with \\end\{([^}]+)\}/.exec(error);
    if (ended) {
        offer(`Change \\end{${ended[2]}} to \\end{${ended[1]}}`, latex.replace(`\\end{${ended[2]}}`, `\\end{${ended[1]}}`));
        return problem(`\\begin{${ended[1]}} is ended by \\end{${ended[2]}}: they have to be the same.`);
    }
    const missingEnd = /^Missing \\end\{([^}]+)\}/.exec(error);
    if (missingEnd) {
        const env = openEnvironments(latex).pop() ?? missingEnd[1];
        // `\\end{aligned}` for `\end{aligned}`: a line break and the word "end", so the environment is never ended
        const doubled = `\\\\end{${env}}`;
        const where = latex.lastIndexOf(doubled);
        if (where >= 0 && latex[where - 1] !== "\\") {
            offer(`Change \\\\end{${env}} to \\end{${env}}`, latex.slice(0, where) + latex.slice(where + 1));
            return problem(`\\begin{${env}} is never ended: \\\\end{${env}} has one backslash too many (\\\\ starts a new line).`);
        }
        offer(`Close it: add \\end{${env}}`, addBeforeTrailing(latex, `\n\\end{${env}}`));
        return problem(`\\begin{${env}} is never ended.`);
    }
    if (/^Extra \\left or missing \\right/.test(error)) {
        offer("Close it with \\right.", addBeforeTrailing(latex, " \\right."));
        return problem("A \\left has no \\right to close it.");
    }
    if (/^Missing \\left or extra \\right/.test(error)) {
        return problem("A \\right has no \\left before it.");
    }
    if (/^Double (exponent|subscript)/.test(error)) {
        return problem("Two exponents (or two subscripts) on one thing: put one of them in braces, like x^{2^3}.");
    }
    if (/^Misplaced &/.test(error)) {
        return problem("A & belongs in a matrix or an aligned block; outside one it has no meaning.");
    }
    if (/^Misplaced \\(hline|hdashline)/.test(error)) {
        return problem("A \\hline draws a rule in a table: it is allowed only inside \\begin{array}...\\end{array}.");
    }
    const missingArgument = /^Missing argument for (\\[A-Za-z]+)/.exec(error);
    if (missingArgument) {
        return problem(`${missingArgument[1]} is missing its argument: something in {...} has to follow it.`);
    }
    return problem(`${error}.`);
}

/** Every formula of the text that does not typeset, with what is wrong and the fixes. */
export function findProblems(text: string, judge: Judge, commands?: readonly string[]): FoundProblem[] {
    const found: FoundProblem[] = [];
    for (const formula of findFormulas(text)) {
        const problem = explain(formula.latex, formula.display, judge, commands);
        if (problem) found.push({ formula, problem });
    }
    return found;
}
