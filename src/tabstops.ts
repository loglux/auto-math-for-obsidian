/**
 * Where Tab goes inside a formula (the logic is Markulator's formula box): to the next empty gap `{}` or `[]`, inside
 * an environment (`\begin{pmatrix}`...`\end{...}`) to the next cell, and when neither is left out past the next
 * closing bracket. The functions work on the LaTeX of one formula and a cursor offset in it, so the tests need no
 * editor.
 */

/** The next gap after the cursor: an empty `{}` or `[]`; the cursor goes inside it. Null when there is none. */
export function nextGap(text: string, cursor: number): number | null {
    const pair = /\{\}|\[\]/g;
    pair.lastIndex = cursor;
    const found = pair.exec(text);
    return found ? found.index + 1 : null;
}

/**
 * Tab inside an environment: the next cell, that is the place after the next `&` or `\\` before the environment's
 * end. Null when the cursor is not in an environment or in its last cell.
 */
export function nextCell(text: string, cursor: number): number | null {
    const before = text.slice(0, cursor);
    let depth = 0;
    for (const found of before.matchAll(/\\(begin|end)\{[^}]*\}/g)) {
        depth += found[1] === "begin" ? 1 : -1;
        if (depth < 0) depth = 0;
    }
    if (depth === 0) return null;
    const end = text.indexOf("\\end{", cursor);
    const limit = end < 0 ? text.length : end;
    const separator = /\\\\|&/g;
    separator.lastIndex = cursor;
    const found = separator.exec(text);
    if (!found || found.index >= limit) return null;
    let at = found.index + found[0].length;
    if (found[0] === "\\\\") {
        // a new row: the cursor goes to the start of its line, before the space an empty cell leaves
        return text[at] === "\n" ? at + 1 : at;
    }
    // after `&`: past one space; an aligned line starts its cell with `=`, the cursor goes after it
    if (text[at] === " ") at++;
    if (text[at] === "=") {
        at++;
        if (text[at] === " ") at++;
    }
    return at;
}

/** With no gap left: the cursor goes out past the next closing bracket. Null when there is none. */
export function leaveGroup(text: string, cursor: number): number | null {
    const found = /[}\]]/.exec(text.slice(cursor));
    return found ? cursor + found.index + 1 : null;
}

/** Where Tab takes the cursor: the nearer of the next gap and the next cell, else out of the group; null if nowhere. */
export function tabTarget(text: string, cursor: number): number | null {
    const gap = nextGap(text, cursor);
    const cell = nextCell(text, cursor);
    return (gap !== null && cell !== null ? Math.min(gap, cell) : (gap ?? cell)) ?? leaveGroup(text, cursor);
}
