/**
 * Typing aids for dollar signs, so a formula needs one `$`, not two. Only explicit gestures open a formula, so that a
 * plain `$` followed by anything (a price `$5`, `$HOME`, `$x` in a note about money) stays as typed:
 *  - `$` and a space make an empty formula `$|$` (the space is the gesture and is not typed): a `$` before a space can
 *    open nothing, so this meaning conflicts with no other use, and it works for any content, numbers included;
 *  - a `$` typed where the formula is already closed by that `$` steps over it instead of adding another;
 *  - `$$` and a space on an otherwise empty line open a display block with the cursor inside it.
 * (Typing `$` over selected text already wraps it in Obsidian itself, so nothing is done for that.)
 * A price (`$5`), an escaped `\$`, a `$` after a letter or a digit, a `$` inside a display block, and anything in code
 * (a shell prompt `$ ls`, `$HOME`) stay as typed.
 * The functions work on one line of text and a cursor, so the tests need no editor.
 */

/** A change of one line: `text` replaces `line[from, to)`, and the cursor goes `cursor` characters into `text`. */
export interface DollarEdit {
    from: number;
    to: number;
    text: string;
    cursor: number;
}

export interface DollarContext {
    /** The cursor is inside a `$$ ... $$` block: a `$` there is not the start of an inline formula. */
    inDisplay: boolean;
    /** A `$$` line above has no closing `$$` yet, so a new `$$` line would close it, not open one. */
    displayOpenAbove: boolean;
}

/** A character right before the opening `$` that makes it part of a word or a price (`US$y`, `5$`). */
const GLUED_TO_WORD = /[\\$\p{L}\p{N}]/u;

/**
 * Where the `$` of an inline formula that is still open at `end` stands, or null (counting the `$` characters before
 * `end`; `$$` and `\$` are not).
 */
export function openInlineStart(line: string, end: number): number | null {
    let open: number | null = null;
    for (let i = 0; i < end; i++) {
        const c = line[i];
        if (c === "\\") {
            i++;
        } else if (c === "$") {
            if (line[i + 1] === "$" && i + 1 < end) {
                i++;
            } else {
                open = open === null ? i : null;
            }
        }
    }
    return open;
}

/** Whether an inline `$` formula is still open at `end`. */
export function inlineOpenAt(line: string, end: number): boolean {
    return openInlineStart(line, end) !== null;
}

/** Whether `text` holds a `$` that is not escaped. */
function hasUnescapedDollar(text: string): boolean {
    for (let i = 0; i < text.length; i++) {
        if (text[i] === "\\") {
            i++;
        } else if (text[i] === "$") {
            return true;
        }
    }
    return false;
}

/**
 * The change that the character just typed (it is `line[ch - 1]`, the cursor stands at `ch`) asks for, or null when
 * the line is to stay as it is.
 */
export function dollarEdit(line: string, ch: number, context: DollarContext): DollarEdit | null {
    if (ch < 1 || ch > line.length) return null;
    const typed = line[ch - 1];

    if (typed === "$") {
        // the typed `$` lands on a `$` that closes the formula: step over that one, keep a single `$`
        if (line[ch] === "$" && line[ch - 2] !== "$" && line[ch - 2] !== "\\" && inlineOpenAt(line, ch - 1)) {
            return { from: ch - 1, to: ch + 1, text: "$", cursor: 1 };
        }
        return null;
    }

    if (typed === " ") {
        const head = /^[\s>]*/.exec(line)?.[0] ?? "";
        if (!context.displayOpenAbove && line.slice(head.length) === "$$ " && ch === line.length) {
            return { from: head.length, to: line.length, text: `$$\n${head}\n${head}$$`, cursor: `$$\n${head}`.length };
        }
        // `$` and a space: an empty formula with the cursor inside; the space is used up by the gesture
        if (context.inDisplay || ch < 2 || line[ch - 2] !== "$") return null;
        const glued = line[ch - 3];
        if (glued !== undefined && GLUED_TO_WORD.test(glued)) return null;
        if (inlineOpenAt(line, ch - 2) || hasUnescapedDollar(line.slice(ch))) return null;
        return { from: ch - 2, to: ch, text: "$$", cursor: 1 };
    }

    return null;
}

const FENCE = /^[ \t>]*(`{3,}|~{3,})/;

/**
 * Whether the position (`line`, `ch`) is in code: inside a fenced block (the lines above and the fence line itself) or
 * inside a code span in backticks on its own line. A formula must never be made there.
 */
export function insideCode(getLine: (n: number) => string, line: number, ch: number): boolean {
    let fence: string | null = null;
    for (let i = 0; i <= line; i++) {
        const mark = FENCE.exec(getLine(i))?.[1];
        if (fence) {
            if (mark && mark[0] === fence[0] && mark.length >= fence.length) fence = null;
            else if (i === line) return true;
        } else if (mark) {
            fence = mark;
            if (i === line) return true;
        }
    }
    if (fence) return true;
    const text = getLine(line).slice(0, ch);
    let open = 0;
    for (let i = 0; i < text.length; i++) {
        if (text[i] !== "`") continue;
        let size = 1;
        while (text[i + size] === "`") size++;
        if (open === 0) open = size;
        else if (open === size) open = 0;
        i += size - 1;
    }
    return open > 0;
}
