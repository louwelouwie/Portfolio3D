<script lang="ts">
	// The phone: a home screen of app and profile icons, one open app at a time, and recent apps.
	// With ?embedded=1 it is the screen of the phone on the desk; otherwise it is a normal page.
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import DesktopIcon from '#lib/desktop/DesktopIcon.svelte';
	import PortfolioApp from '#lib/portfolio/PortfolioApp.svelte';
	import { iconSize, placeIcon } from '#lib/desktop/iconLayout.js';
	import { readIconPosition } from '#lib/desktop/iconPosition.js';
	import { windowToIcon } from '#lib/desktop/windowToIcon.js';
	import type { PortfolioAppId } from '#lib/portfolio/apps.js';
	import { launcherItems } from '#lib/portfolio/launcher.js';
	import { copy } from '#lib/language/language.js';
	import { LanguageState } from '#lib/language/languageState.svelte.js';
	import { requestDeskExit } from '#lib/desk/deskExit.js';

	const embedded = page.url.searchParams.has('embedded');
	type PhoneView = 'home' | PortfolioAppId;
	let view = $state<PhoneView | 'history'>('home');
	let appOrigin = $state<PortfolioAppId>('skills');
	let beforeHistory: PhoneView = 'home';
	let recentApps = $state<PortfolioAppId[]>([]);
	let appScroll = $state<Record<PortfolioAppId, number>>({
		skills: 0,
		about: 0,
		contact: 0,
		projects: 0
	});
	const language = new LanguageState();
	const t = $derived(copy[language.current]);
	let launcherWidth = $state(0);
	let launcherHeight = $state(0);
	const iconWidth = $derived(Math.floor(launcherWidth / 3));
	// The apps plus the profile links. The laptop also has the CV, email, and project shortcuts.
	const icons = $derived(
		launcherItems(language.current).filter(
			(item) => item.kind === 'app' || item.id === 'github' || item.id === 'linkedin'
		)
	);
	const iconHeight = $derived(
		Math.min(iconSize, Math.floor(launcherHeight / Math.ceil(icons.length / 3)))
	);
	const homeIcons = $derived.by(() => {
		if (!iconWidth || !iconHeight) return [];
		const bounds = { width: launcherWidth, height: launcherHeight };
		const occupied: { x: number; y: number; width: number; height: number }[] = [];
		return icons.map((item, index) => {
			const id = `phone-${item.id}`;
			const start = { x: (index % 3) * iconWidth, y: Math.floor(index / 3) * iconHeight };
			const position = placeIcon(
				readIconPosition(id) ?? start,
				occupied,
				bounds,
				iconWidth,
				iconHeight,
				0
			);
			occupied.push({ ...position, width: iconWidth, height: iconHeight });
			return { id, item, ...position };
		});
	});

	function openApp(app: PortfolioAppId) {
		appOrigin = app;
		navigateApp(app);
	}

	function navigateApp(app: PortfolioAppId) {
		recentApps = [app, ...recentApps.filter((recent) => recent !== app)];
		view = app;
	}

	function toggleHistory() {
		if (view === 'history') view = beforeHistory;
		else {
			beforeHistory = view;
			view = 'history';
		}
	}

	function goBack() {
		view = view === 'history' ? beforeHistory : 'home';
	}

	onMount(() => {
		const stopLanguageSync = language.sync();
		const onKeyDown = (event: KeyboardEvent) => {
			if (event.key !== 'Escape' || event.repeat) return;
			if (embedded) requestDeskExit();
			else void goto(resolve('/'));
		};
		window.addEventListener('keydown', onKeyDown);
		return () => {
			stopLanguageSync();
			window.removeEventListener('keydown', onKeyDown);
		};
	});
</script>

<svelte:head>
	<title>{t.portfolio} | Chris Louwerse</title>
	<meta name="description" content="Chris Louwerse's mobile portfolio." />
</svelte:head>

