<script lang="ts">
	import { NODES, EDGES, PT, NW, NH, CW, CH, RUN_SEQ, type NodeDef } from '$lib/mock.js';

	export let running = false;
	export let step = -1;

	let selNode: NodeDef | null = null;
	let bannerDismissed = false;

	$: done = new Set(RUN_SEQ.slice(0, Math.max(0, step)));
	$: activeId = step >= 0 && step < RUN_SEQ.length ? RUN_SEQ[step] : null;

	function ePath(e: typeof EDGES[0]): string {
		const fn = NODES.find((n) => n.id === e.from);
		const tn = NODES.find((n) => n.id === e.to);
		if (!fn || !tn) return '';
		if (e.loop) {
			const fy = fn.y + NH / 2, fx = fn.x + NW;
			const ty = tn.y + NH / 2, tx = tn.x + NW;
			return `M ${fx} ${fy} C ${fx + 80} ${fy} ${tx + 80} ${ty} ${tx} ${ty}`;
		}
		const fx = fn.x + NW / 2, fy = fn.y + NH;
		const tx = tn.x + NW / 2, ty = tn.y;
		const my = (fy + ty) / 2;
		return `M ${fx} ${fy} C ${fx} ${my} ${tx} ${my} ${tx} ${ty}`;
	}

	function eMid(e: typeof EDGES[0]): { x: number; y: number } {
		const fn = NODES.find((n) => n.id === e.from);
		const tn = NODES.find((n) => n.id === e.to);
		if (!fn || !tn) return { x: 0, y: 0 };
		if (e.loop) return { x: fn.x + NW + 52, y: (fn.y + tn.y) / 2 + NH / 2 };
		return { x: (fn.x + tn.x) / 2 + NW / 2, y: (fn.y + NH + tn.y) / 2 };
	}

	function edgeSt(e: typeof EDGES[0]): 'idle' | 'pending' | 'active' | 'done' {
		if (step < 0) return 'idle';
		const fi = RUN_SEQ.indexOf(e.from), ti = RUN_SEQ.indexOf(e.to);
		const eff = fi >= 0 ? fi : ti >= 0 ? ti - 1 : -1;
		if (eff < 0) return 'idle';
		if (eff < step - 1) return 'done';
		if (eff === step - 1) return 'active';
		return 'pending';
	}

	const cfgMap: Record<string, [string, string][]> = {
		agentmd:   [['Path','CLAUDE.md'],['Sections','Stack · Conventions · Arch'],['Reload','on session start']],
		procedure: [['Runtime','uv run'],['Args','–depth 3 –focus src/'],['Output','JSON stdout'],['Timeout','30s']],
		skill:     [['Output','JSON spec object'],['Temp','0.2'],['Max tokens','2048']],
		command:   [['Trigger','/spec:create'],['Args','[ticket-id]'],['Output','.specs/{ticket}.md']],
		agent:     [['Agent.md','spec-agent.md'],['Mode','Architect'],['Max turns','12'],['Tools','read · mcp:filesystem']],
		mcp:       [['Server','@anthropic/filesystem'],['Root','./'],['Allowed','src/ · tests/ · .specs/']],
		mode:      [['Allowed','read · mcp:filesystem'],['Forbidden','write · bash']],
		hook:      [['Event','PostToolCall'],['Filter','Write'],['Script','lint-on-write.py'],['On fail','block']],
		cli:       [['Command','ruff check –fix $FILES'],['CWD','project root'],['Exit on err','true']],
		condition: [['Check','.specs/ directory'],['Yes path','Spec Writer'],['No path','/spec:create']],
		trigger:   [['Source','Linear webhook'],['Filter','status: In Progress']],
		end:       [['Actions','Create PR · update Linear'],['Notify','#dev-updates']],
	};

	const hints: Record<string, string> = {
		agent:     'Cache spec output if this agent reads the same context repeatedly. Add a hash-check procedure before this node.',
		hook:      'Debounce if files are written in rapid succession. Current avg overhead: +1.2s/write.',
		procedure: 'Prune output aggressively — this node sets the token budget for all downstream agents. Target <4k out.',
		condition: 'Consider a fast pre-check script before this to make the branch deterministic without a Claude call.',
	};
