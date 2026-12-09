"use strict";
// Electrance additions on top of the PulseQueue studio:
// autosave, share links, accessible tabs, first-run tour and an on-demand AI assistant.
{
	const AUTOSAVE_KEY = "electrance:autosave";
	const TOUR_KEY = "electrance:toured";
	const store = {
		get(k) { try { return localStorage.getItem(k); } catch { return null; } },
		set(k, v) { try { localStorage.setItem(k, v); } catch { /* storage full or blocked */ } },
	};
	const startupOpen = () => {
		const m = document.getElementById("startup-modal-menu");
		return m && !m.classList.contains("nodisplay");
	};
	const closeStartup = () => { if (window.hideModal) hideModal("startup-modal-menu"); };

	/* ---------- Share links: deflate + base64url in the URL hash ---------- */
	const toB64 = (bytes) => {
		let bin = "";
		for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
		return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
	};
	const fromB64 = (str) => {
		const bin = atob(str.replace(/-/g, "+").replace(/_/g, "/"));
		return Uint8Array.from(bin, (c) => c.charCodeAt(0));
	};
	async function pipe(bytes, stream) {
		const out = new Response(new Blob([bytes]).stream().pipeThrough(stream));
		return new Uint8Array(await out.arrayBuffer());
	}
	async function encodeSong(json) {
		const min = JSON.stringify(JSON.parse(json));
		const bytes = new TextEncoder().encode(min);
		if (!window.CompressionStream) return "j" + toB64(bytes);
		return "z" + toB64(await pipe(bytes, new CompressionStream("deflate-raw")));
	}
	async function decodeSong(code) {
		const kind = code[0], body = fromB64(code.slice(1));
		const bytes = kind === "z" ? await pipe(body, new DecompressionStream("deflate-raw")) : body;
		return new TextDecoder().decode(bytes);
	}

	async function copyShareLink() {
		if (!window.g_exportSong) return;
		try {
			const code = await encodeSong(window.g_exportSong());
			const url = location.origin + location.pathname + "#s=" + code;
			await navigator.clipboard.writeText(url);
			window.showToast ? showToast("Share link copied") : alert("Share link copied");
		} catch (e) {
			console.error(e);
			window.showAlert && showAlert("Could not create a share link in this browser.");
		}
	}

	async function openFromHash() {
		const m = location.hash.match(/^#s=([A-Za-z0-9_-]+)$/);
		if (!m || !window.g_importSong) return false;
		try {
			const json = await decodeSong(m[1]);
			if (window.g_importSong(json)) {
				closeStartup();
				window.showToast && showToast("Opened shared song");
				history.replaceState(history.state, "", location.pathname);
				return true;
			}
		} catch (e) {
			console.error(e);
			window.showAlert && showAlert("This share link looks broken.");
		}
		return false;
	}

	/* ---------- Autosave to this browser ---------- */
	let lastSaved = "";
	function autosave() {
		if (startupOpen() || !window.g_exportSong) return;
		let json;
		try { json = window.g_exportSong(); } catch { return; }
		if (json === lastSaved) return;
		lastSaved = json;
		store.set(AUTOSAVE_KEY, JSON.stringify({ at: Date.now(), song: json }));
	}

	function addResumeButton() {
		const raw = store.get(AUTOSAVE_KEY);
		const menu = document.getElementById("startup-menu");
		if (!raw || !menu) return;
		let saved;
		try { saved = JSON.parse(raw); } catch { return; }
		if (!saved || !saved.song) return;
		const when = new Date(saved.at).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
		const btn = document.createElement("div");
		btn.className = "startup-menu-entry e-resume";
		btn.setAttribute("role", "button");
		btn.tabIndex = 0;
		btn.textContent = "Resume last session · " + when;
		const go = () => { if (window.g_importSong(saved.song)) { lastSaved = saved.song; closeStartup(); } };
		btn.onclick = go;
		btn.onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go(); } };
		menu.insertBefore(btn, menu.firstChild);
	}

	/* ---------- Accessible header tabs ---------- */
	function enhanceTabs() {
		const bar = document.getElementById("header-tabs");
		if (!bar) return;
		bar.setAttribute("role", "tablist");
		bar.setAttribute("aria-label", "Studio views");
		const tabs = [...bar.querySelectorAll(".js-tab")];
		const sync = () => tabs.forEach((t) => t.setAttribute("aria-selected", t.classList.contains("tab--active") ? "true" : "false"));
		tabs.forEach((t, i) => {
			t.setAttribute("role", "tab");
			t.tabIndex = 0;
			t.addEventListener("keydown", (e) => {
				if (e.key === "Enter" || e.key === " ") { e.preventDefault(); t.click(); }
				if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
					e.preventDefault();
					const next = tabs[(i + (e.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length];
					next.focus(); next.click();
				}
			});
			new MutationObserver(sync).observe(t, { attributes: true, attributeFilter: ["class"] });
		});
		sync();
	}

	/* ---------- First-run tour ---------- */
	function showTour() {
		if (store.get(TOUR_KEY)) return;
		const card = document.createElement("aside");
		card.className = "e-tour";
		card.setAttribute("role", "dialog");
		card.setAttribute("aria-label", "Getting started");
		card.innerHTML = `
			<p class="e-tour-eyebrow">Getting started</p>
			<h3>Make your first sound in 30 seconds</h3>
			<ol>
				<li><b>Demo</b> &rarr; pick <b>Demo 1</b> to load a full song.</li>
				<li>Press the <b>play</b> button at the bottom right.</li>
				<li>Open <b>Pattern</b> and click a cell to add a note.</li>
			</ol>
			<button type="button" class="e-tour-close">Got it</button>`;
		document.body.appendChild(card);
		card.querySelector(".e-tour-close").onclick = () => { store.set(TOUR_KEY, "1"); card.remove(); };
	}

	/* ---------- AI assistant, loaded on first click ---------- */
	function addAssistantButton() {
		const btn = document.createElement("button");
		btn.type = "button";
		btn.className = "e-ai-btn";
		btn.innerHTML = '<span aria-hidden="true">✦</span> Ask AI';
		let loading = false;
		btn.onclick = () => {
			if (window.voiceflow && window.voiceflow.chat) { window.voiceflow.chat.open(); return; }
			if (loading) return;
			loading = true;
			btn.textContent = "Loading…";
			const s = document.createElement("script");
			s.type = "text/javascript";
			s.src = "https://cdn.voiceflow.com/widget/bundle.mjs";
			s.onload = () => {
				Promise.resolve(window.voiceflow.chat.load({
					verify: { projectID: "666f5628f5e588b7a4a1557b" },
					url: "https://general-runtime.voiceflow.com",
					versionID: "production",
				})).then(() => { btn.remove(); setTimeout(() => window.voiceflow.chat.open && window.voiceflow.chat.open(), 300); });
			};
			s.onerror = () => { btn.innerHTML = '<span aria-hidden="true">✦</span> Ask AI'; loading = false; window.showAlert && showAlert("The assistant could not load. Check your connection."); };
			document.body.appendChild(s);
		};
		document.body.appendChild(btn);
	}

	/* ---------- Boot once the studio has initialised ---------- */
	function boot() {
		enhanceTabs();
		addResumeButton();
		// AI guide now lives in js/guide.js
		const out = document.getElementById("button-sign-out");
		if (out && window.electranceAuth) out.onclick = () => electranceAuth.signOut();
		const who = document.getElementById("e-account-email");
		if (who && window.ELECTRANCE_USER) who.textContent = "Signed in as " + window.ELECTRANCE_USER.email;
		else if (who && window.electranceAuth) electranceAuth.session().then((s) => { if (s) who.textContent = "Signed in as " + s.user.email; });
		const share = document.getElementById("button-share-link");
		if (share) share.onclick = copyShareLink;
		openFromHash().then((opened) => { if (!opened) showTour(); });
		setInterval(autosave, 5000);
		window.addEventListener("pagehide", autosave);
		window.addEventListener("hashchange", openFromHash);
	}
	const wait = () => (window.g_importSong ? boot() : setTimeout(wait, 100));
	wait();
}
