"use strict";
// Electrance accounts (Supabase Auth). The publishable key is safe in the browser;
// row-level security in the database limits each user to their own rows.
window.ELECTRANCE_SUPABASE = {
	url: "https://vbhslbzkoaphtgnijzhq.supabase.co",
	key: "sb_publishable_5I9wxeB47x4ahbXlX5h4hQ_qMmNGpwo",
};

window.electranceAuth = (() => {
	let client = null;
	const get = () => {
		if (!client) {
			if (!window.supabase) throw new Error("Supabase library did not load");
			client = window.supabase.createClient(ELECTRANCE_SUPABASE.url, ELECTRANCE_SUPABASE.key, {
				auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
			});
		}
		return client;
	};
	const safeNext = (n) => (n && /^[a-z0-9_-]+\.html(#.*)?$/i.test(n) ? n : "studio.html");

	return {
		client: get,
		safeNext,
		async session() {
			const { data } = await get().auth.getSession();
			return data.session;
		},
		async signUp(email, password, name) {
			const { data, error } = await get().auth.signUp({
				email, password,
				options: { data: { display_name: name || "" }, emailRedirectTo: location.origin + "/login.html" },
			});
			if (error) throw error;
			if (data.session) await this.recordSignIn();
			return data;
		},
		async signIn(email, password) {
			const { data, error } = await get().auth.signInWithPassword({ email, password });
			if (error) throw error;
			await this.recordSignIn();
			return data;
		},
		async recordSignIn() {
			try { await get().rpc("record_sign_in", { agent: navigator.userAgent }); } catch (e) { console.warn(e); }
		},
		async signOut() {
			await get().auth.signOut();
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
