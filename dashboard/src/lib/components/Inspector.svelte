<script lang="ts">
	import { createEventDispatcher, onMount } from 'svelte';
	import { marked } from 'marked';
	import { PRIMITIVE_ICONS, PRIMITIVE_LABELS } from '$lib/types.js';
	import type { Primitive } from '$lib/types.js';

	export let primitive: Primitive | null = null;

	const dispatch = createEventDispatcher<{ close: void }>();

	let rawContent = '';
	let loading = false;
	let fetchError = '';

	// Edit mode
	let editMode = false;
	let editContent = '';
	let saving = false;
	let saveError = '';
	let savedToast = false;

	// Delete confirmation
	let showDeleteConfirm = false;
	let menuOpen = false;

	// Shiki
	let highlightedCode = '';

	$: if (primitive) {
		fetchRaw(primitive.id);
		editMode = false;
		showDeleteConfirm = false;
		menuOpen = false;
		highlightedCode = '';
	}

	async function fetchRaw(id: string) {
		loading = true;
		fetchError = '';
		rawContent = '';
		try {
			const res = await fetch(`/api/primitives/${encodeURIComponent(id)}`);
			if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
			rawContent = await res.text();
			editContent = rawContent;
		} catch (e) {
			fetchError = String(e);
		} finally {
			loading = false;
		}
	}

	async function highlight(code: string) {
		const { codeToHtml } = await import('shiki');
		highlightedCode = await codeToHtml(code, { lang: 'python', theme: 'github-dark' });
	}

	$: if (primitive?.type === 'procedure' && rawContent) {
		highlight(rawContent);
	}

	// Strip frontmatter from raw content for markdown rendering
	function stripFrontmatter(content: string): string {
		return content.replace(/^---[\s\S]*?---\n?/, '');
	}

	// Known frontmatter fields per type — always shown, "—" if absent
	const KNOWN_FIELDS: Record<string, string[]> = {
		command:   ['description', 'argument-hint', 'allowed-tools', 'model', 'effort', 'context', 'agent', 'paths', 'disable-model-invocation', 'user-invocable'],
		agent:     ['description', 'model', 'effort', 'tools', 'disallowedTools', 'maxTurns', 'color', 'isolation', 'skills', 'memory'],
		skill:     ['description', 'when_to_use', 'allowed-tools', 'model', 'effort', 'context', 'agent', 'paths', 'argument-hint', 'disable-model-invocation', 'user-invocable'],
		procedure: ['description'],
		hook:      ['event', 'matcher'],
		mcp:       ['type', 'command', 'url'],
		agentmd:   ['description'],
	};

	function fmValue(v: unknown): string {
		if (v === undefined || v === null) return '—';
		if (Array.isArray(v)) return v.length === 0 ? '—' : v.join('\n');
		if (typeof v === 'object') return JSON.stringify(v);
		return String(v) || '—';
	}

	// Section 1: derived info (type, scope, path, lines)
	$: infoEntries = primitive
		? [
				['type',  primitive.type],
				['scope', primitive.scope + (primitive.pluginName ? `:${primitive.pluginName}` : '')],
				['path',  primitive.relPath],
				['lines', String(primitive.lineCount)],
		  ] as [string, string][]
		: [];

	// Section 2: known frontmatter fields (always shown) + any extra fields present
	$: fmEntries = (() => {
		if (!primitive) return [] as [string, string][];
		const known = KNOWN_FIELDS[primitive.type] ?? ['description'];
		const metaSource: Record<string, unknown> = {
			description: primitive.description || undefined,
			...primitive.meta,
		};
		const knownRows: [string, string][] = known.map((k) => [k, fmValue(metaSource[k])]);
		const knownSet = new Set(known);
		const extraRows: [string, string][] = Object.entries(metaSource)
			.filter(([k, v]) => !knownSet.has(k) && v !== undefined && v !== '' && !(Array.isArray(v) && v.length === 0))
			.map(([k, v]) => [k, fmValue(v)]);
		return [...knownRows, ...extraRows];
	})();
	$: mdBody = rawContent ? stripFrontmatter(rawContent) : '';
	$: renderedHtml = mdBody ? (marked.parse(mdBody) as string) : '';
	$: isDirty = editMode && editContent !== rawContent;

	function close() {
		dispatch('close');
	}

	function enterEditMode() {
		editContent = rawContent;
		editMode = true;
		saveError = '';
	}

	function cancelEdit() {
		editContent = rawContent;
		editMode = false;
		saveError = '';
	}

	async function save() {
		if (!primitive) return;
		saving = true;
		saveError = '';
		try {
			const res = await fetch(`/api/primitives/${encodeURIComponent(primitive.id)}`, {
				method: 'PUT',
				body: editContent,
				headers: { 'content-type': 'text/plain' }
			});
			if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
			rawContent = editContent;
			editMode = false;
			savedToast = true;
			setTimeout(() => { savedToast = false; }, 2000);
		} catch (e) {
			saveError = String(e);
		} finally {
			saving = false;
		}
	}

	function handleTextareaKeydown(e: KeyboardEvent) {
		if (e.key === 'Tab') {
			e.preventDefault();
			const ta = e.target as HTMLTextAreaElement;
			const start = ta.selectionStart;
			const end = ta.selectionEnd;
			editContent = editContent.slice(0, start) + '  ' + editContent.slice(end);
			// Restore cursor after tick
			setTimeout(() => {
				ta.selectionStart = ta.selectionEnd = start + 2;
			}, 0);
		}
		if ((e.metaKey || e.ctrlKey) && e.key === 's') {
			e.preventDefault();
			save();
		}
	}

	async function deletePrimitive() {
		if (!primitive) return;
		try {
			const res = await fetch(`/api/primitives/${encodeURIComponent(primitive.id)}`, { method: 'DELETE' });
			if (!res.ok) throw new Error(`${res.status}`);
			dispatch('close');
		} catch (e) {
			saveError = String(e);
		}
	}

	$: lineCount = rawContent ? rawContent.split('\n').length : primitive?.lineCount ?? 0;
