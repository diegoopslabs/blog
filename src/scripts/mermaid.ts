// Replaces ```mermaid code blocks with SVG diagrams. The library is imported
// lazily so notes without diagrams never download it.
const blocks = [...document.querySelectorAll<HTMLElement>('.article-content pre > code.language-mermaid')];

if (blocks.length > 0) {
	const diagrams = blocks.map((code) => {
		const figure = document.createElement('div');
		figure.className = 'mermaid-diagram';
		return { source: code.textContent ?? '', pre: code.parentElement!, figure };
	});

	const cssVar = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

	const themeVariables = () => ({
		darkMode: document.documentElement.getAttribute('data-theme') === 'dark',
		fontFamily: 'Newsreader, Georgia, serif',
		background: cssVar('--bg-2'),
		primaryColor: cssVar('--surface-tab'),
		primaryTextColor: cssVar('--ink'),
		primaryBorderColor: cssVar('--border-strong'),
		secondaryColor: cssVar('--surface-chip'),
		tertiaryColor: cssVar('--surface-card'),
		tertiaryTextColor: cssVar('--ink'),
		tertiaryBorderColor: cssVar('--border'),
		lineColor: cssVar('--text-soft'),
		textColor: cssVar('--ink'),
		edgeLabelBackground: cssVar('--surface-card'),
		noteBkgColor: cssVar('--surface-chip'),
		noteTextColor: cssVar('--ink'),
		noteBorderColor: cssVar('--border-strong'),
		sequenceNumberColor: cssVar('--bg-2'),
	});

	// Mermaid shrinks diagrams to the column width, which makes wide ones
	// illegible. Stop shrinking at MIN_SCALE and let the figure scroll instead.
	const MIN_SCALE = 0.75;
	const keepReadable = (figure: HTMLElement) => {
		const svg = figure.querySelector('svg');
		const width = svg?.viewBox.baseVal?.width;
		if (svg && width) svg.style.minWidth = `${Math.round(width * MIN_SCALE)}px`;
		figure.tabIndex = 0; // keyboard users can scroll it
	};

	let renderCount = 0;

	const renderAll = async () => {
		const { default: mermaid } = await import('mermaid');
		// Mermaid measures text while laying out, so the web font must be ready.
		await document.fonts.load('16px Newsreader').catch(() => {});
		mermaid.initialize({
			startOnLoad: false,
			securityLevel: 'strict',
			suppressErrorRendering: true,
			theme: 'base',
			themeVariables: themeVariables(),
		});
		for (const { source, pre, figure } of diagrams) {
			try {
				const { svg } = await mermaid.render(`mermaid-svg-${renderCount++}`, source);
				figure.innerHTML = svg;
				keepReadable(figure);
				if (pre.isConnected) pre.replaceWith(figure);
			} catch (error) {
				// Leave the source visible if the diagram has a syntax error.
				console.warn('Could not render mermaid diagram', error);
			}
		}
	};

	// Chain renders so quick theme toggles can't interleave.
	let queue = Promise.resolve();
	const enqueue = () => {
		queue = queue.then(renderAll).catch((error) => console.warn('Could not load mermaid', error));
	};

	enqueue();
	new MutationObserver(enqueue).observe(document.documentElement, {
		attributes: true,
		attributeFilter: ['data-theme'],
	});
}
