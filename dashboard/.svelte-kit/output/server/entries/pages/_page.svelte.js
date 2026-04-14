import { K as attr, M as derived, c as bind_props, et as fallback, h as unsubscribe_stores, m as stringify, o as attr_class, p as store_get, q as escape_html, r as onDestroy, rt as getContext, s as attr_style, t as createEventDispatcher, u as ensure_array_like } from "../../chunks/index-server.js";
import "../../chunks/index-server2.js";
import { _ as WORKFLOWS, c as lastUpdatedId, d as CH, f as EDGES, g as RUN_SEQ, h as RUNS, i as PRIMITIVE_TYPES, l as primitives, m as PT, n as PRIMITIVE_ICONS, o as disconnectSSE, p as NODES, r as PRIMITIVE_LABELS, u as filters, v as activeView } from "../../chunks/modal.js";
import "marked";
//#region src/lib/components/Card.svelte
function Card($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let primitive = $$props["primitive"];
		let highlighted = fallback($$props["highlighted"], false);
		createEventDispatcher();
		function scopeLabel(p) {
			if (p.scope === "project") return "project";
			if (p.scope === "user") return "user";
			return `plugin:${p.pluginName ?? "unknown"}`;
		}
		function scopeColor(p) {
			if (p.scope === "project") return "badge-success";
			if (p.scope === "user") return "badge-primary";
			return p.isDev ? "badge-warning" : "badge-secondary";
		}
		$$renderer.push(`<button${attr_class(`card bg-base-200 border border-neutral hover:border-neutral-content/30 transition-all duration-200 cursor-pointer text-left relative overflow-hidden w-full ${stringify(highlighted ? "ring-2 ring-primitive-" + primitive.type + " ring-opacity-60" : "")}`)}><div${attr_class(`absolute left-0 top-0 bottom-0 w-0.5 bg-primitive-${stringify(primitive.type)}`)}></div> <div class="card-body p-3 pl-4"><div class="flex items-start justify-between gap-2"><span class="font-mono text-sm font-medium text-base-content leading-tight truncate">${escape_html(PRIMITIVE_ICONS[primitive.type])}
				${escape_html(primitive.name)}</span></div> `);
		if (primitive.description) {
			$$renderer.push("<!--[0-->");
			$$renderer.push(`<p class="text-xs text-neutral-content line-clamp-2 mt-0.5">${escape_html(primitive.description)}</p>`);
		} else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--> <div class="flex items-center justify-between mt-1.5 gap-2"><span class="font-mono text-xs text-neutral-content/60 truncate">${escape_html(primitive.relPath)}</span> <div class="flex items-center gap-1.5 flex-shrink-0"><span class="font-mono text-xs text-neutral-content/40">${escape_html(primitive.lineCount)}L</span> <span${attr_class(`badge badge-xs ${stringify(scopeColor(primitive))}`)}>${escape_html(scopeLabel(primitive))}</span></div></div></div></button>`);
		bind_props($$props, {
			primitive,
			highlighted
		});
	});
}
//#endregion
//#region src/lib/components/NewPrimitiveModal.svelte
function NewPrimitiveModal($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let pathPreview, canCreate;
		let selectedType = "";
		let name = "";
		let creating = false;
		const UNSUPPORTED = new Set(["hook", "mcp"]);
		$: pathPreview = "";
		$: /^[a-z0-9-_]+$/i.test(name);
		$: canCreate = selectedType;
		$$renderer.push(`<dialog class="modal"><div class="modal-box max-w-sm bg-base-200 border border-neutral"><h3 class="font-semibold text-sm mb-4 text-base-content">New Primitive</h3> <div class="grid grid-cols-4 gap-2 mb-4"><!--[-->`);
		const each_array = ensure_array_like(PRIMITIVE_TYPES);
		for (let $$index = 0, $$length = each_array.length; $$index < $$length; $$index++) {
			let type = each_array[$$index];
			const unsupported = UNSUPPORTED.has(type);
			$$renderer.push(`<button${attr_class("flex flex-col items-center gap-1 p-2 rounded border transition-colors", void 0, {
				"opacity-40": unsupported,
				"cursor-not-allowed": unsupported
			})}${attr_style(selectedType === type ? `border-color:var(--color-primitive-${type});background:rgba(255,255,255,0.04)` : "border-color:var(--color-neutral);background:transparent")}${attr("disabled", unsupported, true)}${attr("title", unsupported ? `Edit directly in ${type === "hook" ? "hooks.json" : ".mcp.json"}` : PRIMITIVE_LABELS[type])}><span class="text-xl leading-none"${attr_style(`color:var(--color-primitive-${stringify(type)})`)}>${escape_html(PRIMITIVE_ICONS[type])}</span> <span class="text-xs" style="color:var(--color-neutral-content);font-size:9px">${escape_html(PRIMITIVE_LABELS[type])}</span></button>`);
		}
		$$renderer.push(`<!--]--></div> <div class="mb-1"><input class="input input-sm w-full bg-base-300 border-neutral font-mono text-xs" placeholder="my-primitive-name"${attr("value", name)}${attr("disabled", true, true)}/></div> `);
		if (pathPreview) {
			$$renderer.push("<!--[0-->");
			$$renderer.push(`<p class="font-mono mb-3" style="font-size:10px;color:var(--color-neutral-content)">${escape_html(pathPreview)}</p>`);
		} else {
			$$renderer.push("<!--[-1-->");
			$$renderer.push(`<div class="mb-3"></div>`);
		}
		$$renderer.push(`<!--]--> `);
		$$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--> <div class="flex justify-end gap-2"><button class="btn btn-ghost btn-sm">Cancel</button> <button class="btn btn-primary btn-sm"${attr("disabled", !canCreate || creating, true)}>${escape_html("Create")}</button></div></div> <form method="dialog" class="modal-backdrop"><button>close</button></form></dialog>`);
	});
}
//#endregion
//#region src/lib/components/views/ComposerView.svelte
function ComposerView($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		let done, activeId;
		let running = fallback($$props["running"], false);
		let step = fallback($$props["step"], () => -1, true);
		let selNode = null;
		function ePath(e) {
			const fn = NODES.find((n) => n.id === e.from);
			const tn = NODES.find((n) => n.id === e.to);
			if (!fn || !tn) return "";
			if (e.loop) {
				const fy = fn.y + 38 / 2, fx = fn.x + 168;
				const ty = tn.y + 38 / 2, tx = tn.x + 168;
				return `M ${fx} ${fy} C ${fx + 80} ${fy} ${tx + 80} ${ty} ${tx} ${ty}`;
			}
			const fx = fn.x + 168 / 2, fy = fn.y + 38;
			const tx = tn.x + 168 / 2, ty = tn.y;
			const my = (fy + ty) / 2;
			return `M ${fx} ${fy} C ${fx} ${my} ${tx} ${my} ${tx} ${ty}`;
		}
		function eMid(e) {
			const fn = NODES.find((n) => n.id === e.from);
			const tn = NODES.find((n) => n.id === e.to);
			if (!fn || !tn) return {
				x: 0,
				y: 0
			};
			if (e.loop) return {
				x: fn.x + 168 + 52,
				y: (fn.y + tn.y) / 2 + 38 / 2
			};
			return {
				x: (fn.x + tn.x) / 2 + 168 / 2,
				y: (fn.y + 38 + tn.y) / 2
			};
		}
		function edgeSt(e) {
			if (step < 0) return "idle";
			const fi = RUN_SEQ.indexOf(e.from), ti = RUN_SEQ.indexOf(e.to);
			const eff = fi >= 0 ? fi : ti >= 0 ? ti - 1 : -1;
			if (eff < 0) return "idle";
			if (eff < step - 1) return "done";
			if (eff === step - 1) return "active";
			return "pending";
		}
		$: done = new Set(RUN_SEQ.slice(0, Math.max(0, step)));
		$: activeId = step >= 0 && step < RUN_SEQ.length ? RUN_SEQ[step] : null;
		$$renderer.push(`<div class="composer-wrap svelte-1qu1gng"><div class="canvas-scroll svelte-1qu1gng">`);
		$$renderer.push("<!--[0-->");
		$$renderer.push(`<div class="canvas-banner svelte-1qu1gng">Composer — mock data. Live execution coming in Phase 2. <button class="dismiss svelte-1qu1gng">×</button></div>`);
		$$renderer.push(`<!--]--> <div class="canvas-inner svelte-1qu1gng"${attr_style(`width: ${stringify(820)}px; height: ${stringify(CH)}px;`)}><svg${attr_style(`position: absolute; inset: 0; width: ${stringify(820)}px; height: ${stringify(CH)}px; pointer-events: none;`)} overflow="visible"><defs><pattern id="g" width="20" height="20" patternUnits="userSpaceOnUse"><circle cx=".5" cy=".5" r=".5" fill="#131c30"></circle></pattern><marker id="ma" markerWidth="5" markerHeight="5" refX="4" refY="2.5" orient="auto"><path d="M0,0 L0,5 L5,2.5 z" fill="#1e2840"></path></marker><marker id="md" markerWidth="5" markerHeight="5" refX="4" refY="2.5" orient="auto"><path d="M0,0 L0,5 L5,2.5 z" fill="#3fb950"></path></marker><marker id="mr" markerWidth="5" markerHeight="5" refX="4" refY="2.5" orient="auto"><path d="M0,0 L0,5 L5,2.5 z" fill="#d4a017"></path></marker></defs><rect width="100%" height="100%" fill="url(#g)"></rect><!--[-->`);
		const each_array = ensure_array_like(EDGES);
		for (let $$index = 0, $$length = each_array.length; $$index < $$length; $$index++) {
			let e = each_array[$$index];
			const st = edgeSt(e);
			const col = st === "active" ? "#d4a017" : st === "done" ? "#3fb950" : "#1e2840";
			const mk = st === "active" ? "url(#mr)" : st === "done" ? "url(#md)" : "url(#ma)";
			const mid = eMid(e);
			$$renderer.push(`<g><path${attr("d", ePath(e))} fill="none"${attr("stroke", col)}${attr("stroke-width", st === "active" ? 1.5 : 1)}${attr("stroke-dasharray", st === "active" ? "10 5" : void 0)}${attr_style(st === "active" ? "animation: flow .6s linear infinite" : "")}${attr("marker-end", mk)}${attr("opacity", st === "pending" ? .2 : st === "idle" ? .4 : 1)}></path>`);
			if (e.label) {
				$$renderer.push("<!--[0-->");
				const lx = mid.x;
				const ly = mid.y;
				$$renderer.push(`<rect${attr("x", lx - 14)}${attr("y", ly - 8)}${attr("width", 28)}${attr("height", 14)}${attr("rx", 3)} fill="#090c13"${attr("stroke", e.br === "yes" ? "#3fb950" : e.br === "no" ? "#f85149" : "#1e2840")}${attr("stroke-width", .5)}></rect><text${attr("x", lx)}${attr("y", ly + 1)} text-anchor="middle" dominant-baseline="middle" font-size="8"${attr("fill", e.br === "yes" ? "#3fb950" : e.br === "no" ? "#f85149" : "#45607f")} font-family="'IBM Plex Mono',monospace" font-weight="500">${escape_html(e.label)}</text>`);
			} else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]--></g>`);
		}
		$$renderer.push(`<!--]--></svg> <!--[-->`);
		const each_array_1 = ensure_array_like(NODES);
		for (let $$index_1 = 0, $$length = each_array_1.length; $$index_1 < $$length; $$index_1++) {
			let node = each_array_1[$$index_1];
			const t = PT[node.type] ?? {
				label: node.type,
				color: "#5a7090",
				icon: "?"
			};
			const isDone = done.has(node.id);
			const isRun = activeId === node.id;
			const isSel = selNode?.id === node.id;
			const isPill = node.type === "trigger" || node.type === "end";
			$$renderer.push(`<div${attr_class("node svelte-1qu1gng", void 0, {
				"selected": isSel,
				"running-node": isRun
			})}${attr_style(` left: ${stringify(node.x)}px; top: ${stringify(node.y)}px; width: ${stringify(168)}px; height: ${stringify(isPill ? 32 : 38)}px; border-left: 2px solid ${stringify(isPill ? "#1e2840" : t.color)}; border-color: ${stringify(isSel ? t.color : "#1e2840")}; border-radius: ${stringify(isPill ? 16 : 6)}px; opacity: ${stringify(running && !isDone && !isRun ? .4 : 1)}; `)} role="button" tabindex="0"><span class="node-icon svelte-1qu1gng"${attr_style(`color: ${stringify(isDone ? "#3fb950" : isRun ? "#d4a017" : isPill ? "#45607f" : t.color)}`)}>${escape_html(isDone ? "✓" : isRun ? "…" : t.icon)}</span> <span class="node-label svelte-1qu1gng"${attr_style(`color: ${stringify(isDone ? "#3fb950" : isRun ? "#d4a017" : isPill ? "#45607f" : "#c5d5ee")}; font-weight: ${stringify(isSel ? 500 : 400)}`)}>${escape_html(node.label)}</span> `);
			if (!isPill && !isSel) {
				$$renderer.push("<!--[0-->");
				$$renderer.push(`<span class="node-badge svelte-1qu1gng">${escape_html(t.label.toLowerCase())}</span>`);
			} else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]--></div>`);
		}
		$$renderer.push(`<!--]--></div></div> `);
		$$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]--></div>`);
		bind_props($$props, {
			running,
			step
		});
	});
}
//#endregion
//#region src/lib/components/views/WorkflowsView.svelte
function WorkflowsView($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		$$renderer.push(`<div class="workflows-view svelte-1tuubze"><div class="coming-soon svelte-1tuubze">Workflow definitions — coming in Phase 1. Shown with mock data.</div> <div class="table-wrap svelte-1tuubze"><table class="wf-table svelte-1tuubze"><thead class="svelte-1tuubze"><tr class="svelte-1tuubze"><th class="svelte-1tuubze">Workflow</th><th class="svelte-1tuubze">Status</th><th class="svelte-1tuubze">Nodes</th><th class="svelte-1tuubze">Runs</th><th class="svelte-1tuubze">Avg Tokens</th><th class="svelte-1tuubze">Success %</th><th class="svelte-1tuubze">Last Run</th><th class="svelte-1tuubze"></th></tr></thead><tbody><!--[-->`);
		const each_array = ensure_array_like(WORKFLOWS);
		for (let $$index = 0, $$length = each_array.length; $$index < $$length; $$index++) {
			let wf = each_array[$$index];
			$$renderer.push(`<tr class="wf-row svelte-1tuubze"><td class="wf-name-cell svelte-1tuubze"><span${attr_class("status-dot svelte-1tuubze", void 0, { "active-dot": wf.status === "active" })}>●</span> ${escape_html(wf.name)}</td><td class="svelte-1tuubze"><span${attr_class("status-badge svelte-1tuubze", void 0, { "active-badge": wf.status === "active" })}>${escape_html(wf.status)}</span></td><td class="mono svelte-1tuubze">${escape_html(wf.nodes)}</td><td class="mono svelte-1tuubze">${escape_html(wf.runs)}</td><td class="mono svelte-1tuubze">${escape_html(wf.tok)}</td><td class="mono success-pct svelte-1tuubze">${escape_html(wf.ok)}%</td><td class="mono muted svelte-1tuubze">${escape_html(wf.ago)} ago</td><td class="svelte-1tuubze"><button class="open-btn svelte-1tuubze">Open</button></td></tr>`);
		}
		$$renderer.push(`<!--]--></tbody></table></div></div>`);
	});
}
//#endregion
//#region src/lib/components/views/RunsView.svelte
function RunsView($$renderer) {
	$$renderer.push(`<div class="runs-view svelte-gap518"><div class="coming-soon svelte-gap518">Live run history — coming in Phase 2.</div> <div class="table-wrap svelte-gap518"><table class="runs-table svelte-gap518"><thead class="svelte-gap518"><tr class="svelte-gap518"><th class="svelte-gap518">Trigger</th><th class="svelte-gap518">Workflow</th><th class="svelte-gap518">Status</th><th class="svelte-gap518">Duration</th><th class="svelte-gap518">Tokens</th><th class="svelte-gap518">Cost</th></tr></thead><tbody><!--[-->`);
	const each_array = ensure_array_like(RUNS);
	for (let $$index = 0, $$length = each_array.length; $$index < $$length; $$index++) {
		let run = each_array[$$index];
		$$renderer.push(`<tr class="run-row svelte-gap518"><td class="trigger-cell svelte-gap518"><div class="trigger-text svelte-gap518">${escape_html(run.trigger)}</div> <div class="trigger-ago svelte-gap518">${escape_html(run.ago)}</div></td><td class="wf-name svelte-gap518">${escape_html(run.wf)}</td><td class="svelte-gap518"><div class="status-cell svelte-gap518"><span${attr_class("status-dot svelte-gap518", void 0, {
			"dot-success": run.status === "success",
			"dot-running": run.status === "running",
			"dot-failed": run.status === "failed",
			"pulse-dot": run.status === "running"
		})}>●</span> <span${attr_class("status-text svelte-gap518", void 0, {
			"text-success": run.status === "success",
			"text-running": run.status === "running",
			"text-failed": run.status === "failed"
		})}>${escape_html(run.status)}</span></div></td><td class="mono svelte-gap518">${escape_html(run.dur)}</td><td class="mono svelte-gap518">${escape_html(run.tok)}</td><td class="mono svelte-gap518">${escape_html(run.cost)}</td></tr>`);
	}
	$$renderer.push(`<!--]--></tbody></table></div></div>`);
}
//#endregion
//#region src/routes/+page.svelte
function _page($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		var $$store_subs;
		let data = $$props["data"];
		const runCtx = getContext("run");
		onDestroy(() => disconnectSSE());
		const visiblePrimitives = derived([primitives, filters], ([$primitives, $filters]) => {
			return $primitives.filter((p) => {
				const scopeKey = p.scope === "project" ? "project" : p.scope === "user" ? "user" : p.isDev ? "plugin-dev" : "plugin-installed";
				const scopeOk = $filters.scopes.has(scopeKey);
				const typeOk = !$filters.activeType || $filters.activeType === "all" || p.type === $filters.activeType;
				return scopeOk && typeOk;
			});
		});
		const grouped = derived(visiblePrimitives, ($visible) => {
			const g = {
				agentmd: [],
				agent: [],
				skill: [],
				procedure: [],
				mcp: [],
				hook: [],
				command: []
			};
			for (const p of $visible) {
				if (!(p.type in g)) continue;
				const type = p.type;
				let key;
				let label;
				if (p.scope === "project") {
					key = "project";
					label = "Project";
				} else if (p.scope === "user") {
					key = "user";
					label = "User";
				} else {
					key = `plugin:${p.pluginName ?? "unknown"}`;
					label = `${p.pluginName ?? "unknown"}${p.isDev ? " (dev)" : ""}`;
				}
				let section = g[type].find((s) => s.key === key);
				if (!section) {
					section = {
						key,
						label,
						primitives: []
					};
					g[type].push(section);
				}
				section.primitives.push(p);
			}
			const order = (k) => k === "project" ? 0 : k === "user" ? 1 : 2;
			for (const type of Object.keys(g)) g[type].sort((a, b) => order(a.key) - order(b.key) || a.label.localeCompare(b.label));
			return g;
		});
		let collapsed = /* @__PURE__ */ new Set();
		if (store_get($$store_subs ??= {}, "$activeView", activeView) === "composer") {
			$$renderer.push("<!--[0-->");
			ComposerView($$renderer, {
				running: store_get($$store_subs ??= {}, "$runCtx", runCtx)?.running ?? false,
				step: store_get($$store_subs ??= {}, "$runCtx", runCtx)?.step ?? -1
			});
		} else if (store_get($$store_subs ??= {}, "$activeView", activeView) === "primitives") {
			$$renderer.push("<!--[1-->");
			$$renderer.push(`<main class="prims-main svelte-1uha8ag"><!--[-->`);
			const each_array = ensure_array_like(PRIMITIVE_TYPES);
			for (let $$index_2 = 0, $$length = each_array.length; $$index_2 < $$length; $$index_2++) {
				let type = each_array[$$index_2];
				const sections = store_get($$store_subs ??= {}, "$grouped", grouped)[type];
				if (sections.length > 0) {
					$$renderer.push("<!--[0-->");
					const total = sections.reduce((n, s) => n + s.primitives.length, 0);
					$$renderer.push(`<section class="type-section svelte-1uha8ag"${attr("id", `section-${stringify(type)}`)}><div class="type-header svelte-1uha8ag"><span class="type-dot svelte-1uha8ag"${attr_style(`background: var(--color-primitive-${stringify(type)})`)}></span> <h2 class="type-title svelte-1uha8ag">${escape_html(PRIMITIVE_ICONS[type])} ${escape_html(PRIMITIVE_LABELS[type])}</h2> <span class="type-count svelte-1uha8ag">(${escape_html(total)})</span></div> <!--[-->`);
					const each_array_1 = ensure_array_like(sections);
					for (let $$index_1 = 0, $$length = each_array_1.length; $$index_1 < $$length; $$index_1++) {
						let section = each_array_1[$$index_1];
						const colKey = `${type}:${section.key}`;
						const open = !collapsed.has(colKey);
						$$renderer.push(`<div class="scope-section svelte-1uha8ag"><button class="scope-header svelte-1uha8ag"><span${attr_class("scope-chevron svelte-1uha8ag", void 0, { "open": open })}>${escape_html(open ? "▾" : "▸")}</span> <span class="scope-label svelte-1uha8ag">${escape_html(section.label)}</span> <span class="type-count svelte-1uha8ag">(${escape_html(section.primitives.length)})</span></button> `);
						if (open) {
							$$renderer.push("<!--[0-->");
							$$renderer.push(`<div class="card-grid scope-grid svelte-1uha8ag"><!--[-->`);
							const each_array_2 = ensure_array_like(section.primitives);
							for (let $$index = 0, $$length = each_array_2.length; $$index < $$length; $$index++) {
								let primitive = each_array_2[$$index];
								Card($$renderer, {
									primitive,
									highlighted: store_get($$store_subs ??= {}, "$lastUpdatedId", lastUpdatedId) === primitive.id
								});
							}
							$$renderer.push(`<!--]--></div>`);
						} else $$renderer.push("<!--[-1-->");
						$$renderer.push(`<!--]--></div>`);
					}
					$$renderer.push(`<!--]--></section>`);
				} else $$renderer.push("<!--[-1-->");
				$$renderer.push(`<!--]-->`);
			}
			$$renderer.push(`<!--]--> `);
			if (store_get($$store_subs ??= {}, "$visiblePrimitives", visiblePrimitives).length === 0) {
				$$renderer.push("<!--[0-->");
				$$renderer.push(`<p class="empty-state svelte-1uha8ag">No primitives match the current filters.</p>`);
			} else $$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]--></main> `);
			$$renderer.push("<!--[-1-->");
			$$renderer.push(`<!--]--> `);
			NewPrimitiveModal($$renderer, {});
			$$renderer.push(`<!---->`);
		} else if (store_get($$store_subs ??= {}, "$activeView", activeView) === "workflows") {
			$$renderer.push("<!--[2-->");
			WorkflowsView($$renderer, {});
		} else if (store_get($$store_subs ??= {}, "$activeView", activeView) === "runs") {
			$$renderer.push("<!--[3-->");
			RunsView($$renderer, {});
		} else $$renderer.push("<!--[-1-->");
		$$renderer.push(`<!--]-->`);
		if ($$store_subs) unsubscribe_stores($$store_subs);
		bind_props($$props, { data });
	});
}
//#endregion
export { _page as default };
