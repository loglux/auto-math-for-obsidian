// Automated slice of QA-CHECKLIST.md, driven through the DevTools port of a running desktop Obsidian.
//   node scripts/qa-desktop.mjs            (after `make install`)
// Env: AUTO_MATH_PORT (default 9339), AUTO_MATH_VAULT (default A:\BlueProof-dev; any other vault is refused).
// It uses a scratch note and a temporary rules.json and removes both when done.
const port = process.env.AUTO_MATH_PORT ?? '9339';
const vaultPath = process.env.AUTO_MATH_VAULT ?? 'A:\\BlueProof-dev';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function connect(page) {
	const ws = new WebSocket(page.webSocketDebuggerUrl);
	await new Promise((r) => ws.addEventListener('open', r));
	let id = 0;
	const call = (method, params = {}) =>
		new Promise((resolve) => {
			const my = ++id;
			const on = (e) => {
				const m = JSON.parse(e.data);
				if (m.id === my) {
					ws.removeEventListener('message', on);
					resolve(m);
				}
			};
			ws.addEventListener('message', on);
			ws.send(JSON.stringify({ id: my, method, params }));
		});
	const ev = async (expression) => {
		const r = await call('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
		if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description ?? 'evaluate failed');
		return r.result?.result?.value;
	};
	return { ws, call, ev };
}

const targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
let s = null;
for (const p of targets.filter((t) => t.type === 'page')) {
	const c = await connect(p);
	if ((await c.ev('app.vault.adapter.basePath')) === vaultPath) {
		s = c;
		break;
	}
	c.ws.close();
}
if (!s) {
	console.error(`No window with vault ${vaultPath}; refusing to run`);
	process.exit(2);
}

