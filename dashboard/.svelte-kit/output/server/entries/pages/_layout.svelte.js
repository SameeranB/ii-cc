import { K as attr, M as derived, P as writable, c as bind_props, et as fallback, f as slot, h as unsubscribe_stores, it as setContext, m as stringify, o as attr_class, p as store_get, q as escape_html, s as attr_style, u as ensure_array_like } from "../../chunks/index-server.js";
import "../../chunks/index-server2.js";
import { _ as WORKFLOWS, g as RUN_SEQ, h as RUNS, i as PRIMITIVE_TYPES, l as primitives, n as PRIMITIVE_ICONS, r as PRIMITIVE_LABELS, u as filters, v as activeView, y as selectedWorkflow } from "../../chunks/modal.js";
//#region src/lib/components/ActivityBar.svelte
function ActivityBar($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		var $$store_subs;
		const items = [
			{
				id: "composer",
				icon: "⬡",
				tip: "Composer"
			},
			{
				id: "primitives",
				icon: "◧",
				tip: "Primitives"
			},
			{
				id: "workflows",
				icon: "≋",
				tip: "Workflows"
			},
			{
				id: "runs",
				icon: "⊙",
				tip: "Runs"
			}
		];
		$$renderer.push(`<div class="activity-bar svelte-1ucmqli"><div class="logo svelte-1ucmqli"><span class="logo-text svelte-1ucmqli">CC</span></div> <!--[-->`);
		const each_array = ensure_array_like(items);
		for (let $$index = 0, $$length = each_array.length; $$index < $$length; $$index++) {
			let item = each_array[$$index];
			$$renderer.push(`<button${attr("title", item.tip)}${attr_class("act-btn svelte-1ucmqli", void 0, { "active": store_get($$store_subs ??= {}, "$activeView", activeView) === item.id })}>${escape_html(item.icon)}</button>`);
		}
		$$renderer.push(`<!--]--> <div class="spacer svelte-1ucmqli"></div> <button title="Settings" class="act-btn settings-btn svelte-1ucmqli">⚙</button></div>`);
		if ($$store_subs) unsubscribe_stores($$store_subs);
	});
}
//#endregion
//#region src/lib/components/ComposerSidebar.svelte
function ComposerSidebar($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		var $$store_subs;
		let wf;
		let running = fallback($$props["running"], false);
		let step = fallback($$props["step"], () => -1, true);
		$: wf = WORKFLOWS.find((w) => w.id === store_get($$store_subs ??= {}, "$selectedWorkflow", selectedWorkflow));
		$$renderer.push(`<div class="composer-sidebar svelte-7scgje"><div class="wf-list svelte-7scgje"><div class="section-label svelte-7scgje">WORKFLOWS</div> <!--[-->`);
		const each_array = ensure_array_like(WORKFLOWS);
		for (let $$index = 0, $$length = each_array.length; $$index < $$length; $$index++) {
			let w = each_array[$$index];
			$$renderer.push(`<button${attr_class("wf-row svelte-7scgje", void 0, { "active": w.id === store_get($$store_subs ??= {}, "$selectedWorkflow", selectedWorkflow) })}><span${attr_class("status-dot svelte-7scgje", void 0, {
				"active-dot": w.status === "active",
				"running-dot": running && w.id === store_get($$store_subs ??= {}, "$selectedWorkflow", selectedWorkflow)
			})}>●</span> <span${attr_class("wf-name svelte-7scgje", void 0, { "selected-name": w.id === store_get($$store_subs ??= {}, "$selectedWorkflow", selectedWorkflow) })}>${escape_html(w.name)}</span> <span class="wf-nodes svelte-7scgje">${escape_html(w.nodes)}</span></button>`);
		}
		$$renderer.push(`<!--]--></div> `);
		if (wf) {
			$$renderer.push("<!--[0-->");
			$$renderer.push(`<div class="stats-panel svelte-7scgje"><div class="section-label svelte-7scgje">STATS</div> <!--[-->`);
			const each_array_1 = ensure_array_like([
				["Runs", String(wf.runs)],
				["Avg tokens", wf.tok],
				["Success", wf.ok + "%"],
				["Last run", wf.ago + " ago"],
				["Nodes", String(wf.nodes)]
			]);
			for (let $$index_1 = 0, $$length = each_array_1.length; $$index_1 < $$length; $$index_1++) {
				let [k, v] = each_array_1[$$index_1];
				$$renderer.push(`<div class="stat-row svelte-7scgje"><span class="stat-key svelte-7scgje">${escape_html(k)}</span> <span${attr_class("stat-val svelte-7scgje", void 0, { "green": k === "Success" })}>${escape_html(v)}</span></div>`);
			}
			$$renderer.push(`<!--]--> `);
			if (running) {
				$$renderer.push("<!--[0-->");
				$$renderer.push(`<div class="running-panel svelte-7scgje"><div class="running-label svelte-7scgje">RUNNING</div> <div class="running-step svelte-7scgje">Step ${escape_html(Math.min(step + 1, RUN_SEQ.length))} / ${escape_html(RUN_SEQ.length)}</div> <div class="progress-track svelte-7scgje"><div class="progress-bar svelte-7scgje"${attr_style(`width: ${stringify(Math.min(step + 1, RUN_SEQ.length) / RUN_SEQ.length * 100)}%`)}></div></div></div>`);
			} else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]--></div>`);
		} else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--></div>`);
		if ($$store_subs) unsubscribe_stores($$store_subs);
		bind_props($$props, {
			running,
			step
		});
	});
}
//#endregion
//#region src/lib/components/ScopeFilter.svelte
function ScopeFilter($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		var $$store_subs;
		const SCOPE_LABELS = {
			project: "project",
			user: "user",
			"plugin-dev": "dev plugins",
			"plugin-installed": "plugins"
		};
		$$renderer.push(`<div class="px-3 pt-2 pb-1"><p class="text-xs text-neutral-content uppercase tracking-wider mb-1.5">Scope</p> <div class="flex flex-col gap-1"><!--[-->`);
		const each_array = ensure_array_like(Object.entries(SCOPE_LABELS));
		for (let $$index = 0, $$length = each_array.length; $$index < $$length; $$index++) {
			let [key, label] = each_array[$$index];
			$$renderer.push(`<button${attr_class(`btn btn-xs justify-start font-mono ${stringify(store_get($$store_subs ??= {}, "$filters", filters).scopes.has(key) ? "btn-ghost text-base-content" : "btn-ghost opacity-30")}`)}><span${attr_class(`w-1.5 h-1.5 rounded-full mr-1.5 ${stringify(key === "project" ? "bg-success" : key === "user" ? "bg-primary" : key === "plugin-dev" ? "bg-warning" : "bg-secondary")} `)}></span> ${escape_html(label)}</button>`);
		}
		$$renderer.push(`<!--]--></div></div>`);
		if ($$store_subs) unsubscribe_stores($$store_subs);
	});
}
//#endregion
//#region src/lib/components/PrimsSidebar.svelte
function PrimsSidebar($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		var $$store_subs;
		let activeType = "all";
		const groups = {
			Context: ["agentmd"],
			Intelligence: ["agent", "skill"],
			Execution: ["procedure"],
			Tools: ["mcp"],
			Control: ["hook", "command"]
		};
		const typeColors = {
			agentmd: "#34d399",
			agent: "#818cf8",
			skill: "#a78bfa",
			procedure: "#2dd4bf",
			mcp: "#fb923c",
			hook: "#fbbf24",
			command: "#60a5fa"
		};
		const typeCounts = derived(primitives, ($all) => {
			const c = {};
			for (const t of PRIMITIVE_TYPES) c[t] = 0;
			for (const p of $all) c[p.type]++;
			return c;
		});
		const totalCount = derived(primitives, ($all) => $all.length);
		$$renderer.push(`<div class="prims-sidebar svelte-1ydzxh"><div class="section-label svelte-1ydzxh">PRIMITIVES</div> <button${attr_class("type-row svelte-1ydzxh", void 0, { "active": activeType === "all" })}><span${attr_class("type-label svelte-1ydzxh", void 0, { "selected": activeType === "all" })}>All</span> <span class="type-count svelte-1ydzxh">${escape_html(store_get($$store_subs ??= {}, "$totalCount", totalCount))}</span></button> <!--[-->`);
		const each_array = ensure_array_like(Object.entries(groups));
		for (let $$index_1 = 0, $$length = each_array.length; $$index_1 < $$length; $$index_1++) {
			let [grp, types] = each_array[$$index_1];
			$$renderer.push(`<div class="group-header svelte-1ydzxh">${escape_html(grp.toUpperCase())}</div> <!--[-->`);
			const each_array_1 = ensure_array_like(types);
			for (let $$index = 0, $$length = each_array_1.length; $$index < $$length; $$index++) {
				let t = each_array_1[$$index];
				$$renderer.push(`<button${attr_class("type-row svelte-1ydzxh", void 0, { "active": activeType === t })}${attr_style(`--tc: ${stringify(typeColors[t])}`)}><span class="type-icon svelte-1ydzxh">${escape_html(PRIMITIVE_ICONS[t])}</span> <span${attr_class("type-label svelte-1ydzxh", void 0, { "selected": activeType === t })}>${escape_html(PRIMITIVE_LABELS[t])}</span> <span class="type-count svelte-1ydzxh">${escape_html(store_get($$store_subs ??= {}, "$typeCounts", typeCounts)[t])}</span></button>`);
			}
			$$renderer.push(`<!--]-->`);
		}
		$$renderer.push(`<!--]--> <div class="scope-separator svelte-1ydzxh">`);
		ScopeFilter($$renderer, {});
		$$renderer.push(`<!----></div></div>`);
		if ($$store_subs) unsubscribe_stores($$store_subs);
	});
}
//#endregion
//#region src/lib/components/WfSidebar.svelte
function WfSidebar($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		$$renderer.push(`<div class="wf-sidebar svelte-2n77of"><div class="section-label svelte-2n77of">WORKFLOWS</div> <!--[-->`);
		const each_array = ensure_array_like(["active", "idle"]);
		for (let $$index_1 = 0, $$length = each_array.length; $$index_1 < $$length; $$index_1++) {
			let status = each_array[$$index_1];
			const filtered = WORKFLOWS.filter((w) => w.status === status);
			if (filtered.length > 0) {
				$$renderer.push("<!--[0-->");
				$$renderer.push(`<div class="group-header svelte-2n77of">${escape_html(status.toUpperCase())}</div> <!--[-->`);
				const each_array_1 = ensure_array_like(filtered);
				for (let $$index = 0, $$length = each_array_1.length; $$index < $$length; $$index++) {
					let w = each_array_1[$$index];
					$$renderer.push(`<div class="wf-row svelte-2n77of"><div class="wf-name svelte-2n77of">${escape_html(w.name)}</div> <div class="wf-meta svelte-2n77of">${escape_html(w.runs)} runs · ${escape_html(w.tok)}</div></div>`);
				}
				$$renderer.push(`<!--]-->`);
			} else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]-->`);
		}
		$$renderer.push(`<!--]--></div>`);
	});
}
//#endregion
//#region src/lib/components/RunsSidebar.svelte
function RunsSidebar($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		const total = RUNS.length;
		const ok = RUNS.filter((r) => r.status === "success").length;
		const failed = RUNS.filter((r) => r.status === "failed").length;
		const rate = Math.round(ok / total * 100) + "%";
		$$renderer.push(`<div class="runs-sidebar svelte-k9dhyy"><div class="section-label svelte-k9dhyy">SUMMARY</div> <!--[-->`);
		const each_array = ensure_array_like([
			["Total runs", String(total)],
			["Successful", String(ok)],
			["Failed", String(failed)],
			["Success rate", rate]
		]);
		for (let $$index = 0, $$length = each_array.length; $$index < $$length; $$index++) {
			let [k, v] = each_array[$$index];
			$$renderer.push(`<div class="stat-row svelte-k9dhyy"><span class="stat-key svelte-k9dhyy">${escape_html(k)}</span> <span class="stat-val svelte-k9dhyy">${escape_html(v)}</span></div>`);
		}
		$$renderer.push(`<!--]--></div>`);
	});
}
//#endregion
//#region src/lib/components/Sidebar.svelte
function Sidebar($$renderer, $$props) {
	let view = $$props["view"];
	let running = fallback($$props["running"], false);
	let step = fallback($$props["step"], () => -1, true);
	$$renderer.push(`<div class="sidebar svelte-129hoe0">`);
	if (view === "composer") {
		$$renderer.push("<!--[0-->");
		ComposerSidebar($$renderer, {
			running,
			step
		});
	} else if (view === "primitives") {
		$$renderer.push("<!--[1-->");
		PrimsSidebar($$renderer, {});
	} else if (view === "workflows") {
		$$renderer.push("<!--[2-->");
		WfSidebar($$renderer, {});
	} else if (view === "runs") {
		$$renderer.push("<!--[3-->");
		RunsSidebar($$renderer, {});
	} else $$renderer.push("<!--[-1-->");
	$$renderer.push(`<!--]--></div>`);
	bind_props($$props, {
		view,
		running,
		step
	});
}
//#endregion
//#region src/lib/components/Toolbar.svelte
function Toolbar($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let view = $$props["view"];
		let running = fallback($$props["running"], false);
		let step = fallback($$props["step"], () => -1, true);
		let onRun = fallback($$props["onRun"], () => {});
		$$renderer.push(`<div class="toolbar svelte-1ld6r3r"><span class="title svelte-1ld6r3r">${escape_html({
			composer: "Feature Scaffold",
			primitives: "Primitives Library",
			workflows: "Workflows",
			runs: "Run History"
		}[view])}</span> `);
		if (view === "composer") {
			$$renderer.push("<!--[0-->");
			$$renderer.push(`<span class="badge svelte-1ld6r3r">v7</span>`);
		} else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--> <div class="spacer svelte-1ld6r3r"></div> `);
		if (view === "composer" && !running) {
			$$renderer.push("<!--[0-->");
			$$renderer.push(`<div class="btn-row svelte-1ld6r3r"><button class="ghost-btn svelte-1ld6r3r">+ Node</button> <button class="ghost-btn svelte-1ld6r3r">⎇ Branch</button> <button class="ghost-btn svelte-1ld6r3r">✓ Verify</button> <div class="divider svelte-1ld6r3r"></div> <button class="run-btn svelte-1ld6r3r">▶ Run</button></div>`);
		} else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--> `);
		if (view === "composer" && running) {
			$$renderer.push("<!--[0-->");
			$$renderer.push(`<div class="running-indicator svelte-1ld6r3r"><span class="pulse-dot svelte-1ld6r3r">●</span> <span class="running-text svelte-1ld6r3r">Running step ${escape_html(Math.min(step + 1, RUN_SEQ.length))}/${escape_html(RUN_SEQ.length)}</span></div>`);
		} else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--> `);
		if (view === "primitives") {
			$$renderer.push("<!--[0-->");
			$$renderer.push(`<button class="new-btn svelte-1ld6r3r">＋ New</button>`);
		} else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--></div>`);
		bind_props($$props, {
			view,
			running,
			step,
			onRun
		});
	});
}
//#endregion
//#region src/lib/components/StatusBar.svelte
function StatusBar($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let running = fallback($$props["running"], false);
		let step = fallback($$props["step"], () => -1, true);
		$$renderer.push(`<div class="status-bar svelte-1piydef"><div class="status-left svelte-1piydef"><span class="dot green svelte-1piydef"></span> <span class="status-text svelte-1piydef">AlphaEngage</span> <span class="status-muted svelte-1piydef">3 sessions</span></div> <div class="status-center svelte-1piydef">`);
		if (running) {
			$$renderer.push("<!--[0-->");
			$$renderer.push(`<span class="dot amber pulse svelte-1piydef"></span> <span class="status-mono amber svelte-1piydef">step ${escape_html(Math.min(step + 1, RUN_SEQ.length))}/${escape_html(RUN_SEQ.length)}</span>`);
		} else {
			$$renderer.push("<!--[-1-->");
			$$renderer.push(`<span class="status-mono muted svelte-1piydef">idle</span>`);
		}
		$$renderer.push(`<!--]--></div> <div class="status-right svelte-1piydef"><span class="status-mono muted svelte-1piydef">148k tok today</span> <span class="status-sep svelte-1piydef">·</span> <span class="status-mono muted svelte-1piydef">$0.86</span> <span class="status-sep svelte-1piydef">·</span> <span class="status-mono muted svelte-1piydef">5 workflows</span></div></div>`);
		bind_props($$props, {
			running,
			step
		});
	});
}
//#endregion
//#region src/routes/+layout.svelte
function _layout($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		var $$store_subs;
		let running = false;
		let step = -1;
		function startRun() {
			if (running) return;
			step = 0;
			running = true;
			tick();
		}
		function tick() {
			if (step >= RUN_SEQ.length) {
				setTimeout(() => {
					running = false;
					step = -1;
				}, 800);
				return;
			}
			setTimeout(() => {
				step++;
				tick();
			}, step === 0 ? 250 : 950);
		}
		const runCtx = writable({
			running,
			step
		});
		setContext("run", runCtx);
		setContext("startRun", startRun);
		$: runCtx.set({
			running,
			step
		});
		$$renderer.push(`<div class="app-shell svelte-12qhfyh">`);
		ActivityBar($$renderer, {});
		$$renderer.push(`<!----> `);
		Sidebar($$renderer, {
			view: store_get($$store_subs ??= {}, "$activeView", activeView),
			running,
			step
		});
		$$renderer.push(`<!----> <div class="main-area svelte-12qhfyh">`);
		Toolbar($$renderer, {
			view: store_get($$store_subs ??= {}, "$activeView", activeView),
			running,
			step,
			onRun: startRun
		});
		$$renderer.push(`<!----> <div class="content-area svelte-12qhfyh"><!--[-->`);
		slot($$renderer, $$props, "default", {}, null);
		$$renderer.push(`<!--]--></div> `);
		StatusBar($$renderer, {
			running,
			step
		});
		$$renderer.push(`<!----></div></div>`);
		if ($$store_subs) unsubscribe_stores($$store_subs);
	});
}
//#endregion
export { _layout as default };