<main
	data-locked-viewport={embedded || undefined}
	class="flex h-dvh min-h-0 flex-col overflow-clip bg-[#f3f8ff] text-[#10223d]"
>
	{#if !embedded}
		<a href={resolve('/')} class="px-6 py-3 text-sm font-semibold text-blue-800 underline">
			{t.backToDesk}
		</a>
	{/if}
	<div class="relative isolate min-h-0 flex-1 overflow-hidden">
		<div
			bind:clientWidth={launcherWidth}
			bind:clientHeight={launcherHeight}
			inert={view !== 'home'}
			class="absolute inset-0 isolate overflow-hidden bg-[#5b9df0]"
		>
			{#each homeIcons as { id, item, x, y } (id)}
				<DesktopIcon
					{id}
					{item}
					dragHint={t.dragHint}
					darkMode={false}
					startX={x}
					startY={y}
					width={iconWidth}
					height={iconHeight}
					gap={0}
					onOpenApp={openApp}
				/>
			{/each}
		</div>
		{#if view === 'history'}
			<section
				class="absolute inset-0 overflow-y-auto overscroll-contain bg-[#e7f0ff] p-6"
				aria-label={t.phoneHistory}
			>
				<h1 class="text-xl font-bold">{t.phoneHistory}</h1>
				{#each recentApps as app (app)}
					<button
						type="button"
						onclick={() => openApp(app)}
						class="mt-4 w-full cursor-pointer rounded-xl border border-blue-200 bg-white p-4 text-left font-semibold hover:bg-blue-50 focus-visible:outline-2 focus-visible:outline-blue-700"
					>
						{t[app]}
					</button>
				{:else}
					<p class="mt-4 text-sm">{t.phoneNoHistory}</p>
				{/each}
			</section>
		{:else if view !== 'home'}
			{@const app = view}
			{#key appOrigin}
				<div
					transition:windowToIcon|global={{ iconId: `phone-${appOrigin}` }}
					class="absolute inset-0 z-10 flex min-h-0 flex-col"
				>
					<PortfolioApp
						{app}
						language={language.current}
						onNavigate={navigateApp}
						bind:scrollTop={appScroll[app]}
					/>
				</div>
			{/key}
		{/if}
	</div>
	<nav
		class="grid h-14 shrink-0 grid-cols-3 items-center border-t border-blue-100 bg-white"
		aria-label={t.phoneNavigation}
	>
		<button
			type="button"
			aria-label={t.phoneHistory}
			aria-pressed={view === 'history'}
			onclick={toggleHistory}
			class="grid h-full cursor-pointer place-items-center hover:bg-blue-50 focus-visible:outline-2 focus-visible:outline-blue-700"
		>
			<svg
				aria-hidden="true"
				viewBox="0 0 24 24"
				class="size-6"
				fill="none"
				stroke="currentColor"
				stroke-width="2"
			>
				<path d="M5 7h14M5 12h14M5 17h14" />
			</svg>
		</button>
		<button
			type="button"
			aria-label={t.phoneHome}
			onclick={() => (view = 'home')}
			class="grid h-full cursor-pointer place-items-center hover:bg-blue-50 focus-visible:outline-2 focus-visible:outline-blue-700"
		>
			<svg
				aria-hidden="true"
				viewBox="0 0 24 24"
				class="size-6"
				fill="none"
				stroke="currentColor"
				stroke-width="2"
			>
				<rect x="6" y="6" width="12" height="12" rx="1" />
			</svg>
		</button>
		<button
			type="button"
			aria-label={t.phoneBack}
			onclick={goBack}
			class="grid h-full cursor-pointer place-items-center hover:bg-blue-50 focus-visible:outline-2 focus-visible:outline-blue-700"
		>
			<svg
				aria-hidden="true"
				viewBox="0 0 24 24"
				class="size-6"
				fill="none"
				stroke="currentColor"
				stroke-width="2"
			>
				<path d="M7 12l10-6v12z" stroke-linejoin="round" />
			</svg>
		</button>
	</nav>
</main>
