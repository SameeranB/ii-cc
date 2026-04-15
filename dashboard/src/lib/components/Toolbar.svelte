<script lang="ts">
	import type { ViewId } from '$lib/stores/view.js';
	import { currentRunSeq, selectedPipeline } from '$lib/stores/view.js';
	import { newPrimitiveModal } from '$lib/stores/modal.js';

	export let view: ViewId;
	export let running = false;
	export let step = -1;
	export let onRun: () => void = () => {};

	const titles: Record<ViewId, string> = {
		composer:   'Feature Scaffold',
		primitives: 'Primitives Library',
		workflows:  'Workflows',
		runs:       'Run History',
	};

	let copied = false;

	async function copyRunPrompt() {
		const name = $selectedPipeline;
		if (!name) return;
		const prompt = `/pipeline:run ${name}`;
		try {
			await navigator.clipboard.writeText(prompt);
			copied = true;
			setTimeout(() => { copied = false; }, 1500);
		} catch {
			// fallback: no-op
		}
	}
</script>

<div class="h-10 bg-[#10141e] border-b border-[#1e2840] flex items-center px-3.5 gap-2 shrink-0">
	<span class="text-xs font-medium text-[#c5d5ee]">{titles[view]}</span>
	{#if view === 'composer'}
		<span class="text-[10px] font-mono text-[#45607f] bg-[#141925] border border-[#1e2840] rounded px-1.5 py-px">v7</span>
	{/if}

	<div class="flex-1"></div>

	{#if view === 'composer' && !running}
		<div class="flex items-center gap-1">
			<button class="px-2.5 py-0.5 bg-transparent border border-[#1e2840] rounded text-[11px] text-[#45607f] cursor-pointer hover:border-[#28364f] hover:text-[#c5d5ee]">+ Node</button>
			<button class="px-2.5 py-0.5 bg-transparent border border-[#1e2840] rounded text-[11px] text-[#45607f] cursor-pointer hover:border-[#28364f] hover:text-[#c5d5ee]">⎇ Branch</button>
			<button class="px-2.5 py-0.5 bg-transparent border border-[#1e2840] rounded text-[11px] text-[#45607f] cursor-pointer hover:border-[#28364f] hover:text-[#c5d5ee]">✓ Verify</button>
			<div class="w-px h-5 bg-[#1e2840] mx-1"></div>
			<button
				class="px-3 py-0.5 border rounded text-[11px] font-medium cursor-pointer transition-colors
					{copied
						? 'bg-[rgba(63,185,80,0.2)] border-[rgba(63,185,80,0.6)] text-[#3fb950]'
						: 'bg-[rgba(63,185,80,0.1)] border-[rgba(63,185,80,0.3)] text-[#3fb950] hover:bg-[rgba(63,185,80,0.18)]'}
					disabled:opacity-40 disabled:cursor-default"
				on:click={copyRunPrompt}
				disabled={!$selectedPipeline}
			>
				{copied ? '✓ Copied!' : '▶ Run'}
			</button>
		</div>
	{/if}

	{#if view === 'composer' && running}
		<div class="flex items-center gap-1.5 text-[11px] text-[#d4a017]">
			<span class="animate-pulse">●</span>
			<span class="font-mono">Running step {Math.min(step + 1, $currentRunSeq.length)}/{$currentRunSeq.length}</span>
		</div>
	{/if}

	{#if view === 'primitives'}
		<button
			class="px-3 py-0.5 bg-[rgba(68,147,248,0.1)] border border-[rgba(68,147,248,0.3)] rounded text-[11px] font-medium text-[#4493f8] cursor-pointer hover:bg-[rgba(68,147,248,0.18)]"
			on:click={() => newPrimitiveModal.set(true)}
		>＋ New</button>
	{/if}
</div>
