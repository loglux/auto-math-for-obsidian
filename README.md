## 📐 Auto Math for Obsidian

✍️ **Write equations at the speed of thought — automatic LaTeX snippet expansion for Obsidian.**

Auto Math automatically expands LaTeX-style math snippets while you type in Obsidian.  
It's like a mini _LaTeX auto-completion engine_ — lightweight, fast, and entirely local.

---

### ✨ Features

- 🔹 **Instant snippet expansion** – type `\frac`, `\sqrt`, `\sum`, etc., and get ready-to-edit templates.

- 🔹 **Smart Limits** – optional context‑aware behaviour for ∫ (disabled by default):
    - `$…$` → compact form (`\int_{}^{}`)
    - `$$…$$` → display form with limits (`\int\limits_{}^{}`)

- 🔹 **Expand on space** – optional: expand a trigger on space, so longer commands like `\textbf` can be typed (disabled by default).

- 🔹 **Auto-close dollars** – optional: type `$` and a space to get an empty formula `$|$` with the cursor inside (it works for any content, numbers included, and a plain `$5` or `$HOME` is never touched); `$$` and a space on an empty line opens a display block (on in a new install; if you updated, switch it on in Settings).

- 🔹 **Slash makes a fraction** – optional: inside a formula, `(a+b)//` becomes `\frac{a+b}{}` with the cursor in the denominator; with nothing before the slashes you get an empty fraction (on in a new install; if you updated, switch it on in Settings).

- 🔹 **Tab through gaps** – optional: inside a formula, Tab jumps to the next empty `{}` or `[]`, the next cell of a matrix or `align` block, and then out of the bracket and the formula (on in a new install; if you updated, switch it on in Settings).

- 🔹 **Formula check** – the command *Check formulas in note* lists the formulas that do not typeset, says what is wrong (an unclosed `{`, a stray `}`, a `\begin` without `\end`, a misspelt command) and offers a one-click fix only when the formula typesets with it.

- 🔹 **No expansion inside `\text{...}`** – triggers typed in the words of a `\text{}` are left as typed, so a word like `\max` or `__` there is not turned into math.

- 🔹 **Multiline templates** – environments like `\align` expand across multiple lines with proper formatting.

- 🔹 **Custom rule file** – your additions and overrides live in `.obsidian/plugins/auto-math/rules.json` (user-editable), layered on top of the built-in pack — you only need to list what you've changed, not the whole pack.

- 🔹 **Live reload** – changes in the rules file are applied immediately, no restart required.

- 🔹 **Built-in math pack** – includes 48 essential LaTeX commands.

- 🔹 **Custom Rules Editor** – edit triggers and expansions directly inside Obsidian settings.

- 🔹 **Toggle anytime** – quickly enable or disable with the ribbon icon or command palette.

---

### 🧭 Using the typing aids and the formula check

The three typing aids are on in a new install. If you updated from an older version they stay off until you switch them
on in **Settings → Auto Math → Formula typing aids** (so that nothing changes under your hands). The formula check is a
command and needs no setting. Nothing here changes how the built-in snippets (`\frac`, `\sqrt`, ...) work.

#### Start a formula with one `$`  (setting: *Auto-close dollars*)

| You type | You get |
|---|---|
| `$` and a space | `$\|$` - an empty formula, the cursor between the dollars (the space is not typed) |
| `$` and a space, then `32.3` | `$32.3$` - works for any content, numbers included |
| `$` at the end of the formula | the cursor steps over the closing `$` and you carry on with text |
| `$$` and a space on an empty line | a display block: `$$`, an empty line with the cursor, `$$` |

Only these gestures open a formula. A plain `$` followed by a letter or a digit - a price such as `$5`, or `$HOME` - is
left exactly as you typed it. Nothing happens inside code blocks and code spans, after `\`, after a letter or digit
(`US$`), or inside a `$$` block. (Selecting text and typing `$` wraps it in a formula; that is Obsidian's own behaviour.)

#### Move through a template with Tab  (setting: *Tab through gaps*)

Templates leave empty gaps. Inside a formula, press Tab to jump to the next one:

1. Type `\frac` - you get `\frac{}{}` with the cursor in the numerator. Type the numerator.
2. Tab - the cursor jumps into the denominator. Type it.
3. Tab again - out of the bracket; once more - out of an inline `$...$`, ready for text.

In `\pmatrix`, `\align`, `\cases` and other environments Tab walks the cells: after each `&` and onto the next row
after `\\`. Elsewhere, with text selected, with Shift, or while a suggestion list is open, Tab does what it always did.
On-screen keyboards have no Tab key; this is for a physical keyboard.

#### Fractions with `//`  (setting: *Slash makes a fraction*)