const results = [];
const check = (name, ok, detail = '') => {
	results.push(ok);
	console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : '  ' + detail}`);
};
const typeChar = async (ch) => {
	await s.call('Input.dispatchKeyEvent', { type: 'keyDown', text: ch, unmodifiedText: ch, key: ch });
	await s.call('Input.dispatchKeyEvent', { type: 'keyUp', key: ch });
	await sleep(50);
};
const typeText = async (t) => {
	for (const ch of t) await typeChar(ch);
	await sleep(150);
};
const closeModals = async () => {
	// the modal has no close button in the DOM: Escape closes the topmost one
	for (let i = 0; i < 12 && (await s.ev('document.querySelectorAll(".modal").length')) > 0; i++) {
		await s.call('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
		await s.call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
		await sleep(250);
	}
};
const clearDoc = () =>
	s.ev('(()=>{const e=window.__qa.leaf.view.editor;e.cm.dispatch({changes:{from:0,to:e.cm.state.doc.length,insert:""}});e.cm.focus();})()');
const doc = () => s.ev('window.__qa.leaf.view.editor.getValue()');
const cursor = () => s.ev('JSON.stringify(window.__qa.leaf.view.editor.getCursor())');

try {
	if (await s.ev('!!app.vault.getAbstractFileByPath("auto-math-qa-scratch.md")')) throw new Error('scratch note already exists');
	await closeModals();
	await s.ev(`(async()=>{
		await app.plugins.loadManifests();
		if (app.plugins.plugins["auto-math"]) await app.plugins.disablePlugin("auto-math"); // enabledPlugins is not updated by enablePlugin, so ask for the loaded one
		await app.plugins.enablePlugin("auto-math");
		const f = await app.vault.create("auto-math-qa-scratch.md", "");
		const leaf = app.workspace.getLeaf("tab");
		await leaf.openFile(f);
		app.workspace.setActiveLeaf(leaf, { focus: true });
		window.__qa = { f, leaf };
		await new Promise((r) => setTimeout(r, 700));
		leaf.view.editor.cm.focus();
	})()`);
	check('plugin enabled', await s.ev('!!app.plugins.plugins["auto-math"]'));

	// Core behaviour: real key presses, expansion and cursor position
	const cases = [
		['\\frac', '\\frac{}{}', { line: 0, ch: 6 }],
		['\\int', '\\int_{}^{}', { line: 0, ch: 6 }],
		['\\align', '\\begin{align}\n\n\\end{align}', { line: 1, ch: 0 }],
		['\\vmatrix', '\\begin{vmatrix}\n\n\\end{vmatrix}', { line: 1, ch: 0 }],
		['\\Vmatrix', '\\begin{Vmatrix}\n\n\\end{Vmatrix}', { line: 1, ch: 0 }],
	];
	for (const [typed, expected, cur] of cases) {
		await clearDoc();
		await typeText(typed);
		check(`expand ${typed}`, (await doc()) === expected, JSON.stringify(await doc()));
		check(`cursor after ${typed}`, (await cursor()) === JSON.stringify(cur), await cursor());
	}

	// Backspace / paste into a trigger must not expand
	await clearDoc();
	await s.ev('(()=>{const e=window.__qa.leaf.view.editor;e.cm.dispatch({changes:{from:0,insert:"\\\\fracx"},selection:{anchor:6},userEvent:"input.paste"})})()');
	await sleep(250);
	check('paste of \\fracx does not expand', (await doc()) === '\\fracx', JSON.stringify(await doc()));
	await s.call('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Backspace', code: 'Backspace', windowsVirtualKeyCode: 8 });
	await s.call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Backspace', code: 'Backspace', windowsVirtualKeyCode: 8 });
	await sleep(250);
	check('Backspace into \\frac does not expand', (await doc()) === '\\frac', JSON.stringify(await doc()));

	// Expand on space
	await s.ev('window.__qa.old = app.plugins.plugins["auto-math"].settings.expandOnSpace; app.plugins.plugins["auto-math"].settings.expandOnSpace = true');
	await clearDoc();
	await typeText('\\textbf');
	check('expandOnSpace: \\textbf stays whole', (await doc()) === '\\textbf', JSON.stringify(await doc()));
	await clearDoc();
	await typeText('\\text ');
	check('expandOnSpace: \\text + space expands', (await doc()) === '\\text{}', JSON.stringify(await doc()));
	await s.ev('app.plugins.plugins["auto-math"].settings.expandOnSpace = window.__qa.old');

	// Auto-close dollars: one $ starts a formula, a second $ steps over the closer, "$$ " opens a block
	await s.ev('window.__qa.oldDollar = app.plugins.plugins["auto-math"].settings.autoCloseDollar; app.plugins.plugins["auto-math"].settings.autoCloseDollar = true');
	await clearDoc();
	await typeText('$ x+y');
	check('autoCloseDollar: $ and a space make a formula to type in', (await doc()) === '$x+y$', JSON.stringify(await doc()));
	check('autoCloseDollar: cursor stays inside', (await cursor()) === JSON.stringify({ line: 0, ch: 4 }), await cursor());
	await typeText('$ ok');
	check('autoCloseDollar: $ steps over the closer', (await doc()) === '$x+y$ ok', JSON.stringify(await doc()));
	await clearDoc();
	await typeText('costs $5');
	check('autoCloseDollar: a price stays as typed', (await doc()) === 'costs $5', JSON.stringify(await doc()));
	await clearDoc();
	await typeText('$$ a');
	check('autoCloseDollar: $$ and space opens a block', (await doc()) === '$$\na\n$$', JSON.stringify(await doc()));
	await clearDoc();
	await typeText('$ \\frac');
	check('autoCloseDollar: a trigger expands inside the formula', (await doc()) === '$\\frac{}{}$', JSON.stringify(await doc()));
	// `$` and a space: an empty formula (works for a formula that begins with a digit); code is left alone
	await clearDoc();
	await typeText('$ 3x^2');
	check('autoCloseDollar: a formula that begins with a digit', (await doc()) === '$3x^2$', JSON.stringify(await doc()));
	await clearDoc();
	await typeText('pay $x and $HOME');
	check('autoCloseDollar: a plain $ and a letter are left as typed', (await doc()) === 'pay $x and $HOME', JSON.stringify(await doc()));
	const putText = (text, line, ch) =>
		s.ev(`(()=>{const e=window.__qa.leaf.view.editor;e.setValue(${JSON.stringify(text)});e.setCursor({line:${line},ch:${ch}});e.cm.focus();})()`);
	await putText('```sh\n', 1, 0);
	await typeText('echo $HOME');
	check('autoCloseDollar: $HOME in a code block is left alone', (await doc()) === '```sh\necho $HOME', JSON.stringify(await doc()));
	await putText('```\n', 1, 0);
	await typeText('$ ls');
	check('autoCloseDollar: a shell prompt in a code block is left alone', (await doc()) === '```\n$ ls', JSON.stringify(await doc()));
	await putText('run `', 0, 5);
	await typeText('echo $HOME');
	check('autoCloseDollar: $HOME in a code span is left alone', (await doc()) === 'run `echo $HOME', JSON.stringify(await doc()));
	// Obsidian itself wraps a selection when `$` is typed over it; the aids must not get in the way
	await s.ev(`(()=>{const e=window.__qa.leaf.view.editor;e.setValue("the value 32.3 here");e.setSelection({line:0,ch:10},{line:0,ch:14});e.cm.focus();})()`);
	await typeText('$');
	check("wrap: Obsidian's own wrapping of a selection still works with the aids on", (await doc()) === 'the value $32.3$ here', JSON.stringify(await doc()));
	await s.ev('app.plugins.plugins["auto-math"].settings.autoCloseDollar = window.__qa.oldDollar');
	await clearDoc();
	await typeText('$ ');
	check('autoCloseDollar off: $ and a space are left alone', (await doc()) === '$ ', JSON.stringify(await doc()));

	// Tab through gaps: the real Tab key moves the cursor inside formulas; with the setting off it indents as before
	const pressTab = async () => {
		await s.call('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 });
		await s.call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 });
		await sleep(150);
	};
	const putCursor = (text, line, ch) =>
		s.ev(`(()=>{const e=window.__qa.leaf.view.editor;e.setValue(${JSON.stringify(text)});e.setCursor({line:${line},ch:${ch}});e.cm.focus();})()`);
	await s.ev('window.__qa.oldTab = app.plugins.plugins["auto-math"].settings.tabThroughGaps; app.plugins.plugins["auto-math"].settings.tabThroughGaps = true');
	const gapText = '$\\frac{}{}$ end';
	await putCursor(gapText, 0, 7);
	await pressTab();
	check('tabThroughGaps: Tab goes to the next gap', (await cursor()) === JSON.stringify({ line: 0, ch: 9 }) && (await doc()) === gapText, (await cursor()) + JSON.stringify(await doc()));
	await pressTab();
	check('tabThroughGaps: then out of the group', (await cursor()) === JSON.stringify({ line: 0, ch: 10 }), await cursor());
	await pressTab();
	check('tabThroughGaps: then out of the formula', (await cursor()) === JSON.stringify({ line: 0, ch: 11 }) && (await doc()) === gapText, (await cursor()) + JSON.stringify(await doc()));
	const matrixText = '$$\n\\begin{pmatrix}\n1 &  \\\\\n & \n\\end{pmatrix}\n$$';
	await putCursor(matrixText, 2, 1);
	await pressTab();
	check('tabThroughGaps: Tab walks a matrix cell', (await cursor()) === JSON.stringify({ line: 2, ch: 4 }) && (await doc()) === matrixText, (await cursor()) + JSON.stringify(await doc()));
	await s.ev('app.plugins.plugins["auto-math"].settings.tabThroughGaps = false');
	await putCursor(gapText, 0, 7);
	await pressTab();
	check('tabThroughGaps off: Tab still indents', (await doc()) !== gapText, JSON.stringify(await doc()));
	await s.ev('app.plugins.plugins["auto-math"].settings.tabThroughGaps = window.__qa.oldTab');

	// Slash makes a fraction: // in a formula, never in a URL; and nothing expands inside \text{...}
	await s.ev('window.__qa.oldSlash = app.plugins.plugins["auto-math"].settings.slashFraction; app.plugins.plugins["auto-math"].settings.slashFraction = true');
	await clearDoc();
	await typeText('$x+(a+b)//');
	check('slashFraction: (a+b)// becomes a fraction', (await doc()) === '$x+\\frac{a+b}{}', JSON.stringify(await doc()));
	check('slashFraction: cursor in the denominator', (await cursor()) === JSON.stringify({ line: 0, ch: 14 }), await cursor());
	await typeText('2');
	check('slashFraction: typing goes into the denominator', (await doc()) === '$x+\\frac{a+b}{2}', JSON.stringify(await doc()));
	await clearDoc();
	await typeText('see https://x.org');
	check('slashFraction: a URL is left alone', (await doc()) === 'see https://x.org', JSON.stringify(await doc()));
	await s.ev('app.plugins.plugins["auto-math"].settings.slashFraction = false');
	await clearDoc();
	await typeText('$\\text');
	await typeText('a \\frac');
	check('inside \\text{} a trigger does not expand', (await doc()) === '$\\text{a \\frac}', JSON.stringify(await doc()));
	await s.ev('app.plugins.plugins["auto-math"].settings.slashFraction = window.__qa.oldSlash');

	// Formula check: the command lists what MathJax cannot typeset, a fix button repairs it, good formulas are left alone
	await clearDoc();
	await s.ev('window.__qa.leaf.view.editor.setValue("ok $\\\\frac{a}{b}$ and $\\\\text{привет}$ and $\\\\mathscr{A}$\\nbad $\\\\farc{a}{b}$ and $\\\\sqrt{x+1$")');
	await s.ev('app.workspace.setActiveLeaf(window.__qa.leaf, { focus: true })');
	await sleep(300);
	await s.ev('app.commands.executeCommandById("auto-math:check-formulas")');
	await sleep(1000);
	const modalRows = () =>
		s.ev(`(()=>{const m=[...document.querySelectorAll(".modal")].pop();return JSON.stringify([...m.querySelectorAll(".setting-item:not(.setting-item-heading)")].map(r=>({name:r.querySelector(".setting-item-name").textContent,buttons:[...r.querySelectorAll("button")].map(b=>b.textContent)})))})()`).then(JSON.parse);
	let rows = await modalRows();
	check('formula check: only the 2 broken formulas listed', rows.length === 2, JSON.stringify(rows));
	check('formula check: typo gets a fix', rows[0]?.buttons.includes('Change \\farc to \\frac'), JSON.stringify(rows[0]));
	await s.ev(`[...[...document.querySelectorAll(".modal")].pop().querySelectorAll("button")].find(b=>b.textContent==="Change \\\\farc to \\\\frac").click()`);
	await sleep(400);
	check('formula check: the fix is applied to the note', (await doc()).includes('bad $\\frac{a}{b}$'), JSON.stringify(await doc()));
	rows = await modalRows();
	check('formula check: list is rechecked', rows.length === 1, JSON.stringify(rows));
	await closeModals();

	// Live reload of the external rules file
	const rulesPath = await s.ev('app.plugins.plugins["auto-math"].getFullRulesPath()');
	const hadRules = await s.ev(`app.vault.adapter.exists(${JSON.stringify(rulesPath)})`);
	const backup = hadRules ? await s.ev(`app.vault.adapter.read(${JSON.stringify(rulesPath)})`) : null;
	await s.ev(`app.vault.adapter.write(${JSON.stringify(rulesPath)}, JSON.stringify([{trigger:"\\\\zzqa",expand:"\\\\zzqa{}"}]))`);
	await sleep(1200);
	check('live reload loads the new rule', await s.ev('app.plugins.plugins["auto-math"]._getRules().some((r) => r.trigger === "\\\\zzqa")'));
	await clearDoc();
	await typeText('\\zzqa');
	check('live reload picks up a new rule', (await doc()) === '\\zzqa{}', JSON.stringify(await doc()));
	if (hadRules) await s.ev(`app.vault.adapter.write(${JSON.stringify(rulesPath)}, ${JSON.stringify(backup)})`);
	else await s.ev(`app.vault.adapter.remove(${JSON.stringify(rulesPath)})`);
	await sleep(1200);

	// Settings tab renders with the new toggle
	const tab = await s.ev(`(async()=>{
		app.setting.open();
		app.setting.openTabById("auto-math");
		await new Promise((r) => setTimeout(r, 600));
		const text = app.setting.activeTab?.containerEl?.textContent ?? "";
		app.setting.close();
		return JSON.stringify({ expandOnSpace: text.includes("Expand on space"), autoCloseDollar: text.includes("Auto-close dollars"), tabThroughGaps: text.includes("Tab through gaps"), slashFraction: text.includes("Slash makes a fraction"), aidsHeading: text.includes("Formula typing aids"), smartLimits: text.includes("Smart limits"), editor: text.includes("Custom rules editor") });
	})()`);
	const t = JSON.parse(tab);
	check('settings tab shows Expand on space', t.expandOnSpace, tab);
	check('settings tab shows Auto-close dollars', t.autoCloseDollar, tab);
	check('settings tab shows Tab through gaps', t.tabThroughGaps, tab);
	check('settings tab shows Slash makes a fraction', t.slashFraction, tab);
	check('settings tab groups the aids under a heading', t.aidsHeading, tab);
	check('settings tab shows the rules editor', t.editor && t.smartLimits, tab);
} catch (e) {
	check('script ran without errors', false, String(e));
} finally {
	await closeModals().catch(() => {});
	await s
		.ev(`(async()=>{try{window.__qa.leaf.detach();await app.vault.trash(window.__qa.f, false);}catch(e){} delete window.__qa;})()`)
		.catch(() => {});
	console.log('scratch note removed: ' + (await s.ev('!app.vault.getAbstractFileByPath("auto-math-qa-scratch.md")')));
	s.ws.close();
}
const failed = results.filter((r) => !r).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
