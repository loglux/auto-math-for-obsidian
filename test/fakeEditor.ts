/**
 * Minimal in-memory stand-in for Obsidian's Editor, covering only the
 * methods AutoMathPlugin's expansion logic calls.
 */
export interface Pos {
    line: number;
    ch: number;
}

export class FakeEditor {
    lines: string[];
    private cursor: Pos;

    constructor(text: string, cursor: Pos) {
        this.lines = text.split("\n");
        this.cursor = cursor;
    }

    getLine(n: number): string {
        return this.lines[n] ?? "";
    }

    setLine(n: number, text: string): void {
        this.lines[n] = text;
    }

    lineCount(): number {
        return this.lines.length;
    }

    getCursor(): Pos {
        return this.cursor;
    }

    setCursor(pos: Pos): void {
        const lineLen = this.lines[pos.line]?.length ?? 0;
        this.cursor = { line: pos.line, ch: pos.ch === Infinity ? lineLen : pos.ch };
    }

    replaceRange(text: string, from: Pos, to?: Pos): void {
        const line = this.lines[from.line] ?? "";
        const ch = from.ch === Infinity ? line.length : from.ch;
        const before = line.slice(0, ch);
        const endLine = this.lines[(to ?? from).line] ?? "";
        const endCh = to ? (to.ch === Infinity ? endLine.length : to.ch) : ch;
        const after = endLine.slice(endCh);
        const inserted = (before + text + after).split("\n");
        this.lines.splice(from.line, (to ?? from).line - from.line + 1, ...inserted);
    }

    getValue(): string {
        return this.lines.join("\n");
    }

    somethingSelected(): boolean {
        return false;
    }

    posToOffset(pos: Pos): number {
        let offset = 0;
        for (let i = 0; i < pos.line; i++) offset += (this.lines[i]?.length ?? 0) + 1;
        return offset + pos.ch;
    }

    offsetToPos(offset: number): Pos {
        let rest = offset;
        for (let line = 0; line < this.lines.length; line++) {
            const length = this.lines[line].length;
            if (rest <= length) return { line, ch: rest };
            rest -= length + 1;
        }
        const last = this.lines.length - 1;
        return { line: last, ch: this.lines[last].length };
    }

    text(): string {
        return this.lines.join("\n");
    }
}