Inside a formula type the numerator and then two slashes:

| You type | You get |
|---|---|
| `x+12//` | `x+\frac{12}{}` |
| `(a+b)//` | `\frac{a+b}{}` |
| `\alpha//` | `\frac{\alpha}{}` |
| `//` with nothing before it | `\frac{}{}` with the cursor in the numerator |

The cursor lands in the denominator. It works while the formula is still open (you have not typed the closing `$`).
URLs (`https://`) and the words inside `\text{...}` are left alone.

#### Find broken formulas  (command: *Check formulas in note*)

1. Open a note and run **Auto Math: Check formulas in note** from the command palette (Ctrl/Cmd+P).
2. A window lists every formula that does not typeset: the line, a plain explanation and, where the fix is clear, a button.
3. Press the button to apply the fix (the list updates), or *Go to* to select the formula in the note.

It finds, for example, an unclosed `{` (fix: add `}`), a stray `}` (fix: remove it), a `\begin{aligned}` without
`\end{aligned}` (fix: add it), a `\begin` ended by a different `\end` (fix: make them match), a `\left` without `\right`
(fix: `\right.`) and a misspelt command such as `\farc` (fix: `\frac`). A fix is offered only if the formula typesets
with it. Other errors (a misplaced `&`, a double exponent, a missing argument) are explained without a button. Code blocks
are skipped.

#### Also good to know

- **Words inside `\text{...}`** are never turned into mathematics: triggers do not expand there.
- **On an Android keyboard that suggests words** the plugin makes the keyboard start the word over after a template is
  inserted, so `\frac` and then `x` gives `\frac{x}{}`.

---

### 🆚 How Auto Math Differs from Other Plugins

There are several LaTeX-related plugins available for Obsidian. Here's how Auto Math compares:

| Feature | Auto Math | Latex Suite | Quick LaTeX | Completr |
|---------|-----------|-------------|-------------|----------|
| **Approach** | Instant trigger expansion | Snippets + shortcuts | Auto-completion menu | General autocomplete |
| **Triggers** | Standard LaTeX commands | Custom shortcuts | Mixed | Various |
| **Learning curve** | Minimal | Steeper | Moderate | Moderate |
| **Configuration** | Simple JSON file | Complex config | Settings UI | Multiple sources |
| **Focus** | Math snippets only | Full LaTeX workflow | LaTeX shortcuts | All text types |
| **Popup menus** | None | Optional | Yes | Yes |

#### Why choose Auto Math?

1. **No new shortcuts to learn** — Triggers are standard LaTeX commands (`\frac`, `\sqrt`, `\int`). If you know LaTeX, you already know how to use Auto Math. Perfect for beginners learning LaTeX.

2. **Simplicity** — Does one thing well: expand triggers instantly. No menus, no popups, no complex configuration.

3. **Predictability** — Every trigger expands exactly the same way, every time. No magic, no surprises.

4. **Flexibility** — All rules are stored in a simple JSON file. Edit it directly or use the built-in settings editor.

5. **Lightweight** — Zero dependencies, minimal footprint, works entirely offline.

**Best for:** Users who want fast, predictable LaTeX snippet expansion without learning new shortcuts or dealing with complex configuration.

