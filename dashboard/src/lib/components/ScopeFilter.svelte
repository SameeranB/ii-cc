<script lang="ts">
	import { filters, toggleScope } from '$lib/stores/filters.js';

	const SCOPE_LABELS: Record<string, string> = {
		project: 'project',
		user: 'user',
		'plugin-dev': 'dev plugins',
		'plugin-installed': 'plugins'
	};
</script>

<div class="px-3 pt-2 pb-1">
	<p class="text-xs text-neutral-content uppercase tracking-wider mb-1.5">Scope</p>
	<div class="flex flex-col gap-1">
		{#each Object.entries(SCOPE_LABELS) as [key, label]}
			<button
				class="btn btn-xs justify-start font-mono
					{$filters.scopes.has(key) ? 'btn-ghost text-base-content' : 'btn-ghost opacity-30'}"
				on:click={() => toggleScope(key)}
			>
				<span class="w-1.5 h-1.5 rounded-full mr-1.5
					{key === 'project' ? 'bg-success' :
					 key === 'user' ? 'bg-primary' :
					 key === 'plugin-dev' ? 'bg-warning' : 'bg-secondary'}
				"></span>
				{label}
			</button>
		{/each}
	</div>
</div>
