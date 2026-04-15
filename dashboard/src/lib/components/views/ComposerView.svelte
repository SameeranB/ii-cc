<script lang="ts">
	import { onMount, onDestroy } from 'svelte';
	import { selectedPipeline, currentRunSeq } from '$lib/stores/view.js';
	import { activeProject } from '$lib/stores/projects.js';
	import { NW, NH, GATE_W, GATE_H } from '$lib/pipelines/layout.js';
	import type { PositionedNode } from '$lib/pipelines/layout.js';
	import type { GraphEdge } from '$lib/pipelines/toGraph.js';
	import type { GraphWithPositions } from '$lib/pipelines/layout.js';

	export let running = false;
	export let step = -1;

	// ─── Palette for step types ──────────────────────────────────────────────
	const PT: Record<string, { label: string; color: string; icon: string }> = {
		procedure: { label: 'Procedure', color: '#4493f8', icon: '⚙' },
		subagent:  { label: 'Subagent',  color: '#a371f7', icon: '◈' },
		skill:     { label: 'Skill',     color: '#3fb950', icon: '✦' },
		command:   { label: 'Command',   color: '#d2a679', icon: '⌘' },
		input:     { label: 'Input',     color: '#d4a017', icon: '?' },
		gate:      { label: 'Verify',    color: '#58a6ff', icon: '✓' },
	};

	// ─── Graph data ──────────────────────────────────────────────────────────
	let graph: GraphWithPositions | null = null;
	let loadError: string | null = null;
	let selNode: PositionedNode | null = null;
	let eventSource: EventSource | null = null;

	async function loadGraph(name: string) {
		try {
			const rootParam = $activeProject ? `?root=${encodeURIComponent($activeProject.root)}` : '';
			const res = await fetch(`/api/pipelines/${encodeURIComponent(name)}${rootParam}`);
			if (!res.ok) {
				loadError = `Pipeline "${name}" not found`;
				graph = null;
				currentRunSeq.set([]);
				return;
			}
			const data = await res.json();
			graph = data.graph as GraphWithPositions;
			loadError = null;
			currentRunSeq.set(graph.runSeq);
		} catch (err) {
			loadError = String(err);
			graph = null;
			currentRunSeq.set([]);
		}
	}

	// React to pipeline selection
	$: if ($selectedPipeline) {
		loadGraph($selectedPipeline);
	} else {
		graph = null;
		loadError = null;
		currentRunSeq.set([]);
	}

	// SSE: reload graph when the selected pipeline file changes
	onMount(() => {
		eventSource = new EventSource('/api/events');
		eventSource.onmessage = (e) => {
			try {
				const event = JSON.parse(e.data);
				if (
					(event.type === 'pipeline:changed' || event.type === 'pipeline:deleted') &&
					event.pipelineName === $selectedPipeline
				) {
					if (event.type === 'pipeline:deleted') {
						graph = null;
						currentRunSeq.set([]);
					} else {
						loadGraph($selectedPipeline!);
					}
				}
			} catch {
				// ignore
			}
		};
	});

	onDestroy(() => {
		eventSource?.close();
	});

	// ─── Animation helpers ───────────────────────────────────────────────────
	$: runSeq = $currentRunSeq;
	$: done = new Set(runSeq.slice(0, Math.max(0, step)));
	$: activeId = step >= 0 && step < runSeq.length ? runSeq[step] : null;

	function nodeById(id: string): PositionedNode | undefined {
		return graph?.nodes.find((n) => n.id === id);
	}

	function ePath(e: GraphEdge): string {
		const fn = nodeById(e.from);
		const tn = nodeById(e.to);
		if (!fn || !tn) return '';
		const fw = fn.type === 'gate' ? GATE_W : NW;
		const fh = fn.type === 'gate' ? GATE_H : NH;
		const tw = tn.type === 'gate' ? GATE_W : NW;
		const fx = fn.x + fw / 2, fy = fn.y + fh;
		const tx = tn.x + tw / 2, ty = tn.y;
		const my = (fy + ty) / 2;
		return `M ${fx} ${fy} C ${fx} ${my} ${tx} ${my} ${tx} ${ty}`;
	}

	function eMid(e: GraphEdge): { x: number; y: number } {
		const fn = nodeById(e.from);
		const tn = nodeById(e.to);
		if (!fn || !tn) return { x: 0, y: 0 };
		const fw = fn.type === 'gate' ? GATE_W : NW;
		const fh = fn.type === 'gate' ? GATE_H : NH;
		const tw = tn.type === 'gate' ? GATE_W : NW;
		return {
			x: (fn.x + fw / 2 + tn.x + tw / 2) / 2,
			y: (fn.y + fh + tn.y) / 2
		};
	}

	function edgeSt(e: GraphEdge): 'idle' | 'pending' | 'active' | 'done' {
		if (step < 0) return 'idle';
		const fi = runSeq.indexOf(e.from), ti = runSeq.indexOf(e.to);
		const eff = fi >= 0 ? fi : ti >= 0 ? ti - 1 : -1;
		if (eff < 0) return 'idle';
		if (eff < step - 1) return 'done';
		if (eff === step - 1) return 'active';
		return 'pending';
	}

	function edgeColor(st: string, kind: string): string {
		if (st === 'active') return '#d4a017';
		if (st === 'done') return '#3fb950';
		if (kind === 'on_fail') return '#f85149';
		return '#1e2840';
	}

	const cfgMap: Record<string, [string, string][]> = {
		procedure: [['Runtime', 'uv run'], ['Timeout', '30s']],
		subagent:  [['Mode', 'Agent'], ['Max turns', '12']],
		skill:     [['Temp', '0.2'], ['Max tokens', '2048']],
		command:   [['Trigger', '/command'], ['Output', 'stdout']],
		input:     [['Kind', 'interactive'], ['Blocks', 'until answered']],
		gate:      [['Type', 'Verify procedure'], ['Runs', 'after step body']],
	};

	const CW = 820;

	function procedureNameOf(n: PositionedNode): string {
		return n.type === 'gate' ? n.procedureName : '';
	}
