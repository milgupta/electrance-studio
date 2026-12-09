"use strict";
/*
 * Electrance hand control.
 * Uses the webcam and MediaPipe Hand Landmarker (free, runs on-device in the browser;
 * no video ever leaves the computer).
 *
 * Mouse mode: move your hand to move the cursor, pinch thumb + index to click,
 *             keep pinching and move to drag sliders.
 * Piano mode: an on-screen keyboard; point at a key and pinch to play it,
 *             slide while pinching to glide between notes.
 */
(function () {
	const MP_VERSION = "0.10.14";
	const MP_URL = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MP_VERSION}`;
	const MODEL_URL = "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task";
	const PIANO_NOTES = ["C4", "Db4", "D4", "Eb4", "E4", "F4", "Gb4", "G4", "Ab4", "A4", "Bb4", "B4", "C5", "Db5", "D5", "Eb5", "E5"];

	let landmarker = null, video = null, stream = null, running = false, rafId = 0;
	let panel, statusEl, previewCanvas, previewCtx, cursor, piano, modeBtns;
	let mode = "mouse";
	let sx = innerWidth / 2, sy = innerHeight / 2;   // smoothed cursor position
	let pinching = false, pressTarget = null, lastHover = null;
	let pianoNote = null;
	let lastVideoTime = -1;

	/* ---------- UI ---------- */
	function buildButton() {
		const btn = document.createElement("button");
		btn.type = "button";
		btn.className = "e-hands-btn";
		btn.innerHTML = '<span aria-hidden="true">✋</span> Hand control';
		btn.title = "Control the studio with hand gestures from your webcam";
		btn.onclick = () => (running ? stop() : start());
		document.body.appendChild(btn);
		return btn;
	}
	let mainBtn;

	function buildPanel() {
		panel = document.createElement("div");
		panel.className = "e-hands-panel";
		panel.setAttribute("role", "region");
		panel.setAttribute("aria-label", "Hand control");
		panel.innerHTML = `
			<div class="e-hands-head">
				<strong>Hand control</strong>
				<button type="button" class="e-hands-x" aria-label="Turn off hand control">×</button>
			</div>
			<canvas width="224" height="168" aria-hidden="true"></canvas>
			<div class="e-hands-modes" role="group" aria-label="Mode">
				<button type="button" data-mode="mouse" aria-pressed="true">Mouse</button>
				<button type="button" data-mode="piano" aria-pressed="false">Piano</button>
			</div>
			<p class="e-hands-status" aria-live="polite">Starting camera…</p>
			<p class="e-hands-tip">Pinch thumb and index finger to click. Video stays on your computer.</p>`;
		document.body.appendChild(panel);
		previewCanvas = panel.querySelector("canvas");
		previewCtx = previewCanvas.getContext("2d");
		statusEl = panel.querySelector(".e-hands-status");
		panel.querySelector(".e-hands-x").onclick = stop;
		modeBtns = [...panel.querySelectorAll("[data-mode]")];
		modeBtns.forEach((b) => (b.onclick = () => setMode(b.dataset.mode)));

		cursor = document.createElement("div");
		cursor.className = "e-hands-cursor";
		cursor.setAttribute("aria-hidden", "true");
		document.body.appendChild(cursor);

		piano = document.createElement("div");
		piano.className = "e-hands-piano";
		piano.setAttribute("aria-hidden", "true");
		const whites = PIANO_NOTES.filter((n) => !n.includes("b"));
		whites.forEach((n) => {
			const k = document.createElement("div");
			k.className = "e-hp-key";
			k.dataset.note = n;
			k.innerHTML = `<span>${n.replace(/\d/, "")}</span>`;
			piano.appendChild(k);
		});
		// black keys positioned between whites
		PIANO_NOTES.forEach((n, i) => {
			if (!n.includes("b")) return;
			const whiteIndex = PIANO_NOTES.slice(0, i).filter((x) => !x.includes("b")).length;
			const k = document.createElement("div");
			k.className = "e-hp-key e-hp-black";
			k.dataset.note = n;
			k.style.left = `calc(${(whiteIndex / whites.length) * 100}% - ${(0.32 / whites.length) * 100}%)`;
			k.style.width = `${(0.64 / whites.length) * 100}%`;
			piano.appendChild(k);
		});
		document.body.appendChild(piano);
	}

	function setStatus(t) { if (statusEl) statusEl.textContent = t; }

	function setMode(m) {
		releasePinch();
		mode = m;
		modeBtns.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.mode === m)));
		piano.classList.toggle("is-on", m === "piano");
		setStatus(m === "piano" ? "Piano: point at a key and pinch to play." : "Mouse: move your hand, pinch to click.");
	}

	/* ---------- Start / stop ---------- */
	async function start() {
		if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
			alertMsg("Your browser does not allow camera access here. Try Chrome, Edge or Safari.");
			return;
		}
		try { if (window.Tone && Tone.start) await Tone.start(); } catch (e) {}
		if (!panel) buildPanel();
		panel.classList.add("is-on");
		mainBtn.classList.add("is-on");
		mainBtn.innerHTML = '<span aria-hidden="true">✋</span> Hand control on';
		setStatus("Starting camera…");
		try {
			stream = await navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 480, facingMode: "user" }, audio: false });
		} catch (e) {
			resetButton();
			setStatus("Camera blocked. Allow camera access in your browser's address bar, then try again.");
			return;
		}
		video = video || Object.assign(document.createElement("video"), { playsInline: true, muted: true });
		video.srcObject = stream;
		await video.play();
		if (!landmarker) {
			setStatus("Loading hand tracking (first time takes a few seconds)…");
			try {
				const vision = await import(/* webpackIgnore: true */ `${MP_URL}/vision_bundle.mjs`);
				const fileset = await vision.FilesetResolver.forVisionTasks(`${MP_URL}/wasm`);
				const opts = { baseOptions: { modelAssetPath: MODEL_URL, delegate: "GPU" }, runningMode: "VIDEO", numHands: 1 };
				try { landmarker = await vision.HandLandmarker.createFromOptions(fileset, opts); }
				catch (e) { opts.baseOptions.delegate = "CPU"; landmarker = await vision.HandLandmarker.createFromOptions(fileset, opts); }
			} catch (e) {
				console.error(e);
				stopCamera();
				resetButton();
				setStatus("Hand tracking could not load. Check your connection and try again.");
				return;
			}
		}
		running = true;
		setMode(mode);
		loop();
	}

	function stopCamera() {
		if (stream) stream.getTracks().forEach((t) => t.stop());
		stream = null;
	}

	function stop() {
		running = false;
		cancelAnimationFrame(rafId);
		releasePinch();
		stopCamera();
		if (panel) panel.classList.remove("is-on");
		if (piano) piano.classList.remove("is-on");
		if (cursor) cursor.classList.remove("is-on");
		resetButton();
	}
	function resetButton() {
		mainBtn.classList.remove("is-on");
		mainBtn.innerHTML = '<span aria-hidden="true">✋</span> Hand control';
	}

	function alertMsg(t) { (window.showAlert || alert)(t); }

	/* ---------- Tracking loop ---------- */
	function loop() {
		if (!running) return;
		rafId = requestAnimationFrame(loop);
		if (video.readyState < 2 || video.currentTime === lastVideoTime) return;
		lastVideoTime = video.currentTime;
		const res = landmarker.detectForVideo(video, performance.now());
		const hand = res && res.landmarks && res.landmarks[0];
		drawPreview(hand);
		if (!hand) {
			cursor.classList.remove("is-on");
			releasePinch();
			return;
		}
		cursor.classList.add("is-on");

		const thumb = hand[4], index = hand[8], wrist = hand[0], midBase = hand[9];
		const handSize = Math.hypot(wrist.x - midBase.x, wrist.y - midBase.y) || 0.1;
		const pinchDist = Math.hypot(thumb.x - index.x, thumb.y - index.y) / handSize;

		// Pointer = midpoint of thumb and index (steady while pinching). Mirror x.
		const px = 1 - (thumb.x + index.x) / 2, py = (thumb.y + index.y) / 2;
		const margin = 0.18; // a smaller hand movement covers the whole screen
		const tx = clamp((px - margin) / (1 - 2 * margin), 0, 1) * innerWidth;
		const ty = clamp((py - margin) / (1 - 2 * margin), 0, 1) * innerHeight;
		const dist = Math.hypot(tx - sx, ty - sy);
		const a = dist > 120 ? 0.55 : dist > 30 ? 0.35 : 0.18; // adaptive smoothing
		sx += (tx - sx) * a; sy += (ty - sy) * a;
		cursor.style.transform = `translate(${sx}px, ${sy}px)`;

		const wantPinch = pinching ? pinchDist < 0.45 : pinchDist < 0.3;
		cursor.classList.toggle("is-pinch", wantPinch);

		if (mode === "piano") pianoStep(wantPinch);
		else mouseStep(wantPinch);
	}

	function drawPreview(hand) {
		const w = previewCanvas.width, h = previewCanvas.height;
		previewCtx.save();
		previewCtx.translate(w, 0); previewCtx.scale(-1, 1);
		previewCtx.drawImage(video, 0, 0, w, h);
		previewCtx.restore();
		if (!hand) { setStatusIdle(); return; }
		previewCtx.fillStyle = "#00ffaa";
		hand.forEach((p, i) => {
			previewCtx.beginPath();
			previewCtx.arc((1 - p.x) * w, p.y * h, i === 4 || i === 8 ? 4 : 2, 0, 7);
			previewCtx.fill();
		});
	}
	let idleShown = false;
	function setStatusIdle() {
		if (!idleShown) { setStatus("Show one hand to the camera."); idleShown = true; setTimeout(() => (idleShown = false), 1500); }
	}

	/* ---------- Mouse mode ---------- */
	function elementAt(x, y) {
		const el = document.elementFromPoint(x, y);
		return el && !el.closest(".e-hands-panel, .e-hands-cursor") ? el : el;
	}

	function fire(el, type, x, y, extra) {
		if (!el) return;
		const init = Object.assign({ bubbles: true, cancelable: true, composed: true, clientX: x, clientY: y, view: window, button: 0, buttons: type.endsWith("down") || type.endsWith("move") ? 1 : 0 }, extra);
		if (type.startsWith("pointer")) el.dispatchEvent(new PointerEvent(type, Object.assign({ pointerId: 7, pointerType: "mouse", isPrimary: true }, init)));
		else el.dispatchEvent(new MouseEvent(type, init));
	}

	function setRange(input, x) {
		const r = input.getBoundingClientRect();
		const min = +input.min || 0, max = input.max === "" ? 100 : +input.max, step = +input.step || 1;
		let v = min + clamp((x - r.left) / r.width, 0, 1) * (max - min);
		v = Math.round(v / step) * step;
		if (+input.value !== v) {
			input.value = v;
			input.dispatchEvent(new Event("input", { bubbles: true }));
			input.dispatchEvent(new Event("change", { bubbles: true }));
		}
	}

	const CLICKABLE = "button, a, input, select, label, summary, [onclick], [role=button], [role=tab], .tab, .js-tab, .button, .piano-key";
	const history = []; // recent cursor positions, so a click lands where you were pointing before the fingers closed

	function mouseStep(wantPinch) {
		history.push([sx, sy]); if (history.length > 8) history.shift();
		const el = elementAt(sx, sy);
		if (el !== lastHover) {
			if (lastHover) { fire(lastHover, "pointerout", sx, sy); fire(lastHover, "mouseout", sx, sy); }
			if (el) { fire(el, "pointerover", sx, sy); fire(el, "mouseover", sx, sy); }
			lastHover = el;
		}
		if (wantPinch && !pinching) {
			pinching = true;
			const [x, y] = history[Math.max(0, history.length - 5)] || [sx, sy];
			const hit = elementAt(x, y);
			if (!hit || hit.closest(".e-hands-cursor")) return;
			const target = hit.closest(CLICKABLE) || hit;
			pressTarget = target;
			flash(x, y);
			if (target.tagName === "INPUT" && target.type === "range") { setRange(target, x); return; } // keep pinching to drag
			fire(target, "pointerdown", x, y); fire(target, "mousedown", x, y);
			fire(target, "pointerup", x, y); fire(target, "mouseup", x, y);
			if (target.tagName === "SELECT") openSelect(target);
			else if (/^(INPUT|TEXTAREA)$/.test(target.tagName) && !/^(checkbox|radio|button|submit|file)$/.test(target.type)) target.focus();
			else if (typeof target.click === "function") target.click();
			else fire(target, "click", x, y);
		} else if (pinching && wantPinch) {
			if (pressTarget && pressTarget.tagName === "INPUT" && pressTarget.type === "range") setRange(pressTarget, sx);
		} else if (pinching && !wantPinch) {
			releasePinch();
		} else if (el) {
			fire(el, "pointermove", sx, sy); fire(el, "mousemove", sx, sy);
		}
	}

	function flash(x, y) {
		const f = document.createElement("div");
		f.className = "e-hands-flash";
		f.style.left = x + "px"; f.style.top = y + "px";
		document.body.appendChild(f);
		setTimeout(() => f.remove(), 450);
	}

	function releasePinch() {
		if (pianoNote) stopNote();
		pinching = false;
		pressTarget = null;
	}

	// Native dropdowns can't be opened by script; step to the next option instead.
	function openSelect(sel) {
		const opts = [...sel.options].filter((o) => !o.disabled);
		const i = opts.indexOf(sel.selectedOptions[0]);
		const next = opts[(i + 1) % opts.length];
		if (next) {
			sel.value = next.value;
			sel.dispatchEvent(new Event("change", { bubbles: true }));
			sel.dispatchEvent(new Event("input", { bubbles: true }));
			setStatus(`${sel.id.replace(/^synth-|-/g, " ").trim() || "Option"}: ${next.textContent}`);
		}
	}

	/* ---------- Piano mode ---------- */
	function synth() { const u = window.g_synthUi, so = window.g_songObject; return (u && u.currentSynth) || (so && so.synths && so.synths[0]) || null; }
	function stepLen() { const bpm = (window.g_songObject && window.g_songObject.bpm) || 120; return 60 / bpm / 4; }

	function keyAt(x, y) {
		const el = document.elementFromPoint(x, y);
		return el && el.closest ? el.closest(".e-hp-key") : null;
	}

	function pianoStep(wantPinch) {
		const key = keyAt(sx, sy);
		piano.querySelectorAll(".is-hover").forEach((k) => k !== key && k.classList.remove("is-hover"));
		if (key) key.classList.add("is-hover");
		if (wantPinch) {
			pinching = true;
			if (key && key.dataset.note !== pianoNote) playNote(key.dataset.note, key);
		} else if (pinching) {
			pinching = false;
			stopNote();
		}
	}

	function playNote(note, key) {
		const s = synth();
		if (!s) { setStatus("Pick a synth first (open the Synth tab)."); return; }
		try {
			s.filterSweep && s.filterSweep(null, null, Tone.now(), 0.01);
			if (pianoNote) s.glideTo(note, 0, Tone.now(), stepLen());
			else s.triggerAttack(note, 0, Tone.now(), stepLen());
		} catch (e) { console.warn(e); }
		piano.querySelectorAll(".is-down").forEach((k) => k.classList.remove("is-down"));
		key.classList.add("is-down");
		pianoNote = note;
		setStatus(`Playing ${note}`);
	}

	function stopNote() {
		const s = synth();
		try { s && s.triggerRelease(); } catch (e) {}
		pianoNote = null;
		piano && piano.querySelectorAll(".is-down").forEach((k) => k.classList.remove("is-down"));
	}

	function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

	function boot() { mainBtn = buildButton(); }
	if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
	else boot();
	window.electranceHands = { start: () => start(), stop: () => stop() };
})();
