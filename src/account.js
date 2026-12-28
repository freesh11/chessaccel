// Sign-in and syncing with Supabase over plain HTTP. No DOM in here, so test.mjs can run it.
import { merge } from './plan.js';

export class Account {
  // local: { get(), put(data) } reads and replaces the progress saved in this browser.
  constructor({ url, key }, { storage, local, fetch = globalThis.fetch.bind(globalThis), onChange = () => {} }) {
    Object.assign(this, { url, key, storage, local, fetch, onChange });
    this.edits = 0; this.status = this.session ? 'saving' : 'out';
  }
  // session: { access, refresh, expires, uid, email }.  mark: { uid, rev, dirty }, what this browser last agreed with the server.
  get session() { return this.#read('session'); }
  get mark() { return this.#read('mark') || {}; }
  #read(k) { try { return JSON.parse(this.storage.getItem('chessaccel:' + k)); } catch { return null; } }
  #write(k, v) { v == null ? this.storage.removeItem('chessaccel:' + k) : this.storage.setItem('chessaccel:' + k, JSON.stringify(v)); }
  #set(status) { this.status = status; this.onChange(status); }

  async #token(grant, body) {
    const r = await this.fetch(`${this.url}/auth/v1/token?grant_type=${grant}`, { method: 'POST', headers: { apikey: this.key, 'content-type': 'application/json' }, body: JSON.stringify(body) });
    if (r.status === 400 || r.status === 401 || r.status === 403) throw Object.assign(new Error('refused'), { refused: true });
    if (!r.ok) throw new Error('auth ' + r.status);
    const s = await r.json();
    if (grant === 'refresh_token' && !this.session) throw new Error('signed out meanwhile');
    this.#write('session', { access: s.access_token, refresh: s.refresh_token, expires: Date.now() + s.expires_in * 1000, uid: s.user.id, email: s.user.email });
  }
  async signIn(email, password) {
    await this.#token('password', { email, password });
    const { uid } = this.session;
    // First time with this login here: anything already done in this browser has to be merged in.
    if (this.mark.uid !== uid) this.#write('mark', { uid, rev: 0, dirty: Object.keys(this.local.get()).length > 0 });
    return this.sync();
  }
  signOut() { this.#write('session', null); this.#set('out'); }

  async #rest(path, options = {}, retry = true) {
    if (this.session.expires < Date.now() + 6e4) {
      const { refresh } = this.session;
      try { await this.#token('refresh_token', { refresh_token: refresh }); }
      catch (e) { if (!e.refused || !this.session || this.session.refresh === refresh) throw e; } // another tab may have renewed it first
    }
    const r = await this.fetch(`${this.url}/rest/v1/progress${path}`, { ...options, headers: { apikey: this.key, authorization: 'Bearer ' + this.session.access, 'content-type': 'application/json', prefer: 'return=representation' } });
    if (r.status === 401 && retry) { this.#write('session', { ...this.session, expires: 0 }); return this.#rest(path, options, false); }
    if (r.status === 409) return []; // another device created the row first
    if (!r.ok) throw new Error('progress ' + r.status);
    return r.json();
  }

  changed() { // call after every local change
    if (!this.session) { if (this.mark.uid) this.#write('mark', { ...this.mark, dirty: true }); return; }
    this.edits++; this.#write('mark', { ...this.mark, dirty: true });
    if (this.status !== 'out') this.#set('saving');
    clearTimeout(this.timer); this.timer = setTimeout(() => this.sync(), 2000);
  }
  // Resolves true when newer progress was written into this browser and the page should reload.
  sync() { return this.running ||= this.#sync().finally(() => { this.running = null; }); }
  async #sync() {
    if (!this.session) return false;
    try {
      for (let tries = 0; tries < 4; tries++) {
        const [row] = await this.#rest(`?select=rev,data&user_id=eq.${this.session.uid}`), { uid } = this.session;
        const mark = this.mark;
        if (row && row.rev !== mark.rev) { // someone else saved since we last looked
          this.local.put(mark.dirty ? merge(this.local.get(), row.data) : row.data);
          this.#write('mark', { uid, rev: row.rev, dirty: !!mark.dirty });
          return true; // reload at once: this page still holds the old progress. A merge is uploaded after the reload.
        }
        if (row && !mark.dirty) break;
        const edits = this.edits, data = this.local.get(), rev = (row?.rev || 0) + 1;
        // The rev filter makes the save fail, not overwrite, if another device got in between.
        const [saved] = row ? await this.#rest(`?user_id=eq.${uid}&rev=eq.${row.rev}`, { method: 'PATCH', body: JSON.stringify({ rev, data }) }) : await this.#rest('', { method: 'POST', body: JSON.stringify({ rev, data }) });
        if (!saved) continue;
        this.#write('mark', { uid, rev, dirty: this.edits !== edits });
        break;
      }
      if (this.session) this.#set(this.mark.dirty ? 'saving' : 'saved');
    } catch (e) {
      if (!this.session) this.#set('out');
      else if (e.refused) { this.#write('session', null); this.#set('expired'); }
      else { console.error(e); this.#set('offline'); }
    }
    return false;
  }
}
