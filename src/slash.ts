/**
 * `//` makes a fraction (the logic is Markulator's formula box): the number, word or bracket group before the two
 * slashes becomes the numerator of `\frac{}{}` and the cursor goes into the denominator; with nothing before them it is
 * an empty fraction with the cursor in the numerator. The functions work on the LaTeX typed so far and a cursor offset,
 * so the tests need no editor.
 */

/** A change of the text: `text` replaces `source[from, to)`, and the cursor goes `cursor` characters into `text`. */
export interface SlashEdit {
    from: number;
    to: number;
    text: string;
    cursor: number;
}

const CLOSERS: Record<string, string> = { ")": "(", "]": "[", "}": "{" };

/** Whether the cursor is inside `\text{...}` (or `\textbf{...}` and the like), which holds words and not mathematics. */
export function insideText(text: string, cursor: number): boolean {
    const before = text.slice(0, cursor);
    const opener = /\\(?:text|textbf|textit|textrm|textsf|texttt|mbox)\{/g;
    for (let found = opener.exec(before); found; found = opener.exec(before)) {
        let depth = 1;
        for (let i = found.index + found[0].length; i < before.length && depth > 0; i++) {
            depth += before[i] === "{" ? 1 : before[i] === "}" ? -1 : 0;
        }
        if (depth > 0) return true;
    }
    return false;
}

/** The start of the bracket group that ends just before `end` (a closing bracket there), or -1 when unbalanced. */
function groupStart(text: string, end: number): number {
    const close = text[end - 1];
    const open = CLOSERS[close];
    let depth = 0;
    for (let i = end - 1; i >= 0; i--) {
        if (text[i] === close) {
            depth++;
        } else if (text[i] === open && --depth === 0) {
            return i;
        }
    }
    return -1;
}

/**
 * Where the operand that ends at `end` begins: a number, a word, a command (`\alpha`), a bracket group, any of them
 * with its `^` and `_` parts. `end` itself when there is none (a line start, an operator, a space).
 */
export function operandStart(text: string, end: number): number {
    let start = end;
    for (;;) {
        const last = text[start - 1];
        if (last === undefined) break;
        let next = start;
        if (last in CLOSERS) {
            next = groupStart(text, start);
            if (next < 0) break;
        } else if (/[A-Za-z0-9.]/.test(last)) {
            while (next > 0 && /[A-Za-z0-9.]/.test(text[next - 1])) next--;
        } else {
            break;
        }
        // a command: the backslash goes with its name (`\sqrt{2}`, `\alpha`)
        if (next > 0 && text[next - 1] === "\\") next--;
        start = next;
        const joint = text[start - 1];
        if (joint === "^" || joint === "_") {
            start--;
            continue;
        }
        // `\sqrt{2}`: the group was taken, the command before it is still to take
        if (start > 0 && /[A-Za-z]/.test(text[start - 1]) && last in CLOSERS) continue;
        break;
    }
    return start;
}

/** `(a+b)` without its outer brackets, as the numerator wants it. */
function unwrap(operand: string): string {
    return operand.startsWith("(") && operand.endsWith(")") && groupStart(operand, operand.length) === 0
        ? operand.slice(1, -1)
        : operand;
}

/**
 * After a `/` was typed (the cursor stands just after it): the fraction that `//` asks for, or null when it asks for
 * none, so the slashes stay as typed. Not inside `\text{...}`, not after a colon (`https://`), not a third slash.
 */
export function slashFraction(text: string, cursor: number): SlashEdit | null {
    if (text[cursor - 1] !== "/" || text[cursor - 2] !== "/" || insideText(text, cursor)) return null;
    if (text[cursor - 3] === ":" || text[cursor - 3] === "/") return null;
    const slashes = cursor - 2;
    const start = operandStart(text, slashes);
    const numerator = unwrap(text.slice(start, slashes));
    const head = `\\frac{${numerator}}{`;
    return {
        from: start,
        to: cursor,
        text: `${head}}`,
        cursor: numerator === "" ? "\\frac{".length : head.length,
    };
}
