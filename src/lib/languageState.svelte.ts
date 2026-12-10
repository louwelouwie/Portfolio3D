import type { Language } from './language.js';

const storageKey = 'portfolio-language';

function readLanguage(): Language {
	try {
		return localStorage.getItem(storageKey) === 'nl' ? 'nl' : 'en';
	} catch {
		return 'en';
	}
}

/**
 * The visitor's language. The desk and each device screen run in separate frames,
 * so they share the choice through localStorage and its `storage` event.
 */
export class LanguageState {
	current = $state<Language>('en');

	/** Load the saved language and follow changes from other frames. Returns a cleanup function. */
	sync() {
		this.current = readLanguage();
		const onStorage = (event: StorageEvent) => {
			if (event.key === storageKey) this.current = event.newValue === 'nl' ? 'nl' : 'en';
		};
		window.addEventListener('storage', onStorage);
		return () => window.removeEventListener('storage', onStorage);
	}

	toggle() {
		this.current = this.current === 'en' ? 'nl' : 'en';
		try {
			localStorage.setItem(storageKey, this.current);
		} catch {
			// The current page can still change language without storage.
		}
	}
}