For detailed documentation, tutorials, and examples, visit the **[Auto Math Wiki](https://github.com/loglux/auto-math-for-obsidian/wiki)**.

---

### 🧮 Default Rule Pack

Auto Math v0.2.9 comes preloaded with 48 essential triggers:

#### Basic Commands

|Trigger|Expands to|
|---|---|
|`\frac`|`\frac{}{}`|
|`\dfrac`|`\dfrac{}{}`|
|`\tfrac`|`\tfrac{}{}`|
|`\cfrac`|`\cfrac{}{}`|
|`\binom`|`\binom{}{}`|
|`\dbinom`|`\dbinom{}{}`|
|`\tbinom`|`\tbinom{}{}`|
|`\text`|`\text{}`|
|`\sqrt`|`\sqrt{}`|
|`\root`|`\sqrt[]{}`|
|`\pow`|`{}^{}`|
|`\abs`|`\left\|{}\right\|`|
|`\norm`|`\left\\|{}\right\\|`|
|`\paren`|`\left({}\right)`|
|`\brack`|`\left[{}\right]`|
|`\brace`|`\left\{{}\right\}`|
|`\vec`|`\vec{}`|
|`\hat`|`\hat{}`|
|`\bar`|`\bar{}`|
|`\overline`|`\overline{}`|
|`\underline`|`\underline{}`|
|`\substack`|`\substack{}`|
|`^^`|`^{}`|
|`__`|`_{}`|

#### Sums, Integrals & Limits

|Trigger|Expands to|
|---|---|
|`\sum`|`\sum_{}^{}`|
|`\int`|`\int_{}^{}`|
|`\lim_`|`\lim_{}`|
|`\limsup`|`\limsup_{}`|
|`\liminf`|`\liminf_{}`|
|`\max`|`\max_{}`|
|`\min`|`\min_{}`|
|`\inf_`|`\inf_{}`|
|`\sup`|`\sup_{}`|

#### Logarithms

|Trigger|Expands to|
|---|---|
|`\log`|`\log_{}`|

#### LaTeX Environments

|Trigger|Expands to|Use case|
|---|---|---|
|`\align`|`\begin{align}...\end{align}`|Aligned equations (with numbering)|
|`\aligned`|`\begin{aligned}...\end{aligned}`|Aligned equations (no numbering)|
|`\gather`|`\begin{gather}...\end{gather}`|Centred equations|
|`\cases`|`\begin{cases}...\end{cases}`|Piecewise functions|
|`\array`|`\begin{array}{}...\end{array}`|Custom arrays|
|`\matrix`|`\begin{matrix}...\end{matrix}`|Matrix (no brackets)|
|`\pmatrix`|`\begin{pmatrix}...\end{pmatrix}`|Matrix with ( )|
|`\bmatrix`|`\begin{bmatrix}...\end{bmatrix}`|Matrix with [ ]|
|`\vmatrix`|`\begin{vmatrix}...\end{vmatrix}`|Matrix with \| \| (determinant)|
|`\Vmatrix`|`\begin{Vmatrix}...\end{Vmatrix}`|Matrix with ‖ ‖ (double bars)|
|`\smallmatrix`|`\begin{smallmatrix}...\end{smallmatrix}`|Compact matrix for inline math|
|`\split`|`\begin{split}...\end{split}`|Split equations|
|`\multline`|`\begin{multline}...\end{multline}`|Long equation, first/last line aligned to margins|
|`\alignat`|`\begin{alignat}{}...\end{alignat}`|Aligned equations with explicit column count|

---

### ⚙️ Installation

#### Manual

1. Download the latest release from the [Releases](https://github.com/loglux/auto-math-for-obsidian/releases/) page.

2. Extract the folder `auto-math` into your vault under:

    ```
    .obsidian/plugins/auto-math/
    ```

3. Enable **Auto Math** in _Settings → Community Plugins → Installed plugins_.

4. That's it — start typing `\frac`, `\sqrt`, `\sum` and watch them expand automatically!


---

### 🧰 Configuration

Open **Settings → Auto Math** to customise:

- **Enabled** – toggle Auto Math on/off.

- **Rules file path** – defaults to `.obsidian/plugins/auto-math/rules.json`.

- **Smart Limits** – context‑aware expansions for ∫ (disabled by default, enable in settings if needed).

- **Expand on space** – a trigger ending in a letter expands when you press space after it (the space is consumed), instead of at once. This lets you type longer commands such as `\textbf` without `\text` expanding first. Triggers ending in a symbol, like `\lim_`, still expand immediately. Disabled by default.

- **Auto-close dollars** – a `$` followed by a space becomes an empty formula with the cursor between two dollars (the space is not typed): `$ ` then `32.3` gives `$32.3$`, `$ ` then `\frac` gives `$\frac{}{}$`. Typing `$` at the end of the formula steps over the closing one. `$$` and a space on an empty line opens a display block (`$$`, an empty line, `$$`) with the cursor inside. Only these gestures open a formula: a plain `$` followed by a letter or a digit (a price `$5`, `$HOME`) stays as typed, and nothing happens in code blocks, code spans, after `\` or a letter, or inside a `$$` block. Selecting text and typing `$` wraps it in a formula; that is Obsidian's own behaviour. On in a new install; if you updated from an older version it is off until you switch it on in Settings, under *Formula typing aids*.

- **Slash makes a fraction** – inside `$...$` or `$$...$$` (also while the closing `$` is not typed yet), typing `//` takes the number, word, command or bracket group before it as the numerator: `x+12//` gives `x+\frac{12}{}`, `(a+b)//` gives `\frac{a+b}{}`. URLs (`https://`), a third slash, and text inside `\text{...}` are left alone. On in a new install; if you updated from an older version it is off until you switch it on in Settings, under *Formula typing aids*.

- **Tab through gaps** – inside `$...$` or `$$...$$`, Tab moves the cursor to the nearer of the next empty `{}` / `[]` and the next cell of an environment (`pmatrix`, `align`, `cases`, ...; after an `&` or a `\\`). With none left it leaves the bracket, and in an inline formula the formula itself. Outside formulas, with text selected, with Shift, or while a suggestion list is open, Tab works as usual. On in a new install; if you updated from an older version it is off until you switch it on in Settings, under *Formula typing aids*.

- **Check formulas in note** (command palette) – opens a list of the formulas of the current note that Obsidian cannot typeset, with the line, the reason and, where the fix is clear, a button for it (close the brace, add the missing `\end{...}`, change `\farc` to `\frac`, and so on). *Go to* selects the formula in the note. Formulas in code are not checked.

- **Reload / Create / Open** – reload or open your external rules file.

- **Debug logs** – show extra information in the developer console.

- **Custom Rules Editor** – "Your rules" lists only your own additions/overrides on top of the built-in pack (badged as *Custom* or *Modified built-in*). Give a rule the same trigger as a built-in to override it.

- **Save rules to file** – writes your overlay (not the whole pack) to the JSON file immediately.

- **Copy your rules as JSON** – copies just your overlay to the clipboard, for backup or moving to another vault.

- **Reset to default math pack** – clears all customisations, back to a clean install.

---

### 📐 Multiline Maths Mode

Auto Math now supports Smart Limits in multiline `$$...$$` blocks.

**Example:**
```markdown
$$
\int x dx  ← expands to \int\limits_{}^{}
$$
```

The plugin automatically scans neighbouring lines (up to 50 by default) to detect display maths context.

**Technical note:** The scan depth can be adjusted by modifying `maxScanLines` in the plugin settings file (default: 50 lines). This is stored in `.obsidian/plugins/auto-math/data.json`.

---

## LaTeX Environments

Auto Math includes snippets for common LaTeX environments. These automatically expand into multiline blocks with proper formatting.

### Example Usage

**Input:**
```markdown
$$
\align
$$
```

**Expands to:**
```markdown
$$
\begin{align}
| ← cursor here
\end{align}
$$
```

Then you can write your equations with `\\` for line breaks:
```markdown
$$
\begin{align}
x + y &= 5 \\
x &= 5 - y
\end{align}
$$
```

**Result:**
$$
\begin{align}
x + y &= 5 \\
x &= 5 - y
\end{align}
$$

---

### 💡 Customisation Example

`rules.json` is an **overlay** on top of the built-in pack, not a full replacement — list only what you want to add or change, and every built-in trigger you didn't mention stays active as-is (including any added in a later update).

```json
[
  { "trigger": "\\ceil", "expand": "\\left\\lceil{}\\right\\rceil" },
  { "trigger": "\\floor", "expand": "\\left\\lfloor{}\\right\\rfloor" },
  { "trigger": "\\bmatrix", "expand": "\\begin{bmatrix}\n & \\\\\n\\end{bmatrix}" }
]
```

The `\bmatrix` entry above **overrides** the built-in template (same trigger, different expansion). Adding a new trigger like `\ceil` just extends the pack.

Then click **Reload rules now** — your changes are active instantly.

---

### 🪶 Notes

- The plugin works fully offline and doesn't require any external dependencies.

- Uses plain JSON and Obsidian's own vault API.

- Safe to edit while running — changes are detected automatically.

---

## Documentation

For more details, tips, and extended explanations, check the project Wiki:
https://github.com/loglux/auto-math-for-obsidian/wiki

---

### 🧑‍💻 Credits
Released under the MIT licence.
