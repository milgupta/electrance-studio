{
	// Nav background once scrolled
	const nav = document.getElementById('nav');
	const onScroll = () => nav && nav.classList.toggle('scrolled', window.scrollY > 20);
	window.addEventListener('scroll', onScroll, { passive: true });
	onScroll();

	// Mobile menu
	const menuBtn = document.getElementById('menu-btn');
	const links = document.getElementById('nav-links');
	if (menuBtn && links) {
		menuBtn.addEventListener('click', () => {
			const open = links.classList.toggle('open');
			menuBtn.setAttribute('aria-expanded', String(open));
		});
		links.addEventListener('click', e => { if (e.target.closest('a')) links.classList.remove('open'); });
	}

	// Reveal on scroll
	const revealObs = new IntersectionObserver(entries => {
		for (const e of entries) if (e.isIntersecting) { e.target.classList.add('in'); revealObs.unobserve(e.target); }
	}, { threshold: 0.12 });
	document.querySelectorAll('.reveal, .device').forEach(el => revealObs.observe(el));

	// Scroll story: sticky stage follows the active step
	const steps = [...document.querySelectorAll('.step')];
	const stage = document.getElementById('stage');
	const dots = document.getElementById('dots');
	if (steps.length && stage) {
		const shots = [...stage.querySelectorAll('.shot')];
		const dotEls = dots ? [...dots.children] : [];
		const setStep = i => {
			steps.forEach((s, j) => s.classList.toggle('active', j === i));
			shots.forEach((s, j) => s.classList.toggle('on', j === i));
			dotEls.forEach((d, j) => d.classList.toggle('on', j === i));
			stage.dataset.step = i;
		};
		const stepObs = new IntersectionObserver(entries => {
			for (const e of entries) if (e.isIntersecting) setStep(Number(e.target.dataset.i));
		}, { rootMargin: '-45% 0px -45% 0px' });
		steps.forEach(s => stepObs.observe(s));
		setStep(0);

		const story = document.querySelector('.story');
		if (dots && story) {
			const dotObs = new IntersectionObserver(([e]) => dots.classList.toggle('show', e.isIntersecting), { rootMargin: '-30% 0px -30% 0px' });
			dotObs.observe(story);
		}
	}

	// Carousel arrows
	const rail = document.getElementById('rail');
	const step = () => (rail.firstElementChild ? rail.firstElementChild.getBoundingClientRect().width + 16 : 400);
	document.getElementById('prev')?.addEventListener('click', () => rail.scrollBy({ left: -step(), behavior: 'smooth' }));
	document.getElementById('next')?.addEventListener('click', () => rail.scrollBy({ left: step(), behavior: 'smooth' }));
	rail?.addEventListener('keydown', e => {
		if (e.key === 'ArrowRight') rail.scrollBy({ left: step(), behavior: 'smooth' });
		if (e.key === 'ArrowLeft') rail.scrollBy({ left: -step(), behavior: 'smooth' });
	});
}
