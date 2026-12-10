<script lang="ts">
	import { contactLinks } from '#lib/portfolio/contact.js';
	import { copy, type Language } from '#lib/language/language.js';
	let { language }: { language: Language } = $props();
	const t = $derived(copy[language]);
	const profiles = [
		{ label: 'GitHub', href: contactLinks.github },
		{ label: 'LinkedIn', href: contactLinks.linkedin }
	];
</script>

<h1 class="text-4xl font-extrabold tracking-tight">{t.connectHeading}</h1>
<p class="mt-4 max-w-xl leading-relaxed text-slate-700">{t.connectBody}</p>

<div class="mt-6 flex flex-wrap items-center gap-3">
	<!-- eslint-disable svelte/no-navigation-without-resolve -->
	<a
		href={contactLinks.email}
		class="inline-flex min-h-11 items-center rounded-lg bg-blue-700 px-4 text-sm font-semibold text-white hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
	>
		{t.emailMe}
	</a>
	{#each profiles as { label, href } (label)}
		<a
			{href}
			target="_blank"
			rel="noopener noreferrer"
			class="inline-flex min-h-11 items-center rounded-lg border border-blue-200 bg-white px-4 text-sm font-semibold text-blue-800 hover:bg-blue-50 focus-visible:outline-2"
		>
			{label}
		</a>
	{/each}
	<!-- eslint-enable svelte/no-navigation-without-resolve -->
</div>
