<script lang="ts">
	import { projects, activeProject, setActiveProject } from '$lib/stores/projects.js';
	import { projectInitials } from '$lib/utils/initials.js';
	import type { ProjectRecord } from '$lib/stores/projects.js';

	export let open = false;

	function select(p: ProjectRecord) {
		setActiveProject(p);
		open = false;
	}
</script>

{#if open}
	<!-- Backdrop -->
	<button
		class="fixed inset-0 z-[99] cursor-default border-none bg-transparent"
		aria-label="Close projects panel"
		on:click={() => (open = false)}
	></button>

	<!-- Slide-in panel -->
	<div class="fixed bottom-0 left-[44px] top-0 z-[100] flex w-72 flex-col border-r border-neutral bg-base-200">
		<!-- Header -->
		<div class="border-b border-neutral px-4 py-3 text-[11px] font-semibold tracking-wide text-base-content">
			Connected Projects
		</div>

		<!-- Project list -->
		<div class="flex-1 overflow-y-auto py-2">
			{#each $projects as p (p.root)}
				{@const isActive = $activeProject?.root === p.root}
				<button
					class="flex w-full cursor-pointer items-center gap-2.5 border-none px-4 py-2 text-left transition-colors hover:bg-white/5 {isActive ? 'bg-success/10' : 'bg-transparent'}"
					on:click={() => select(p)}
				>
					<!-- Initials badge -->
					<div
						class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-success/25 bg-success/15 font-mono text-[11px] font-medium text-success"
					>
						{projectInitials(p.name)}
					</div>

					<!-- Info -->
					<div class="min-w-0 flex-1">
						<div class="truncate text-xs font-medium text-base-content">{p.name}</div>
						<div class="mt-0.5 truncate font-mono text-[9px] text-neutral-content">{p.root}</div>
					</div>

					{#if isActive}
						<span class="shrink-0 text-[11px] text-success">✓</span>
					{/if}
				</button>
			{/each}
		</div>

		<!-- Footer -->
		<div class="border-t border-neutral px-4 py-2.5 text-[10px] leading-relaxed text-neutral-content">
			Projects connect automatically when you run /ii:dashboard in a project
		</div>
	</div>
{/if}
