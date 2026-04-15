<script lang="ts">
	import { onMount, onDestroy, getContext } from 'svelte';
	import { derived } from 'svelte/store';
	import type { PageData } from './$types';
	import {
		primitives as primitivesStore,
		initPrimitives,
		fetchPrimitivesForProject,
		connectSSE,
		disconnectSSE,
		lastUpdatedId
	} from '$lib/stores/primitives.js';
	import { filters } from '$lib/stores/filters.js';
	import { fetchProjects, activeProject, projects, setActiveProject } from '$lib/stores/projects.js';
	import { PRIMITIVE_TYPES, PRIMITIVE_LABELS, PRIMITIVE_ICONS, type PrimitiveType } from '$lib/types.js';
	import type { Primitive } from '$lib/types.js';
	import Card from '$lib/components/Card.svelte';
	import Inspector from '$lib/components/Inspector.svelte';
	import NewPrimitiveModal from '$lib/components/NewPrimitiveModal.svelte';
	import { activeView } from '$lib/stores/view.js';
	import ComposerView from '$lib/components/views/ComposerView.svelte';
	import WorkflowsView from '$lib/components/views/WorkflowsView.svelte';
	import RunsView from '$lib/components/views/RunsView.svelte';
	import type { Writable } from 'svelte/store';

	export let data: PageData;

	// Run context from layout
	const runCtx = getContext<Writable<{ running: boolean; step: number }>>('run');

	let selectedPrimitive: Primitive | null = null;

	onMount(() => {
		initPrimitives(data.primitives);
		// Seed projects from SSR data so first render has an active project.
		// Restore the previously selected project from localStorage if still registered.
		if (data.projects?.length) {
			projects.set(data.projects);
			const savedRoot = (() => { try { return localStorage.getItem('ii-active-project-root'); } catch { return null; } })();
			const restored = savedRoot ? data.projects.find((p: { root: string }) => p.root === savedRoot) : null;
			activeProject.update((cur) => cur ?? restored ?? data.projects[0] ?? null);
		}
		fetchProjects(); // refresh from server (idempotent)
		connectSSE();
	});
	onDestroy(() => disconnectSSE());

	// Refetch primitives when the active project changes
	$: if ($activeProject) fetchPrimitivesForProject($activeProject.root);

	// Visible primitives — filter by scope AND activeType
	const visiblePrimitives = derived([primitivesStore, filters], ([$primitives, $filters]) => {
		return $primitives.filter((p) => {
			const scopeKey = p.scope === 'project' ? 'project'
				: p.scope === 'user' ? 'user'
				: p.isDev ? 'plugin-dev' : 'plugin-installed';
			const scopeOk = $filters.scopes.has(scopeKey);
			const typeOk = !$filters.activeType || $filters.activeType === 'all' || p.type === $filters.activeType;
			return scopeOk && typeOk;
		});
	});

	type ScopeSection = { key: string; label: string; primitives: Primitive[] };

	// Group by type → scope sections
	const grouped = derived(visiblePrimitives, ($visible) => {
		const g: Record<PrimitiveType, ScopeSection[]> = {
			agentmd: [], agent: [], skill: [], procedure: [], mcp: [], hook: [], command: []
		};
		for (const p of $visible) {
			if (!(p.type in g)) continue;
			const type = p.type as PrimitiveType;
			let key: string;
			let label: string;
			if (p.scope === 'project') { key = 'project'; label = 'Project'; }
			else if (p.scope === 'user') { key = 'user'; label = 'User'; }
			else { key = `plugin:${p.pluginName ?? 'unknown'}`; label = `${p.pluginName ?? 'unknown'}${p.isDev ? ' (dev)' : ''}`; }

			let section = g[type].find((s) => s.key === key);
			if (!section) { section = { key, label, primitives: [] }; g[type].push(section); }
			section.primitives.push(p);
		}
		// Sort sections: project first, user second, plugins alphabetical
		const order = (k: string) => k === 'project' ? 0 : k === 'user' ? 1 : 2;
		for (const type of Object.keys(g) as PrimitiveType[]) {
			g[type].sort((a, b) => order(a.key) - order(b.key) || a.label.localeCompare(b.label));
		}
		return g;
	});

	// Track collapsed scope sections — key: `${type}:${scopeKey}`
	let collapsed = new Set<string>();
	function toggleSection(key: string) {
		collapsed = collapsed.has(key) ? (collapsed.delete(key), new Set(collapsed)) : new Set(collapsed).add(key);
	}

	function handleSelect(p: Primitive) {
		selectedPrimitive = p;
	}

	function closeInspector() {
		selectedPrimitive = null;
	}