</script>

<div class="composer-wrap">
	<div class="canvas-scroll">
		{#if !$selectedPipeline}
			<div class="empty-state">
				<div class="empty-title">No pipeline selected</div>
				<div class="empty-sub">Select a pipeline from the sidebar.</div>
			</div>
		{:else if loadError}
			<div class="empty-state">
				<div class="empty-title error">{loadError}</div>
			</div>
		{:else if !graph}
			<div class="empty-state">
				<div class="empty-title">Loading…</div>
			</div>
		{:else}
			{@const canvasH = graph.canvasHeight}
			<div class="canvas-inner" style="width: {CW}px; height: {canvasH}px;">
				<!-- SVG: grid + edges -->
				<svg
					style="position: absolute; inset: 0; width: {CW}px; height: {canvasH}px; pointer-events: none;"
					overflow="visible"
				>
					<defs>
						<pattern id="g" width="20" height="20" patternUnits="userSpaceOnUse">
							<circle cx=".5" cy=".5" r=".5" fill="#131c30" />
						</pattern>
						<marker id="ma" markerWidth="5" markerHeight="5" refX="4" refY="2.5" orient="auto">
							<path d="M0,0 L0,5 L5,2.5 z" fill="#1e2840" />
						</marker>
						<marker id="md" markerWidth="5" markerHeight="5" refX="4" refY="2.5" orient="auto">
							<path d="M0,0 L0,5 L5,2.5 z" fill="#3fb950" />
						</marker>
						<marker id="mr" markerWidth="5" markerHeight="5" refX="4" refY="2.5" orient="auto">
							<path d="M0,0 L0,5 L5,2.5 z" fill="#d4a017" />
						</marker>
						<marker id="mf" markerWidth="5" markerHeight="5" refX="4" refY="2.5" orient="auto">
							<path d="M0,0 L0,5 L5,2.5 z" fill="#f85149" />
						</marker>
					</defs>
					<rect width="100%" height="100%" fill="url(#g)" />

					{#each graph.edges as e}
						{@const st = edgeSt(e)}
						{@const col = edgeColor(st, e.kind)}
						{@const mk = st === 'active' ? 'url(#mr)' : st === 'done' ? 'url(#md)' : e.kind === 'on_fail' ? 'url(#mf)' : 'url(#ma)'}
						{@const mid = eMid(e)}
						<g>
							<path
								d={ePath(e)}
								fill="none"
								stroke={col}
								stroke-width={st === 'active' ? 1.5 : 1}
								stroke-dasharray={st === 'active' ? '10 5' : e.kind === 'on_fail' ? '4 3' : undefined}
								style={st === 'active' ? 'animation: flow .6s linear infinite' : ''}
								marker-end={mk}
								opacity={st === 'pending' ? 0.2 : st === 'idle' ? 0.4 : 1}
							/>
							{#if e.label}
								{@const lx = mid.x}
								{@const ly = mid.y}
								<title>{e.titleLabel ?? e.label}</title>
								<rect
									x={lx - 28} y={ly - 8} width={56} height={14} rx={3}
									fill="#090c13"
									stroke={e.kind === 'on_fail' ? '#f85149' : '#1e2840'}
									stroke-width={0.5}
								/>
								<text
									x={lx} y={ly + 1}
									text-anchor="middle"
									dominant-baseline="middle"
									font-size="8"
									fill={e.kind === 'on_fail' ? '#f85149' : '#45607f'}
									font-family="'IBM Plex Mono',monospace"
									font-weight="500"
								>{e.label}</text>
							{/if}
						</g>
					{/each}
				</svg>

				<!-- Step nodes -->
				{#each graph.nodes.filter(n => n.type === 'step') as node}
					{@const t = PT[node.stepType] ?? PT.procedure}
					{@const isDone = done.has(node.id)}
					{@const isRun = activeId === node.id}
					{@const isSel = selNode?.id === node.id}
					<div
						class="node"
						class:selected={isSel}
						class:running-node={isRun}
						style="
							left: {node.x}px;
							top: {node.y}px;
							width: {NW}px;
							height: {NH}px;
							border-left: 2px solid {t.color};
							border-color: {isSel ? t.color : '#1e2840'};
							opacity: {running && !isDone && !isRun ? 0.4 : 1};
						"
						role="button"
						tabindex="0"
						on:click={() => (selNode = isSel ? null : node)}
						on:keydown={(e) => e.key === 'Enter' && (selNode = isSel ? null : node)}
					>
						<span class="node-icon" style="color: {isDone ? '#3fb950' : isRun ? '#d4a017' : t.color}">
							{isDone ? '✓' : isRun ? '…' : t.icon}
						</span>
						<span class="node-label" style="color: {isDone ? '#3fb950' : isRun ? '#d4a017' : '#c5d5ee'}; font-weight: {isSel ? 500 : 400}">
							{node.id}
						</span>
						{#if !isSel}
							<span class="node-badge">{t.label.toLowerCase()}</span>
						{/if}
					</div>
				{/each}

				<!-- Gate nodes (diamond) -->
				{#each graph.nodes.filter(n => n.type === 'gate') as node}
					{@const isDone = done.has(node.id)}
					{@const isRun = activeId === node.id}
					{@const isSel = selNode?.id === node.id}
					{@const gateColor = isDone ? '#3fb950' : isRun ? '#d4a017' : '#58a6ff'}
					<div
						class="gate-node"
						class:running-node={isRun}
						style="
							left: {node.x}px;
							top: {node.y}px;
							width: {GATE_W}px;
							height: {GATE_H}px;
							border-color: {isSel ? gateColor : '#1e2840'};
							opacity: {running && !isDone && !isRun ? 0.4 : 1};
						"
						role="button"
						tabindex="0"
						title={procedureNameOf(node)}
						on:click={() => (selNode = isSel ? null : node)}
						on:keydown={(e) => e.key === 'Enter' && (selNode = isSel ? null : node)}
					>
						<span class="gate-icon" style="color: {gateColor}">
							{isDone ? '✓' : isRun ? '…' : '✓'}
						</span>
					</div>
				{/each}
			</div>
		{/if}
	</div>

	<!-- Node inspector -->
	{#if selNode && graph}
		{@const isGate = selNode.type === 'gate'}
		{@const stepType = selNode.type === 'step' ? selNode.stepType : 'gate'}
		{@const t = PT[stepType] ?? PT.procedure}
		{@const conns = graph.edges.filter((e) => e.from === selNode?.id || e.to === selNode?.id)}
		<div class="node-inspector">
			<div class="insp-header">
				<div class="insp-icon" style="background: {t.color}22; color: {t.color}">{t.icon}</div>
				<div class="insp-title">
					<div class="insp-label">{isGate ? procedureNameOf(selNode) : selNode.id}</div>
					<div class="insp-type" style="color: {t.color}">{t.label}</div>
				</div>
				<button class="insp-close" on:click={() => (selNode = null)}>×</button>
			</div>

			<div class="insp-body">
				<div class="insp-section">
					<div class="insp-section-label">CONFIG</div>
					{#each cfgMap[stepType] ?? [] as [k, v]}
						<div class="kv">
							<span class="kv-key">{k}</span>
							<span class="kv-val">{v}</span>
						</div>
					{/each}
					{#if isGate}
						<div class="kv">
							<span class="kv-key">Procedure</span>
							<span class="kv-val">{procedureNameOf(selNode)}</span>
						</div>
					{/if}
				</div>

				{#if conns.length > 0}
					<div class="insp-section">
						<div class="insp-section-label">CONNECTIONS</div>
						{#each conns as e}
							{@const otherId = e.from === selNode?.id ? e.to : e.from}
							{@const other = graph.nodes.find((n) => n.id === otherId)}
							{@const isOut = e.from === selNode?.id}
							{#if other}
								{@const otherType = other.type === 'step' ? other.stepType : 'gate'}
								{@const ot = PT[otherType] ?? PT.procedure}
								<div class="conn-row">
									<span class="conn-dir">{isOut ? '→' : '←'}</span>
									<span class="conn-icon" style="color: {ot.color}">{ot.icon}</span>
									<span class="conn-name">{other.id}</span>
									{#if e.label}
										<span
											class="conn-badge"
											style="color: {e.kind === 'on_fail' ? '#f85149' : '#45607f'}"
											title={e.titleLabel ?? e.label}
										>{e.label}</span>
									{/if}
								</div>
							{/if}
						{/each}
					</div>
				{/if}
			</div>

			<div class="insp-footer">
				<button class="edit-btn" disabled>Edit</button>
				<button class="configure-btn" style="border-color: {t.color}30; background: {t.color}10; color: {t.color}" disabled>Configure</button>
			</div>
		</div>
	{/if}
</div>

<style>
	.composer-wrap {
		flex: 1;
		display: flex;
		overflow: hidden;
	}

	.canvas-scroll {
		flex: 1;
		overflow: auto;
		background: #090c13;
		position: relative;
	}

	.empty-state {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		height: 100%;
		gap: 8px;
	}

	.empty-title {
		font-size: 13px;
		color: #45607f;
	}

	.empty-title.error {
		color: #f85149;
	}

	.empty-sub {
		font-size: 11px;
		color: #2d3f5a;
	}

	.canvas-inner {
		position: relative;
	}

	/* Step node */
	.node {
		position: absolute;
		background: #141925;
		border: 1px solid #1e2840;
		border-radius: 6px;
		display: flex;
		align-items: center;
		padding: 0 10px 0 9px;
		cursor: pointer;
		transition: all 0.12s ease;
		user-select: none;
		box-sizing: border-box;
	}

	.node:hover {
		border-color: #28364f !important;
		background: #141925;
	}

	.node.selected {
		background: #141925;
	}

	.node.running-node, .gate-node.running-node {
		animation: runGlow 1.2s ease infinite;
	}

	.node-icon {
		font-size: 11px;
		font-family: 'IBM Plex Mono', monospace;
		width: 16px;
		flex-shrink: 0;
		text-align: center;
	}

	.node-label {
		flex: 1;
		font-size: 11px;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		margin-left: 7px;
		margin-right: 4px;
	}

	.node-badge {
		font-size: 8px;
		font-family: 'IBM Plex Mono', monospace;
		color: #45607f;
		flex-shrink: 0;
	}

	/* Gate node — diamond */
	.gate-node {
		position: absolute;
		background: #141925;
		border: 1px solid #1e2840;
		display: flex;
		align-items: center;
		justify-content: center;
		cursor: pointer;
		user-select: none;
		box-sizing: border-box;
		transform: rotate(45deg);
	}

	.gate-node:hover {
		border-color: #58a6ff;
	}

	.gate-icon {
		font-size: 9px;
		transform: rotate(-45deg);
	}

	/* Inspector */
	.node-inspector {
		width: 256px;
		background: #10141e;
		border-left: 1px solid #1e2840;
		display: flex;
		flex-direction: column;
		flex-shrink: 0;
		animation: slideR 0.15s ease;
	}

	.insp-header {
		padding: 10px 12px;
		border-bottom: 1px solid #1e2840;
		display: flex;
		align-items: center;
		gap: 10px;
	}

	.insp-icon {
		width: 26px;
		height: 26px;
		border-radius: 6px;
		display: flex;
		align-items: center;
		justify-content: center;
		font-size: 13px;
		flex-shrink: 0;
	}

	.insp-title {
		flex: 1;
		min-width: 0;
	}

	.insp-label {
		font-size: 12px;
		font-weight: 500;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		color: #c5d5ee;
	}

	.insp-type {
		font-size: 9px;
		font-family: 'IBM Plex Mono', monospace;
		margin-top: 1px;
	}

	.insp-close {
		background: transparent;
		border: none;
		color: #45607f;
		cursor: pointer;
		font-size: 16px;
		line-height: 1;
		padding: 2px;
	}

	.insp-close:hover { color: #c5d5ee; }

	.insp-body {
		flex: 1;
		overflow-y: auto;
		padding: 12px;
	}

	.insp-section {
		margin-bottom: 16px;
	}

	.insp-section-label {
		font-size: 9px;
		color: #45607f;
		font-family: 'IBM Plex Mono', monospace;
		letter-spacing: 0.08em;
		margin-bottom: 7px;
	}

	.kv {
		display: flex;
		flex-direction: column;
		margin-bottom: 6px;
	}

	.kv-key {
		font-size: 9px;
		color: #45607f;
		margin-bottom: 2px;
	}

	.kv-val {
		font-size: 10px;
		font-family: 'IBM Plex Mono', monospace;
		color: #c5d5ee;
		background: #141925;
		border: 1px solid #1e2840;
		border-radius: 4px;
		padding: 3px 7px;
		word-break: break-all;
	}

	.conn-row {
		display: flex;
		align-items: center;
		gap: 6px;
		margin-bottom: 5px;
	}

	.conn-dir {
		font-size: 9px;
		color: #45607f;
		font-family: 'IBM Plex Mono', monospace;
		width: 10px;
	}

	.conn-icon {
		font-size: 9px;
	}

	.conn-name {
		font-size: 10px;
		color: #c5d5ee;
		flex: 1;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.conn-badge {
		font-size: 8px;
		padding: 1px 5px;
		border-radius: 3px;
		background: #1a2132;
		font-family: 'IBM Plex Mono', monospace;
		flex-shrink: 0;
	}

	.insp-footer {
		padding: 8px 12px;
		border-top: 1px solid #1e2840;
		display: flex;
		gap: 6px;
	}

	.edit-btn {
		flex: 1;
		padding: 5px;
		border-radius: 5px;
		border: 1px solid #1e2840;
		background: transparent;
		color: #45607f;
		font-size: 11px;
		cursor: not-allowed;
		font-family: 'IBM Plex Sans', sans-serif;
	}

	.configure-btn {
		flex: 1;
		padding: 5px;
		border-radius: 5px;
		border: 1px solid;
		font-size: 11px;
		cursor: not-allowed;
		font-weight: 500;
		font-family: 'IBM Plex Sans', sans-serif;
	}
</style>
