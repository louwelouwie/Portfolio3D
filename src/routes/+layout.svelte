<script lang="ts">
	import '../app.css';
	import favicon from '#lib/assets/favicon.svg';
	import appleTouchIcon from '#lib/assets/apple-touch-icon.png';

	let { children } = $props();
</script>

<svelte:head>
	<link rel="icon" href={favicon} type="image/svg+xml" />
	<!-- iOS needs a PNG for home screen bookmarks. It is the favicon at 180 px with square corners. -->
	<link rel="apple-touch-icon" href={appleTouchIcon} />
</svelte:head>

{@render children()}