</script>

<div class="composer-wrap">
	<!-- Scrollable canvas area -->
	<div class="canvas-scroll">
		{#if !bannerDismissed}
			<div class="canvas-banner">
				Composer — mock data. Live execution coming in Phase 2.
				<button class="dismiss" on:click={() => (bannerDismissed = true)}>×</button>
			</div>
		{/if}

		<div class="canvas-inner" style="width: {CW}px; height: {CH}px;">
			<!-- SVG: grid + edges -->
			<svg
				style="position: absolute; inset: 0; width: {CW}px; height: {CH}px; pointer-events: none;"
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
				</defs>
				<rect width="100%" height="100%" fill="url(#g)" />

				{#each EDGES as e}
					{@const st = edgeSt(e)}
					{@const col = st === 'active' ? '#d4a017' : st === 'done' ? '#3fb950' : '#1e2840'}
					{@const mk = st === 'active' ? 'url(#mr)' : st === 'done' ? 'url(#md)' : 'url(#ma)'}
					{@const mid = eMid(e)}
					<g>
						<path
							d={ePath(e)}
							fill="none"
							stroke={col}
							stroke-width={st === 'active' ? 1.5 : 1}
							stroke-dasharray={st === 'active' ? '10 5' : undefined}
							style={st === 'active' ? 'animation: flow .6s linear infinite' : ''}
							marker-end={mk}
							opacity={st === 'pending' ? 0.2 : st === 'idle' ? 0.4 : 1}
						/>
						{#if e.label}
							{@const lx = mid.x}
							{@const ly = mid.y}
							<rect
								x={lx - 14} y={ly - 8} width={28} height={14} rx={3}
								fill="#090c13"
								stroke={e.br === 'yes' ? '#3fb950' : e.br === 'no' ? '#f85149' : '#1e2840'}
								stroke-width={0.5}
							/>
							<text
								x={lx} y={ly + 1}
								text-anchor="middle"
								dominant-baseline="middle"
								font-size="8"
								fill={e.br === 'yes' ? '#3fb950' : e.br === 'no' ? '#f85149' : '#45607f'}
								font-family="'IBM Plex Mono',monospace"
								font-weight="500"
							>{e.label}</text>
						{/if}
					</g>
				{/each}
			</svg>

			<!-- Nodes -->
			{#each NODES as node}
				{@const t = PT[node.type] ?? { label: node.type, color: '#5a7090', icon: '?' }}
				{@const isDone = done.has(node.id)}
				{@const isRun = activeId === node.id}
				{@const isSel = selNode?.id === node.id}
				{@const isPill = node.type === 'trigger' || node.type === 'end'}
				<div
					class="node"
					class:selected={isSel}
					class:running-node={isRun}
					style="
						left: {node.x}px;
						top: {node.y}px;
						width: {NW}px;
						height: {isPill ? 32 : NH}px;
						border-left: 2px solid {isPill ? '#1e2840' : t.color};
						border-color: {isSel ? t.color : '#1e2840'};
						border-radius: {isPill ? 16 : 6}px;
						opacity: {running && !isDone && !isRun ? 0.4 : 1};
					"
					role="button"
					tabindex="0"
					on:click={() => (selNode = isSel ? null : node)}
					on:keydown={(e) => e.key === 'Enter' && (selNode = isSel ? null : node)}
				>
					<span class="node-icon" style="color: {isDone ? '#3fb950' : isRun ? '#d4a017' : isPill ? '#45607f' : t.color}">
						{isDone ? '✓' : isRun ? '…' : t.icon}
					</span>
					<span class="node-label" style="color: {isDone ? '#3fb950' : isRun ? '#d4a017' : isPill ? '#45607f' : '#c5d5ee'}; font-weight: {isSel ? 500 : 400}">
						{node.label}
					</span>
					{#if !isPill && !isSel}
						<span class="node-badge">{t.label.toLowerCase()}</span>
					{/if}
				</div>
			{/each}
		</div>
	</div>

	<!-- Node inspector -->
	{#if selNode}
		{@const t = PT[selNode.type] ?? { label: selNode.type, color: '#5a7090', icon: '?' }}
		{@const conns = EDGES.filter((e) => e.from === selNode?.id || e.to === selNode?.id)}
		<div class="node-inspector">
			<!-- Header -->
			<div class="insp-header">
				<div class="insp-icon" style="background: {t.color}22; color: {t.color}">{t.icon}</div>
				<div class="insp-title">
					<div class="insp-label">{selNode.label}</div>
					<div class="insp-type" style="color: {t.color}">{t.label}</div>
				</div>
				<button class="insp-close" on:click={() => (selNode = null)}>×</button>
			</div>

			<!-- Body -->
			<div class="insp-body">
				<!-- Config -->
				<div class="insp-section">
					<div class="insp-section-label">CONFIG</div>
					{#each cfgMap[selNode.type] ?? [] as [k, v]}
						<div class="kv">
							<span class="kv-key">{k}</span>
							<span class="kv-val">{v}</span>
						</div>
					{/each}
				</div>

				<!-- Connections -->
				{#if conns.length > 0}
					<div class="insp-section">
						<div class="insp-section-label">CONNECTIONS</div>
						{#each conns as e}
							{@const otherId = e.from === selNode?.id ? e.to : e.from}
							{@const other = NODES.find((n) => n.id === otherId)}
							{@const isOut = e.from === selNode?.id}
							{#if other}
								{@const ot = PT[other.type] ?? { label: other.type, color: '#5a7090', icon: '?' }}
								<div class="conn-row">
									<span class="conn-dir">{isOut ? '→' : '←'}</span>
									<span class="conn-icon" style="color: {ot.color}">{ot.icon}</span>
									<span class="conn-name">{other.label}</span>
									{#if e.label}
										<span
											class="conn-badge"
											style="color: {e.br === 'yes' ? '#3fb950' : e.br === 'no' ? '#f85149' : '#45607f'}"
										>{e.label}</span>
									{/if}
								</div>
							{/if}
						{/each}
					</div>
				{/if}

				<!-- Hint -->
				{#if hints[selNode.type]}
					<div class="insp-section">
						<div class="insp-section-label">HINT</div>
						<div class="hint-text">{hints[selNode.type]}</div>
					</div>
				{/if}
			</div>

			<!-- Footer -->
			<div class="insp-footer">
				<button class="edit-btn">Edit</button>
				<button class="configure-btn" style="border-color: {t.color}30; background: {t.color}10; color: {t.color}">Configure</button>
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

	.canvas-banner {
		position: sticky;
		top: 0;
		z-index: 10;
		font-size: 11px;
		color: #d4a017;
		background: rgba(212, 160, 23, 0.07);
		border-bottom: 1px solid rgba(212, 160, 23, 0.15);
		padding: 5px 14px;
		display: flex;
		align-items: center;
		justify-content: space-between;
	}

	.dismiss {
		background: transparent;
		border: none;
		color: #d4a017;
		cursor: pointer;
		font-size: 16px;
		line-height: 1;
		padding: 0 2px;
	}

	.canvas-inner {
		position: relative;
	}

	.node {
		position: absolute;
		background: #141925;
		border: 1px solid #1e2840;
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

	.node.running-node {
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

	.hint-text {
		font-size: 10px;
		color: #45607f;
		line-height: 1.65;
		border-left: 2px solid rgba(212, 160, 23, 0.4);
		padding-left: 8px;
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
		cursor: pointer;
		font-family: 'IBM Plex Sans', sans-serif;
	}

	.edit-btn:hover { color: #c5d5ee; border-color: #28364f; }

	.configure-btn {
		flex: 1;
		padding: 5px;
		border-radius: 5px;
		border: 1px solid;
		font-size: 11px;
		cursor: pointer;
		font-weight: 500;
		font-family: 'IBM Plex Sans', sans-serif;
	}
</style>
