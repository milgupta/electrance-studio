"use strict";
/*
 * Electrance AI guide. Free, with no API key and no server:
 *  1. If the browser has a built-in on-device model (Chrome's Prompt API / Gemini Nano),
 *     the guide uses it, grounded in the studio notes below.
 *  2. Otherwise it answers from a built-in knowledge base of studio features.
 */
(function () {
	const KB = [
		{ q: ["warm", "warmer", "darker", "softer", "mellow", "muffled", "bass", "deep"],
		  a: "Open <b>Synth</b>, switch the <b>Filter</b> to <b>lowpass</b> and pull <b>Frequency</b> down a little. Add some <b>Glide</b> for a smoother slide between notes. A sine or triangle wave on Oscillator 1 also sounds warmer than sawtooth or square." },
		{ q: ["bright", "brighter", "sharp", "harsh", "crisp", "thin", "treble", "cut"],
		  a: "In <b>Synth</b>, raise the Filter <b>Frequency</b>, or set the Filter to <b>highpass</b> to cut the low end. Sawtooth and square waves sound brighter than sine and triangle." },
		{ q: ["start", "begin", "first", "new", "how", "use", "tutorial", "basics", "help"],
		  a: "Quick start: press <b>play</b> at the bottom right to hear the song. <b>Arrange</b> lays out patterns over time, <b>Pattern</b> is where you click cells to add notes, <b>Synth</b> shapes the sound and <b>List</b> shows every synth in the song." },
		{ q: ["note", "notes", "melody", "add", "draw", "write", "sequence", "grid", "cell"],
		  a: "Open the <b>Pattern</b> tab and click a cell in the grid to add a note. Click it again to remove it. Pick which synth the pattern uses from the synth list at the top of the pattern." },
		{ q: ["arrange", "structure", "layer", "timeline", "order", "section"],
		  a: "The <b>Arrange</b> tab is the timeline. Each row is a layer; place patterns in it to build verses, drops and so on. Use the bar numbers along the top to see where you are." },
		{ q: ["play", "listen", "hear", "stop", "pause", "loop"],
		  a: "Use the <b>play</b> button at the bottom right of the studio. Press it again to stop." },
		{ q: ["tempo", "bpm", "speed", "faster", "slower"],
		  a: "In <b>Arrange</b>, open the song menu with the <b>•••</b> button, type a new number next to <b>BPM</b> and press <b>Set</b>." },
		{ q: ["preset", "presets", "sound", "sounds", "patch", "instrument", "library"],
		  a: "Open <b>Synth</b> and press the <b>•••</b> button to open the synth menu. Choose a sound from the <b>Preset</b> dropdown. There are 36 presets to start from." },
		{ q: ["effect", "effects", "reverb", "delay", "echo", "chorus", "phaser", "distort", "distortion", "fx", "space"],
		  a: "In <b>Synth</b>, find the <b>Effect</b> box and pick one: chorus, delay, distort, phaser, pingpong, reverb, tremolo, vibrato and more. Use <b>Mix</b> to set how much of the effect you hear." },
		{ q: ["oscillator", "osc", "wave", "waveform", "sine", "saw", "sawtooth", "square", "triangle", "detune", "thick", "fat"],
		  a: "Each synth has <b>three oscillators</b> plus <b>Noise</b>. Choose sine, triangle, sawtooth or square for each. Layering two slightly detuned oscillators makes a thicker sound." },
		{ q: ["lfo", "wobble", "modulation", "modulate", "movement", "vibrato", "tremolo"],
		  a: "Use <b>LFO 1</b> or <b>LFO 2</b> in Synth. Set its <b>Frequency</b> for speed, then route it with a mod. input (for example <b>Filter mod. input → lfo1</b>) for a wobble." },
		{ q: ["envelope", "attack", "release", "decay", "sustain", "pluck", "pad", "fade"],
		  a: "The <b>Amplifier</b> envelope shapes volume over time. Short attack and release give plucks; long attack and release give pads." },
		{ q: ["glide", "portamento", "slide", "legato"],
		  a: "Raise <b>Glide</b> in the Synth tab so notes slide into each other. Overlapping notes in a pattern makes the slide happen." },
		{ q: ["export", "wav", "save", "download", "render", "mp3", "audio", "file"],
		  a: "Open the song menu (<b>•••</b> in <b>Arrange</b>) and choose <b>Export WAV</b>, then press <b>Start</b>. Your work also autosaves in this browser every few seconds; use <b>Resume last session</b> to get it back." },
		{ q: ["midi", "daw", "ableton", "fl", "logic", "garageband"],
		  a: "Open the song menu (<b>•••</b> in <b>Arrange</b>) and choose <b>MIDI</b> to export a .mid file you can open in any DAW." },
		{ q: ["share", "link", "send", "friend", "collaborate", "url"],
		  a: "Open the song menu (<b>•••</b> in <b>Arrange</b>) and press <b>Share link</b>. The whole song is packed into the link, so anyone who opens it hears exactly what you made." },
		{ q: ["keyboard", "piano", "keys", "computer", "type", "qwerty"],
		  a: "In <b>Synth</b>, open the on-screen piano with the <b>^</b> button at the bottom. You can also play with your computer keys: the Q and A rows are mapped to notes." },
		{ q: ["hand", "hands", "gesture", "camera", "webcam", "mobility", "accessible", "accessibility", "disability", "mouse"],
		  a: "Press <b>✋ Hand control</b> at the bottom left. In <b>Mouse</b> mode, move your hand to move the cursor and pinch thumb and index finger to click or drag sliders. In <b>Piano</b> mode, point at a key and pinch to play; slide while pinching to glide. The video stays on your computer." },
		{ q: ["delete", "remove", "copy", "duplicate", "rename", "clone"],
		  a: "Press <b>•••</b> in the Pattern or Synth tab to open its menu, where you can rename, copy or delete it." },
		{ q: ["mute", "solo", "quiet", "volume", "loud", "mix", "balance"],
		  a: "Mute layers from the <b>Arrange</b> view, and set a synth's level with <b>Amplifier</b> in the Synth tab. Keep things below clipping before exporting." },
		{ q: ["demo", "example", "sample", "inspiration"],
		  a: "Choose a demo from the start menu when the studio opens, then pull it apart to see how it's built." },
		{ q: ["account", "sign", "login", "logout", "password"],
		  a: "Open settings with the button at the top right; your account email and <b>Sign out</b> are there." },
		{ q: ["drum", "drums", "kick", "snare", "hihat", "hat", "percussion", "beat"],
		  a: "Make drums with synth presets: a kick is a sine with a fast pitch drop and short release, hats and snares use <b>Noise</b> with a short envelope. Start from a drum preset and tweak it." },
		{ q: ["free", "cost", "price", "pay", "paid"],
		  a: "Everything in Electrance is free: no paywall, no install." },
	];
	const SUGGESTIONS = ["How do I make the bass sound warmer?", "How do I add notes?", "How do I export a WAV?", "How does hand control work?"];

	const STOP = new Set("a an the i me my to do does how can is it in on of for with and or what make get you your this that be".split(" "));
	function kbAnswer(text) {
		const words = text.toLowerCase().replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter((w) => w && !STOP.has(w));
		let best = null, bestScore = 0;
		KB.forEach((e) => {
			let s = 0;
			words.forEach((w) => e.q.forEach((k) => { if (w === k) s += 3; else if (w.length > 3 && (k.startsWith(w) || w.startsWith(k))) s += 1; }));
			if (s > bestScore) { bestScore = s; best = e; }
		});
		return bestScore >= 1 ? best.a
			: "I'm not sure about that one yet. Try asking about notes, sounds, effects, tempo, exporting, sharing or hand control.";
	}

	/* ---------- On-device model (free, when the browser has one) ---------- */
	let session = null, triedModel = false;
	async function modelSession() {
		if (triedModel) return session;
		triedModel = true;
		try {
			const LM = window.LanguageModel || (window.ai && window.ai.languageModel);
			if (!LM) return null;
			const avail = LM.availability ? await LM.availability() : (await LM.capabilities()).available;
			if (avail !== "available" && avail !== "readily") return null;
			const notes = KB.map((e) => "- " + e.a.replace(/<[^>]+>/g, "")).join("\n");
			session = await LM.create({
				initialPrompts: [{ role: "system", content: "You are the help guide inside Electrance Studio, a free browser music studio. Answer in 1-3 short sentences, practical and friendly. Only describe features listed in these notes:\n" + notes }],
			});
		} catch (e) { session = null; }
		return session;
	}

	/* ---------- Chat panel ---------- */
	let panel, log, input, btn;
	function build() {
		btn = document.createElement("button");
		btn.type = "button";
		btn.className = "e-ai-btn";
		btn.innerHTML = '<span aria-hidden="true">✦</span> Ask AI';
		btn.setAttribute("aria-expanded", "false");
		btn.onclick = () => toggle();
		document.body.appendChild(btn);

		panel = document.createElement("div");
		panel.className = "e-guide";
		panel.setAttribute("role", "dialog");
		panel.setAttribute("aria-label", "Studio guide");
		panel.innerHTML = `
			<div class="e-guide-head"><strong>Studio guide</strong><button type="button" class="e-guide-x" aria-label="Close guide">×</button></div>
			<div class="e-guide-log" aria-live="polite"></div>
			<div class="e-guide-chips"></div>
			<form class="e-guide-form"><input type="text" placeholder="Ask about the studio…" aria-label="Your question" maxlength="300"><button type="submit">Ask</button></form>`;
		document.body.appendChild(panel);
		log = panel.querySelector(".e-guide-log");
		input = panel.querySelector("input");
		panel.querySelector(".e-guide-x").onclick = () => toggle(false);
		panel.querySelector("form").onsubmit = (e) => { e.preventDefault(); ask(input.value); };
		const chips = panel.querySelector(".e-guide-chips");
		SUGGESTIONS.forEach((s) => {
			const c = document.createElement("button");
			c.type = "button"; c.textContent = s;
			c.onclick = () => ask(s);
			chips.appendChild(c);
		});
		add("bot", "Hi! Ask me anything about the studio, like how to shape a sound or export your track.");
		panel.addEventListener("keydown", (e) => { if (e.key === "Escape") toggle(false); });
	}

	function toggle(force) {
		const open = force === undefined ? !panel.classList.contains("is-on") : force;
		panel.classList.toggle("is-on", open);
		btn.setAttribute("aria-expanded", String(open));
		if (open) setTimeout(() => input.focus(), 50); else btn.focus();
	}

	function add(who, html) {
		const m = document.createElement("div");
		m.className = "e-msg e-msg-" + who;
		if (who === "user") m.textContent = html; else m.innerHTML = html;
		log.appendChild(m);
		log.scrollTop = log.scrollHeight;
		return m;
	}

	async function ask(text) {
		text = (text || "").trim();
		if (!text) return;
		input.value = "";
		add("user", text);
		const m = add("bot", "…");
		const s = await modelSession();
		if (s) {
			try {
				const out = await s.prompt(text);
				m.textContent = out.trim();
				return;
			} catch (e) { /* fall back */ }
		}
		m.innerHTML = kbAnswer(text);
	}

	function boot() { build(); }
	if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
	else boot();
})();
