<script lang="ts">
	import { PRIMITIVE_ICONS, PRIMITIVE_LABELS, PRIMITIVE_TYPES, type PrimitiveType } from '$lib/types.js';
	import { newPrimitiveModal } from '$lib/stores/modal.js';
	import { onMount } from 'svelte';

	let dialog: HTMLDialogElement;
	let selectedType: PrimitiveType | '' = '';
	let name = '';
	let createError = '';
	let creating = false;

	const UNSUPPORTED = new Set(['hook', 'mcp']);

	$: pathPreview = selectedType && name && !UNSUPPORTED.has(selectedType)
		? resolvePreview(selectedType, name)
		: '';

	function resolvePreview(type: string, n: string): string {
		switch (type) {
			case 'command': return `commands/${n}.md`;
			case 'agent': return `agents/${n}.md`;
			case 'skill': return `skills/${n}/SKILL.md`;
			case 'procedure': return `.claude/primitives/procedures/${n}.py`;
			case 'agentmd': return `CLAUDE.md`;
			default: return '';
		}
	}

	$: nameValid = /^[a-z0-9-_]+$/i.test(name);
	$: canCreate = selectedType && !UNSUPPORTED.has(selectedType) && name && nameValid;

	onMount(() => {
		const unsub = newPrimitiveModal.subscribe((open) => {
			if (open && dialog) {
				selectedType = '';
				name = '';
				createError = '';
				dialog.showModal();
			}
		});
		return unsub;
	});

	function close() {
		newPrimitiveModal.set(false);
		dialog.close();
	}

	async function create() {
		if (!canCreate) return;
		creating = true;
		createError = '';
		try {
			const res = await fetch('/api/primitives', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ type: selectedType, name })
			});
			if (res.status === 409) {
				createError = 'Already exists';
				return;
			}
			if (!res.ok) {
				const text = await res.text();
				createError = text || `Error ${res.status}`;
				return;
			}
			close();
		} catch (e) {
			createError = String(e);
		} finally {
			creating = false;
		}
	}

	function handleKeydown(e: KeyboardEvent) {
		if (e.key === 'Enter' && canCreate) create();
	}
</script>

<dialog bind:this={dialog} class="modal" on:close={() => newPrimitiveModal.set(false)}>
	<div class="modal-box max-w-sm bg-base-200 border border-neutral">
		<h3 class="font-semibold text-sm mb-4 text-base-content">New Primitive</h3>

		<!-- Type picker -->
		<div class="grid grid-cols-4 gap-2 mb-4">
			{#each PRIMITIVE_TYPES as type}
				{@const unsupported = UNSUPPORTED.has(type)}
				<button
					class="flex flex-col items-center gap-1 p-2 rounded border transition-colors"
					class:opacity-40={unsupported}
					class:cursor-not-allowed={unsupported}
					style={selectedType === type
						? `border-color:var(--color-primitive-${type});background:rgba(255,255,255,0.04)`
						: 'border-color:var(--color-neutral);background:transparent'}
					disabled={unsupported}
					title={unsupported ? `Edit directly in ${type === 'hook' ? 'hooks.json' : '.mcp.json'}` : PRIMITIVE_LABELS[type]}
					on:click={() => { if (!unsupported) selectedType = type; }}
				>
					<span class="text-xl leading-none" style="color:var(--color-primitive-{type})">{PRIMITIVE_ICONS[type]}</span>
					<span class="text-xs" style="color:var(--color-neutral-content);font-size:9px">{PRIMITIVE_LABELS[type]}</span>
				</button>
			{/each}
		</div>

		<!-- Name input -->
		<div class="mb-1">
			<input
				class="input input-sm w-full bg-base-300 border-neutral font-mono text-xs"
				placeholder="my-primitive-name"
				bind:value={name}
				on:keydown={handleKeydown}
				disabled={!selectedType || UNSUPPORTED.has(selectedType as PrimitiveType)}
			/>
		</div>
		{#if pathPreview}
			<p class="font-mono mb-3" style="font-size:10px;color:var(--color-neutral-content)">{pathPreview}</p>
		{:else}
			<div class="mb-3"></div>
		{/if}

		{#if createError}
			<p class="text-xs text-error mb-2">{createError}</p>
		{/if}

		<!-- Footer -->
		<div class="flex justify-end gap-2">
			<button class="btn btn-ghost btn-sm" on:click={close}>Cancel</button>
			<button
				class="btn btn-primary btn-sm"
				disabled={!canCreate || creating}
				on:click={create}
			>
				{creating ? 'Creating…' : 'Create'}
			</button>
		</div>
	</div>
	<form method="dialog" class="modal-backdrop"><button on:click={close}>close</button></form>
</dialog>
