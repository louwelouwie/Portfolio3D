<script lang="ts">
	// A placeholder for the embedded board's display.
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import { copy } from '#lib/language/language.js';
	import { LanguageState } from '#lib/language/languageState.svelte.js';
	import { requestDeskExit } from '#lib/desk/deskExit.js';

	const embedded = page.url.searchParams.has('embedded');
	const language = new LanguageState();
	const t = $derived(copy[language.current]);
	const backToDesk = () => {
		if (embedded) requestDeskExit();
		else void goto(resolve('/'));
	};

	onMount(() => {
		const stopLanguageSync = language.sync();
		const onKeyDown = (event: KeyboardEvent) => {
			if (event.key === 'Escape' && !event.repeat) backToDesk();
		};
		window.addEventListener('keydown', onKeyDown);
		return () => {
			stopLanguageSync();
			window.removeEventListener('keydown', onKeyDown);
		};
	});
</script>

<svelte:head>
	<title>{t.embeddedZoom} | Chris Louwerse</title>
	<meta name="description" content="The embedded display in Chris Louwerse's portfolio." />
</svelte:head>

<main
	data-locked-viewport={embedded || undefined}
	class="flex min-h-dvh flex-col bg-[#101922] p-4 text-[#c4f5df]"
>
	{#if !embedded}
		<button
			type="button"
			onclick={backToDesk}
			class="self-start rounded-xl border border-blue-200 bg-white px-4 py-2 text-sm font-semibold text-[#10223d] shadow-sm hover:bg-blue-50 focus-visible:outline-2 focus-visible:outline-blue-600"
		>
			← {t.backToDesk}
		</button>
	{/if}
	<div class="grid flex-1 place-items-center">
		<p class="font-mono text-2xl font-semibold">Hello, world!</p>
	</div>
</main>
