export type Language = 'en' | 'nl';

/** Interface text, with each line's English and Dutch side by side. */
const text = {
	// Hero
	role: { en: 'Software developer', nl: 'Softwareontwikkelaar' },
	heroLine: {
		en: 'I build software and interactive web experiences.',
		nl: 'Ik bouw software en interactieve webervaringen.'
	},
	heroDescription: {
		en: 'This is where I share projects, experiments, and what I learn along the way.',
		nl: 'Hier deel ik projecten, experimenten en wat ik onderweg leer.'
	},

	// Desk tooltips
	laptopZoom: { en: 'View portfolio', nl: 'Bekijk portfolio' },
	phoneZoom: { en: 'View portfolio', nl: 'Bekijk portfolio' },
	embeddedZoom: { en: 'View embedded display', nl: 'Bekijk het embedded scherm' },
	lampToLight: { en: 'Turn lamp off', nl: 'Zet lamp uit' },
	lampToDark: { en: 'Turn lamp on', nl: 'Zet lamp aan' },
	headphonesOn: { en: 'Turn sound on', nl: 'Zet geluid aan' },
	headphonesOff: { en: 'Turn sound off', nl: 'Zet geluid uit' },
	cardView: { en: 'View contact details', nl: 'Bekijk contactgegevens' },
	printerPrint: { en: 'Print CV', nl: 'Print cv' },
	coffeeSip: { en: 'Take a sip', nl: 'Neem een slok' },

	// Desk controls
	objectControls: { en: 'Explore objects', nl: 'Objecten verkennen' },
	openPortfolio: { en: 'Open portfolio', nl: 'Open portfolio' },
	backToDesk: { en: 'Back to desk', nl: 'Terug naar bureau' },
	quickControls: { en: 'Quick controls', nl: 'Snelle bediening' },
	lightMode: { en: 'Light mode', nl: 'Lichte modus' },
	darkMode: { en: 'Dark mode', nl: 'Donkere modus' },
	soundOn: { en: 'Sound on', nl: 'Geluid aan' },
	soundOff: { en: 'Sound off', nl: 'Geluid uit' },
	changeLanguage: { en: 'Switch to Dutch', nl: 'Switch to English' },
	panLeft: { en: 'Pan left', nl: 'Schuif naar links' },
	panRight: { en: 'Pan right', nl: 'Schuif naar rechts' },
	downloadCv: { en: 'Download CV', nl: 'Download cv' },
	sceneError: { en: 'The 3D scene could not load.', nl: 'De 3D-scène kon niet worden geladen.' },
	openPortfolioPage: { en: 'Open the portfolio page', nl: 'Open de portfoliopagina' },

	// Laptop desktop and windows
	dragHint: { en: 'drag to move', nl: 'sleep om te verplaatsen' },
	emailShortcut: { en: 'Email', nl: 'E-mail' },
	cvShortcut: { en: 'CV', nl: 'Cv' },
	closeWindow: { en: 'Close window', nl: 'Sluit venster' },
	minimizeWindow: { en: 'Minimize window', nl: 'Minimaliseer venster' },
	restoreWindow: { en: 'Restore window', nl: 'Herstel venster' },
	maximizeWindow: { en: 'Maximize window', nl: 'Maximaliseer venster' },

	// Phone
	portfolio: { en: 'Portfolio', nl: 'Portfolio' },
	phoneNavigation: { en: 'Phone navigation', nl: 'Telefoonnavigatie' },
	phoneHome: { en: 'Home', nl: 'Startscherm' },
	phoneBack: { en: 'Back', nl: 'Terug' },
	phoneHistory: { en: 'History', nl: 'Geschiedenis' },
	phoneNoHistory: { en: 'No apps opened yet', nl: 'Nog geen apps geopend' },

	// Portfolio pages
	portfolioNavigation: { en: 'Portfolio pages', nl: 'Portfoliopagina’s' },
	appScroll: { en: 'Scroll page', nl: 'Scrol door pagina' },
	about: { en: 'About', nl: 'Over mij' },
	skills: { en: 'Skills', nl: 'Vaardigheden' },
	projects: { en: 'Projects', nl: 'Projecten' },
	contact: { en: 'Contact', nl: 'Contact' },
	aboutBody: {
		en: 'I build software for the web, mobile devices, and embedded systems. I also use Blender to make 3D assets for my interactive projects.',
		nl: 'Ik bouw software voor het web, mobiele apparaten en embedded systemen. Voor mijn interactieve projecten maak ik ook 3D-modellen in Blender.'
	},
	experience: { en: 'Internships', nl: 'Stages' },
	education: { en: 'Education', nl: 'Opleidingen' },
	viewProject: { en: 'View project', nl: 'Bekijk project' },
	connectHeading: { en: 'Let’s connect', nl: 'Laten we kennismaken' },
	connectBody: {
		en: 'For professional enquiries or collaboration opportunities, please contact me by email.',
		nl: 'Voor zakelijke vragen of mogelijkheden tot samenwerking kunt u per e-mail contact met mij opnemen.'
	},
	emailMe: { en: 'Email me', nl: 'Mail mij' }
} satisfies Record<string, Record<Language, string>>;

type Copy = { [Key in keyof typeof text]: string };

function textIn(language: Language): Copy {
	return Object.fromEntries(
		Object.entries(text).map(([key, value]) => [key, value[language]])
	) as Copy;
}

/** The interface text per language, e.g. `copy.nl.backToDesk`. The current choice lives in LanguageState. */
export const copy: Record<Language, Copy> = { en: textIn('en'), nl: textIn('nl') };
