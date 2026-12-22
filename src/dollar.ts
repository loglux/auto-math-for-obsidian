/**
 * Typing aids for dollar signs, so a formula needs one `$`, not two (the rules are Markulator's):
 *  - `$` and the first character after it close the formula: `$x` becomes `$x$` with the cursor before the new `$`;
 *  - a `$` typed where the formula is already closed by that `$` steps over it instead of adding another;
 *  - `$$` and a space on an otherwise empty line open a display block with the cursor inside it.
 * A price (`$5`), an escaped `\$`, a `$` after a letter or a digit, and a `$` inside a display block stay as typed.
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

/** A character that may not follow the opening `$` of a formula: a space, a digit, `$`, or a closing mark. */
const NOT_A_FIRST_CHARACTER = /[\s\d$.,;:!?)\]}]/;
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
        if (context.displayOpenAbove || line.slice(head.length) !== "$$ " || ch !== line.length) return null;
        return { from: head.length, to: line.length, text: `$$\n${head}\n${head}$$`, cursor: `$$\n${head}`.length };
    }

    // the first character after an opening `$`: the closing `$` follows it
    if (context.inDisplay || ch < 2 || line[ch - 2] !== "$" || NOT_A_FIRST_CHARACTER.test(typed)) return null;
    const before = line[ch - 3];
    if (before !== undefined && GLUED_TO_WORD.test(before)) return null;
    if (inlineOpenAt(line, ch - 2) || hasUnescapedDollar(line.slice(ch))) return null;
    return { from: ch, to: ch, text: "$", cursor: 0 };
}
