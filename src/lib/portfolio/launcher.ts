import cvUrl from '#lib/assets/ChrisLouwerseCV.pdf?url';
import { contactLinks } from './contact.js';
import { copy, type Language } from '#lib/language/language.js';
import { portfolioApps, type PortfolioAppId } from './apps.js';

export const projectLinks = {
	artisanBouwservice: 'https://artisanbouwservice.nl/',
	monkeyEmpires: 'https://www.roblox.com/games/115623422114036/Monkey-Empires'
} as const;

type ShortcutId = 'github' | 'linkedin' | 'cv' | 'email' | keyof typeof projectLinks;

export type LauncherItem =
	| { kind: 'app'; id: PortfolioAppId; label: string }
	| { kind: 'shortcut'; id: ShortcutId; label: string; href: string; download?: string };

export function launcherItems(language: Language): LauncherItem[] {
	const t = copy[language];
	return [
		...portfolioApps.map((id) => ({ kind: 'app' as const, id, label: t[id] })),
		{ kind: 'shortcut', id: 'github', label: 'GitHub', href: contactLinks.github },
		{ kind: 'shortcut', id: 'linkedin', label: 'LinkedIn', href: contactLinks.linkedin },
		{
			kind: 'shortcut',
			id: 'cv',
			label: t.cvShortcut,
			href: cvUrl,
			download: 'ChrisLouwerseCV.pdf'
		},
		{ kind: 'shortcut', id: 'email', label: t.emailShortcut, href: contactLinks.email },
		{
			kind: 'shortcut',
			id: 'artisanBouwservice',
			label: 'Artisan Bouwservice',
			href: projectLinks.artisanBouwservice
		},
		{
			kind: 'shortcut',
			id: 'monkeyEmpires',
			label: 'Monkey Empires',
			href: projectLinks.monkeyEmpires
		}
	];
}
