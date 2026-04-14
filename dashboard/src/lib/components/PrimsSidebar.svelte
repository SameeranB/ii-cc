<script lang="ts">
	import { filters } from '$lib/stores/filters.js';
	import { primitives as primitivesStore } from '$lib/stores/primitives.js';
	import { derived } from 'svelte/store';
	import { PRIMITIVE_TYPES, PRIMITIVE_LABELS, PRIMITIVE_ICONS } from '$lib/types.js';
	import type { PrimitiveType } from '$lib/types.js';

	// activeType — stored locally, exported via event
	let activeType: PrimitiveType | 'all' = 'all';

	const groups: Record<string, PrimitiveType[]> = {
		Context:      ['agentmd'],
		Intelligence: ['agent', 'skill'],
		Execution:    ['procedure'],
		Tools:        ['mcp'],
		Control:      ['hook', 'command'],
	};

	const typeColors: Record<PrimitiveType, string> = {
		agentmd:   '#34d399',
		agent:     '#818cf8',
		skill:     '#a78bfa',
		procedure: '#2dd4bf',
		mcp:       '#fb923c',
		hook:      '#fbbf24',
		command:   '#60a5fa',
	};

	// Count per type from full list
	const typeCounts = derived(primitivesStore, ($all) => {
		const c: Record<string, number> = {};
		for (const t of PRIMITIVE_TYPES) c[t] = 0;
		for (const p of $all) c[p.type]++;
		return c;
	});

	const totalCount = derived(primitivesStore, ($all) => $all.length);

	function setType(t: PrimitiveType | 'all') {
		activeType = t;
		// Update filter store
		if (t === 'all') {
			filters.update((f) => ({ ...f, activeType: 'all' }));
		} else {
			filters.update((f) => ({ ...f, activeType: t }));
		}
	}

	// Scope filters — delegate to ScopeFilter logic
	import ScopeFilter from './ScopeFilter.svelte';
</script>

<div class="prims-sidebar">
	<div class="section-label">PRIMITIVES</div>

	<!-- All row -->
	<button
		class="type-row"
		class:active={activeType === 'all'}
		on:click={() => setType('all')}
	>
		<span class="type-label" class:selected={activeType === 'all'}>All</span>
		<span class="type-count">{$totalCount}</span>
	</button>

	<!-- Grouped rows -->
	{#each Object.entries(groups) as [grp, types]}
		<div class="group-header">{grp.toUpperCase()}</div>
		{#each types as t}
			<button
				class="type-row"
				class:active={activeType === t}
				style="--tc: {typeColors[t]}"
				on:click={() => setType(t)}
			>
				<span class="type-icon">{PRIMITIVE_ICONS[t]}</span>
				<span class="type-label" class:selected={activeType === t}>{PRIMITIVE_LABELS[t]}</span>
				<span class="type-count">{$typeCounts[t]}</span>
			</button>
		{/each}
	{/each}

	<!-- Scope filter at the bottom -->
	<div class="scope-separator">
		<ScopeFilter />
	</div>
</div>

<style>
	.prims-sidebar {
		padding: 12px 8px;
		overflow-y: auto;
		flex: 1;
	}

	.section-label {
		font-size: 10px;
		color: #45607f;
		font-family: 'IBM Plex Mono', monospace;
		letter-spacing: 0.08em;
		margin-bottom: 8px;
		padding-left: 4px;
	}

	.group-header {
		font-size: 9px;
		color: #1c2a42;
		font-family: 'IBM Plex Mono', monospace;
		padding: 0 8px 4px;
		letter-spacing: 0.06em;
	}

	.type-row {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 5px 8px;
		border-radius: 5px;
		cursor: pointer;
		background: transparent;
		border: none;
		border-left: 2px solid transparent;
		width: 100%;
		text-align: left;
		margin-bottom: 1px;
		gap: 7px;
	}

	.type-row:hover {
		background: #141925;
	}

	.type-row.active {
		background: rgba(68, 147, 248, 0.06);
		border-left: 2px solid var(--tc, #4493f8);
	}

	.type-icon {
		font-size: 11px;
		color: var(--tc, #45607f);
		width: 14px;
		text-align: center;
		font-family: 'IBM Plex Mono', monospace;
	}

	.type-label {
		font-size: 11px;
		flex: 1;
		color: #45607f;
	}

	.type-label.selected {
		font-weight: 500;
		color: #c5d5ee;
	}

	.type-count {
		font-size: 9px;
		font-family: 'IBM Plex Mono', monospace;
		color: #45607f;
	}

	.scope-separator {
		border-top: 1px solid #1e2840;
		margin-top: 8px;
	}
</style>