</script>

{#if $activeView === 'composer'}
	<ComposerView running={$runCtx?.running ?? false} step={$runCtx?.step ?? -1} />

{:else if $activeView === 'primitives'}
	<!-- Primitives grid -->
	<main class="prims-main">
		{#each PRIMITIVE_TYPES as type}
			{@const sections = $grouped[type]}
			{#if sections.length > 0}
				{@const total = sections.reduce((n, s) => n + s.primitives.length, 0)}
				<section class="type-section" id="section-{type}">
					<div class="type-header">
						<span class="type-dot" style="background: var(--color-primitive-{type})"></span>
						<h2 class="type-title">{PRIMITIVE_ICONS[type]} {PRIMITIVE_LABELS[type]}</h2>
						<span class="type-count">({total})</span>
					</div>

					{#each sections as section}
						{@const colKey = `${type}:${section.key}`}
						{@const open = !collapsed.has(colKey)}
						<div class="scope-section">
							<button class="scope-header" on:click={() => toggleSection(colKey)}>
								<span class="scope-chevron" class:open>{open ? '▾' : '▸'}</span>
								<span class="scope-label">{section.label}</span>
								<span class="type-count">({section.primitives.length})</span>
							</button>
							{#if open}
								<div class="card-grid scope-grid">
									{#each section.primitives as primitive (primitive.id)}
										<Card
											{primitive}
											highlighted={$lastUpdatedId === primitive.id}
											on:select={(e) => handleSelect(e.detail)}
										/>
									{/each}
								</div>
							{/if}
						</div>
					{/each}
				</section>
			{/if}
		{/each}

		{#if $visiblePrimitives.length === 0}
			<p class="empty-state">No primitives match the current filters.</p>
		{/if}
	</main>

	{#if selectedPrimitive}
		<aside class="inspector-panel">
			<Inspector primitive={selectedPrimitive} on:close={closeInspector} />
		</aside>
	{/if}

<NewPrimitiveModal />

{:else if $activeView === 'workflows'}
	<WorkflowsView />

{:else if $activeView === 'runs'}
	<RunsView />
{/if}

<style>
	.prims-main {
		flex: 1;
		overflow-y: auto;
		padding: 16px;
	}

	.type-section {
		margin-bottom: 32px;
	}

	.type-header {
		display: flex;
		align-items: center;
		gap: 8px;
		margin-bottom: 12px;
	}

	.type-dot {
		width: 10px;
		height: 10px;
		border-radius: 2px;
		flex-shrink: 0;
	}

	.type-title {
		font-size: 13px;
		font-weight: 600;
		color: #c5d5ee;
	}

	.type-count {
		font-size: 11px;
		color: #45607f;
		font-family: 'IBM Plex Mono', monospace;
	}

	.scope-section {
		margin-bottom: 12px;
	}

	.scope-header {
		display: flex;
		align-items: center;
		gap: 6px;
		background: none;
		border: none;
		cursor: pointer;
		padding: 3px 0 5px 0;
		width: 100%;
		text-align: left;
	}

	.scope-chevron {
		font-size: 10px;
		color: #45607f;
		width: 10px;
		flex-shrink: 0;
	}

	.scope-label {
		font-size: 11px;
		font-weight: 500;
		color: #6b8ab5;
		font-family: 'IBM Plex Mono', monospace;
	}

	.scope-header:hover .scope-label {
		color: #c5d5ee;
	}

	.card-grid {
		display: grid;
		gap: 8px;
		grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
	}

	.scope-grid {
		padding-left: 16px;
		margin-bottom: 4px;
	}

	.inspector-panel {
		width: 420px;
		flex-shrink: 0;
		overflow: hidden;
	}

	.empty-state {
		font-size: 12px;
		color: #45607f;
		font-style: italic;
		padding: 16px 4px;
	}
</style>