</script>

<div class="flex flex-col h-full bg-base-200 border-l border-neutral" style="min-width:0">
	<!-- Header -->
	<div class="flex items-center justify-between px-3 border-b border-neutral" style="height:48px;flex-shrink:0">
		{#if primitive}
			<div class="flex items-center gap-2 min-w-0">
				<span class="text-primitive-{primitive.type} text-lg leading-none flex-shrink-0">
					{PRIMITIVE_ICONS[primitive.type]}
				</span>
				<div class="min-w-0">
					<p class="font-mono text-sm font-medium text-base-content truncate">{primitive.name}</p>
				</div>
				<span class="badge badge-sm ml-1 flex-shrink-0" style="background:var(--color-base-300);color:var(--color-neutral-content);border:1px solid var(--color-neutral);font-size:10px">
					{PRIMITIVE_LABELS[primitive.type]}
				</span>
			</div>
			<div class="flex items-center gap-1 flex-shrink-0 ml-2">
				<!-- Edit button -->
				<button
					class="btn btn-ghost btn-xs gap-1 font-normal"
					on:click={editMode ? cancelEdit : enterEditMode}
				>
					{#if editMode}
						Cancel
					{:else}
						Edit{#if isDirty}<span class="text-warning ml-1">●</span>{/if}
					{/if}
				</button>
				<!-- ⋮ menu -->
				<div class="relative">
					<button class="btn btn-ghost btn-xs btn-square" on:click={() => menuOpen = !menuOpen}>⋮</button>
					{#if menuOpen}
						<div
							class="absolute right-0 top-full mt-1 z-50 rounded border border-neutral bg-base-300 shadow-lg"
							style="min-width:120px"
						>
							<button
								class="w-full text-left px-3 py-2 text-xs text-error hover:bg-base-200"
								on:click={() => { menuOpen = false; showDeleteConfirm = true; }}
							>Delete</button>
						</div>
					{/if}
				</div>
				<!-- Close -->
				<button class="btn btn-ghost btn-xs btn-square" on:click={close}>✕</button>
			</div>
		{:else}
			<p class="text-sm text-neutral-content">Select a primitive to inspect</p>
			<button class="btn btn-ghost btn-xs btn-square" on:click={close}>✕</button>
		{/if}
	</div>

	{#if primitive}
		<!-- Delete confirmation -->
		{#if showDeleteConfirm}
			<div class="px-3 py-2 border-b border-neutral bg-base-300 flex items-center gap-2 flex-shrink-0">
				<span class="text-xs text-base-content flex-1">Delete <strong>{primitive.name}</strong>? This removes the file from disk.</span>
				<button class="btn btn-ghost btn-xs" on:click={() => showDeleteConfirm = false}>Cancel</button>
				<button class="btn btn-xs btn-error" on:click={deletePrimitive}>Delete</button>
			</div>
		{/if}

		<!-- Content area -->
		<div class="flex-1 overflow-hidden flex flex-col" style="min-height:0">
			{#if loading}
				<p class="text-xs text-neutral-content animate-pulse p-4">Loading…</p>
			{:else if fetchError}
				<p class="text-xs text-error p-4">{fetchError}</p>
			{:else if editMode}
				<!-- Edit mode: textarea -->
				<div class="flex-1 p-3 flex flex-col gap-2 overflow-hidden" style="min-height:0">
					<div class="flex flex-col gap-2 flex-shrink-0">
						<div>
							<p class="uppercase tracking-wider mb-1" style="font-size:9px;color:var(--color-neutral-content)">Info</p>
							<dl class="grid gap-x-3 gap-y-0.5" style="grid-template-columns:auto 1fr">
								{#each infoEntries as [key, val]}
									<dt class="font-mono" style="color:var(--color-neutral-content);font-size:10px">{key}</dt>
									<dd class="font-mono text-base-content/80 truncate" style="font-size:10px">{val}</dd>
								{/each}
							</dl>
						</div>
						<hr style="border:none;border-top:1px solid var(--color-neutral)" />
						<div>
							<p class="uppercase tracking-wider mb-1" style="font-size:9px;color:var(--color-neutral-content)">Frontmatter</p>
							<dl class="grid gap-x-3 gap-y-0.5" style="grid-template-columns:auto 1fr">
								{#each fmEntries as [key, val]}
									<dt class="font-mono" style="color:var(--color-neutral-content);font-size:10px">{key}</dt>
									<dd class="font-mono truncate" style="font-size:10px;color:{val === '—' ? 'var(--color-neutral-content)' : 'var(--color-base-content)'};opacity:{val === '—' ? '0.4' : '0.8'}">{val}</dd>
								{/each}
							</dl>
						</div>
					</div>
					<textarea
						class="flex-1 resize-none w-full"
						style="font-family:'IBM Plex Mono',monospace;font-size:0.75rem;line-height:1.6;background:var(--color-base-300);border:1px solid var(--color-neutral);border-radius:6px;padding:0.75rem;min-height:0"
						bind:value={editContent}
						on:keydown={handleTextareaKeydown}
					></textarea>
					{#if saveError}
						<p class="text-xs text-error">{saveError}</p>
					{/if}
				</div>
			{:else}
				<!-- View mode -->
				<div class="flex-1 overflow-y-auto px-3 py-2">
					<!-- Two-section metadata block (stacked) -->
					<div class="flex flex-col gap-3 mb-3">
						<!-- Info: type, scope, path, lines -->
						<div>
							<p class="uppercase tracking-wider mb-1" style="font-size:9px;color:var(--color-neutral-content)">Info</p>
							<dl class="grid gap-x-3 gap-y-0.5" style="grid-template-columns:auto 1fr">
								{#each infoEntries as [key, val]}
									<dt class="font-mono" style="color:var(--color-neutral-content);font-size:10px">{key}</dt>
									<dd class="font-mono text-base-content/80 truncate" style="font-size:10px">{val}</dd>
								{/each}
							</dl>
						</div>
						<hr style="border:none;border-top:1px solid var(--color-neutral)" />
						<!-- Frontmatter: known fields always shown -->
						<div>
							<p class="uppercase tracking-wider mb-1" style="font-size:9px;color:var(--color-neutral-content)">Frontmatter</p>
							<dl class="grid gap-x-3 gap-y-0.5" style="grid-template-columns:auto 1fr">
								{#each fmEntries as [key, val]}
									<dt class="font-mono" style="color:var(--color-neutral-content);font-size:10px">{key}</dt>
									<dd class="font-mono truncate" style="font-size:10px;color:{val === '—' ? 'var(--color-neutral-content)' : 'var(--color-base-content)'};opacity:{val === '—' ? '0.4' : '0.8'}">{val}</dd>
								{/each}
							</dl>
						</div>
					</div>
					<hr style="border:none;border-top:1px solid var(--color-neutral);margin-bottom:0.75rem" />

					{#if primitive.type === 'procedure'}
						<!-- Syntax highlighted Python -->
						{#if highlightedCode}
							<div class="shiki-wrap" style="font-size:0.75rem">
								{@html highlightedCode}
							</div>
						{:else}
							<pre class="font-mono text-xs text-base-content/80 whitespace-pre-wrap break-words leading-relaxed">{rawContent}</pre>
						{/if}
					{:else}
						<!-- Rendered markdown -->
						{#if mdBody.trim()}
							<div class="prose-ii">
								{@html renderedHtml}
							</div>
						{:else}
							<p class="text-xs italic" style="color:var(--color-neutral-content)">(no body)</p>
						{/if}
					{/if}
				</div>
			{/if}
		</div>

		<!-- Edit mode footer -->
		{#if editMode}
			<div class="flex items-center justify-between px-3 py-2 border-t border-neutral flex-shrink-0">
				<button class="btn btn-ghost btn-sm" on:click={cancelEdit}>Cancel</button>
				<button
					class="btn btn-primary btn-sm"
					on:click={save}
					disabled={saving}
				>
					{saving ? 'Saving…' : 'Save ↩'}
				</button>
			</div>
		{/if}

		<!-- Saved toast -->
		{#if savedToast}
			<div class="absolute bottom-4 left-1/2 -translate-x-1/2 bg-success text-success-content text-xs px-3 py-1.5 rounded shadow z-50">
				Saved
			</div>
		{/if}
	{/if}
</div>

<style>
	.shiki-wrap :global(pre) {
		background: var(--color-base-200) !important;
		border-radius: 6px;
		padding: 0.75rem;
		overflow-x: auto;
		font-size: 0.75rem;
		line-height: 1.6;
	}
</style>
