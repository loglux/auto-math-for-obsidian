import { App, Editor, Modal, Notice, Setting, loadMathJax, renderMath } from "obsidian";
import { findProblems, type FoundProblem, type Judge } from "./formula-check";

/**
 * MathJax is the judge, through the same call Obsidian draws a formula with. A formula that does not parse comes back
 * as an error element; an unknown command does not: it is drawn as plain text, backslash and letters, which no
 * formula that typesets leaves behind.
 */
export async function makeMathJaxJudge(): Promise<Judge> {
    await loadMathJax();
    return (latex, display) => {
        const drawn = renderMath(latex, display);
        const error = drawn.querySelector("mjx-merror");
        if (error) return error.getAttribute("data-mjx-error") ?? error.textContent ?? "Error";
        const unknown = /\\([A-Za-z]+)/.exec(drawn.textContent ?? "");
        return unknown ? `Undefined control sequence \\${unknown[1]}` : null;
    };
}

/** The formulas of the open note that do not typeset: what is wrong, a button for each fix, and a jump to the place. */
export class FormulaCheckModal extends Modal {
    constructor(
        app: App,
        private readonly editor: Editor,
        private readonly judge: Judge,
        private readonly commands: readonly string[],
    ) {
        super(app);
    }

    onOpen(): void {
        this.render();
    }

    private render(): void {
        const { contentEl } = this;
        contentEl.empty();
        new Setting(contentEl).setName("Formula check").setHeading();

        const problems = findProblems(this.editor.getValue(), this.judge, this.commands);
        if (problems.length === 0) {
            contentEl.createEl("p", { text: "Every formula in this note typesets." });
            return;
        }
        contentEl.createEl("p", {
            text: `${problems.length} ${problems.length === 1 ? "formula does" : "formulas do"} not typeset.`,
        });
        for (const found of problems) this.renderProblem(contentEl, found);
    }

    private renderProblem(parent: HTMLElement, { formula, problem }: FoundProblem): void {
        // a block's LaTeX begins with the line break after `$$`: the place shown is where the formula itself starts
        const lead = formula.latex.length - formula.latex.trimStart().length;
        const start = this.editor.offsetToPos(formula.from + lead);
        const shown = formula.latex.trim().replace(/\s+/g, " ");
        const setting = new Setting(parent)
            .setName(problem.message)
            .setDesc(`Line ${start.line + 1}: ${shown.length > 80 ? shown.slice(0, 77) + "..." : shown}`);
        setting.addButton((b) =>
            b.setButtonText("Go to").onClick(() => {
                const to = this.editor.offsetToPos(formula.to);
                this.editor.setSelection(start, to);
                this.editor.scrollIntoView({ from: start, to }, true);
                this.close();
            }),
        );
        for (const fix of problem.fixes) {
            setting.addButton((b) =>
                b.setButtonText(fix.label).onClick(() => {
                    // the note may have changed since the check: the formula must still be where it was
                    if (this.editor.getValue().slice(formula.from, formula.to) !== formula.latex) {
                        new Notice("The note changed since the check: checking again");
                        this.render();
                        return;
                    }
                    this.editor.replaceRange(fix.latex, this.editor.offsetToPos(formula.from), this.editor.offsetToPos(formula.to));
                    this.render();
                }),
            );
        }
    }
}
