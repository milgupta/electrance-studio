"use strict";
// Electrance accounts (Firebase Auth + Realtime Database).
//
// The values below are NOT secrets. A Firebase web config identifies the
// project to the client; it is meant to ship in the browser. Access is
// controlled by Firebase Auth and by the Realtime Database rules in
// database.rules.json, not by hiding this config.
//
// Project: electrance (electrance-3a23e). See docs/firebase-setup.md.
window.ELECTRANCE_FIREBASE = {
	apiKey: "AIzaSyCxFRHxHK6cuYTUKQRb1ca1P9fmrJV2b2k",
	authDomain: "electrance-3a23e.firebaseapp.com",
	databaseURL: "https://electrance-3a23e-default-rtdb.firebaseio.com",
	projectId: "electrance-3a23e",
	appId: "1:34805023124:web:0d12c249eaf62314768f81",
};

window.electranceAuth = (() => {
	let app = null;

	const get = () => {
		if (!app) {
			if (!window.firebase || !firebase.initializeApp) throw new Error("Firebase library did not load");
			app = firebase.apps && firebase.apps.length ? firebase.app() : firebase.initializeApp(ELECTRANCE_FIREBASE);
		}
		return app;
	};

	const safeNext = (n) => (n && /^[a-z0-9_-]+\.html(#.*)?$/i.test(n) ? n : "studio.html");

	// Firebase restores a persisted session asynchronously, so currentUser is
	// null for the first moment after load. Wait for the first auth state event
	// rather than reading currentUser directly, or the studio gate would bounce
	// signed-in visitors to the login page on every refresh.
	const firstAuthState = () =>
		new Promise((resolve, reject) => {
			const unsub = firebase.auth().onAuthStateChanged(
				(u) => { unsub(); resolve(u); },
				(e) => { unsub(); reject(e); }
			);
		});

	// login.html matches on message text, so keep these strings stable:
	// /Invalid login/i  -> "Wrong email or password."
	// /already registered/i -> "That email already has an account."
	const FRIENDLY = {
		"auth/invalid-credential": "Invalid login credentials.",
		"auth/invalid-login-credentials": "Invalid login credentials.",
		"auth/wrong-password": "Invalid login credentials.",
		"auth/user-not-found": "Invalid login credentials.",
		"auth/email-already-in-use": "That email is already registered.",
		"auth/invalid-email": "Enter a valid email address.",
		"auth/weak-password": "Password needs at least 6 characters.",
		"auth/too-many-requests": "Too many attempts. Wait a minute, then try again.",
		"auth/network-request-failed": "Network problem. Check your connection and try again.",
		"auth/user-disabled": "That account has been disabled.",
		"auth/operation-not-allowed": "Email sign-in is not enabled for this project.",
	};

	const normalize = (e) => {
		const code = (e && e.code) || "";
		let text = FRIENDLY[code];
		// Misconfiguration (placeholder or wrong web config) rather than a user error.
		// Firebase's own text here is unreadable, so say what actually needs doing.
		if (!text && /api-key|invalid-api-key|configuration-not-found|app-deleted/i.test(code)) {
			text = "Sign-in is not configured for this site yet.";
			console.error("Firebase config looks wrong or is still a placeholder. See docs/firebase-setup.md.", e);
		}
		const err = new Error(text || (e && e.message) || "Something went wrong.");
		err.code = code;
		return err;
	};

	// Sign-in counters. Cosmetic only — see docs/firebase-setup.md.
	const bumpCounters = async (isNewAccount) => {
		const u = firebase.auth().currentUser;
		if (!u) return;
		const now = firebase.database.ServerValue.TIMESTAMP;
		const plusOne = firebase.database.ServerValue.increment(1);
		const base = "users/" + u.uid + "/";
		const updates = {};
		updates[base + "email"] = u.email || null;
		updates[base + "displayName"] = u.displayName || null;
		updates[base + "lastSignInAt"] = now;
		updates[base + "signInCount"] = plusOne;
		updates["stats/totalSignIns"] = plusOne;
		if (isNewAccount) {
			updates[base + "createdAt"] = now;
			updates["stats/totalUsers"] = plusOne;
		}
		await firebase.database().ref().update(updates);
	};

	return {
		client: get,
		safeNext,

		async session() {
			get();
			const user = await firstAuthState();
			return user ? { user: user, uid: user.uid } : null;
		},

		async signUp(email, password, name) {
			get();
			let cred;
			try {
				cred = await firebase.auth().createUserWithEmailAndPassword(email, password);
			} catch (e) {
				throw normalize(e);
			}
			// Best effort, never blocks sign-up.
			if (name) { try { await cred.user.updateProfile({ displayName: name }); } catch (e) { console.warn(e); } }
			try { await cred.user.sendEmailVerification(); } catch (e) { console.warn(e); }
			await this.recordSignIn(true);
			// Firebase signs the new user in immediately, so login.html takes its
			// "account created, open the studio" path rather than asking them to
			// confirm an email first.
			return { session: { user: cred.user }, user: cred.user };
		},

		async signIn(email, password) {
			get();
			let cred;
			try {
				cred = await firebase.auth().signInWithEmailAndPassword(email, password);
			} catch (e) {
				throw normalize(e);
			}
			await this.recordSignIn(false);
			return { session: { user: cred.user }, user: cred.user };
		},

		async recordSignIn(isNewAccount) {
			try { await bumpCounters(!!isNewAccount); } catch (e) { console.warn(e); }
		},

		// Public, read-only totals for display: { totalUsers, totalSignIns }.
		async stats() {
			try {
				get();
				const snap = await firebase.database().ref("stats").once("value");
				const v = snap.val() || {};
				return { totalUsers: v.totalUsers || 0, totalSignIns: v.totalSignIns || 0 };
			} catch (e) {
				console.warn(e);
				return null;
			}
		},

		async signOut() {
			get();
			try { await firebase.auth().signOut(); } catch (e) { console.warn(e); }
			location.href = "login.html";
		},

		// Studio gate: send signed-out visitors to the sign-in page, keeping any share link.
		async requireSession() {
			let s = null;
			try { s = await this.session(); } catch (e) { console.error(e); }
			if (!s) {
				const next = "studio.html" + (location.hash || "");
				location.replace("login.html?next=" + encodeURIComponent(next));
				return null;
			}
			return s;
		},
	};
})();
