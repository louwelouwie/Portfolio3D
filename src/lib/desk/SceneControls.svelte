<script lang="ts">
	import { copy, type Language } from '#lib/language/language.js';
	import type { HoverTarget } from '#lib/scene/createPortfolioScene.js';
	import { animateControlPress } from './animateControlPress.js';

	let {
		darkMode,
		soundEnabled,
		hovered,
		focused,
		language,
		onToggleTheme,
		onToggleSound,
		onToggleLanguage
	}: {
		darkMode: boolean;
		soundEnabled: boolean;
		hovered: HoverTarget;
		focused: boolean;
		language: Language;
		onToggleTheme: () => void;
		onToggleSound: () => void;
		onToggleLanguage: () => void;
	} = $props();
	const t = $derived(copy[language]);
</script>

<nav
	aria-label={t.quickControls}
	aria-hidden={focused}
	inert={focused}
	class={`flex items-center gap-1.5 transition-[translate,opacity] duration-300 motion-reduce:transition-none sm:fixed sm:top-4 sm:right-4 sm:gap-2 ${focused ? '-translate-y-2 opacity-0' : 'pointer-events-auto opacity-100'}`}
>
	<button
		type="button"
		use:animateControlPress
		aria-label={darkMode ? t.lightMode : t.darkMode}
		title={darkMode ? t.lightMode : t.darkMode}
		onclick={onToggleTheme}
		class={`flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg border shadow-lg transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-blue-600 ${darkMode ? 'border-blue-300/25 bg-[#10264a]/95 text-white hover:bg-[#254b7b]' : 'border-blue-200 bg-white/95 text-[#10223d] hover:bg-blue-100'} ${hovered === 'lamp' ? (darkMode ? 'bg-[#254b7b]' : 'bg-blue-100') : ''}`}
	>
		<svg
			aria-hidden="true"
			viewBox="0 0 24 24"
			fill="none"
			stroke="currentColor"
			stroke-width="2"
			class="h-4 w-4"
		>
			{#if !darkMode}<path d="M20 15.3A8 8 0 0 1 8.7 4a8 8 0 1 0 11.3 11.3Z" />{:else}<circle
					cx="12"
					cy="12"
					r="4"
				/><path
					d="M12 2v2m0 16v2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"
				/>{/if}
		</svg>
	</button>
	<button
		type="button"
		use:animateControlPress
		aria-label={soundEnabled ? t.soundOn : t.soundOff}
		aria-pressed={soundEnabled}
		title={soundEnabled ? t.soundOn : t.soundOff}
		onclick={onToggleSound}
		class={`flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg border shadow-lg transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-blue-600 ${darkMode ? 'border-blue-300/25 bg-[#10264a]/95 text-white hover:bg-[#254b7b]' : 'border-blue-200 bg-white/95 text-[#10223d] hover:bg-blue-100'} ${hovered === 'headphones' ? (darkMode ? 'bg-[#254b7b]' : 'bg-blue-100') : ''}`}
	>
		<svg
			aria-hidden="true"
			viewBox="0 0 24 24"
			fill="none"
			stroke="currentColor"
			stroke-width="2"
			class="h-4 w-4"
			><path d="M11 5 6 9H3v6h3l5 4V5Z" />{#if soundEnabled}<path
					d="M15 9a5 5 0 0 1 0 6m3-9a9 9 0 0 1 0 12"
				/>{:else}<path d="m16 9 5 6m0-6-5 6" />{/if}</svg
		>
	</button>
	<button
		type="button"
		use:animateControlPress
		aria-label={t.changeLanguage}
		title={t.changeLanguage}
		onclick={onToggleLanguage}
		class={`flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg border shadow-lg transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-blue-600 ${darkMode ? 'border-blue-300/25 bg-[#10264a]/95 text-white hover:bg-[#254b7b]' : 'border-blue-200 bg-white/95 text-[#10223d] hover:bg-blue-100'}`}
	>
		<svg
			aria-hidden="true"
			viewBox="0 0 24 24"
			fill="none"
			stroke="currentColor"
			stroke-width="2"
			class="h-5 w-5"
			><circle cx="12" cy="12" r="9" /><path
				d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"
			/></svg
		>
	</button>
</nav>
