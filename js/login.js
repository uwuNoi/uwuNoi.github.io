import { LOGIN } from './config.js';

const fail = (code) => Object.assign(new Error(code), { code });
const b64 = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const random = () => b64(crypto.getRandomValues(new Uint8Array(32)));
const REASONS = { owner: 'notOwner', setup: 'signInSetup' };

export function createLogin(config = LOGIN, win = window) {
  const read = (k) => { try { return JSON.parse(win.sessionStorage.getItem(k)); } catch { return null; } };
  const write = (k, v) => { try { if (v) win.sessionStorage.setItem(k, JSON.stringify(v)); else win.sessionStorage.removeItem(k); return true; } catch { return false; } };
  const home = `${win.location.origin}/`;

  return {
    ready: !!(config.clientId && config.worker),
    async start() {
      const verifier = random(), state = random(), { search, hash } = win.location;
      if (!write('signing', { verifier, state, back: (/[?&]edit\b/.test(search) ? search : '?edit') + hash })) throw fail('signInFailed');
      const challenge = b64(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))));
      win.location.assign(`https://github.com/login/oauth/authorize?${new URLSearchParams({ client_id: config.clientId, redirect_uri: home, state, code_challenge: challenge, code_challenge_method: 'S256', login: config.owner, allow_signup: 'false' })}`);
    },
    callback() {
      const q = new URLSearchParams(win.location.search);
      if (!q.has('state') || !(q.has('code') || q.has('error'))) return null;
      const was = read('signing');
      write('signing', null);
      win.history.replaceState(null, '', `/${was?.back ?? '?edit'}`);
      if (!was || was.state !== q.get('state')) return { problem: 'signInFailed' };
      if (q.has('error')) return q.get('error') === 'access_denied' ? null : { problem: 'signInFailed' };
      return { code: q.get('code'), verifier: was.verifier };
    },
    async token(back) {
      if (back?.problem) throw fail(back.problem);
      if (back) {
        let r, data;
        try {
          r = await fetch(config.worker, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(back), signal: AbortSignal.timeout(12000) });
          data = await r.json();
        } catch (e) { console.warn('登入服務沒有回應', e); throw fail('signInFailed'); }
        if (!r.ok || !data.token) throw fail(REASONS[data.error] ?? 'signInFailed');
        write('github', { token: data.token, until: Date.now() + data.expires * 1000 });
        return data.token;
      }
      const kept = read('github');
      if (kept?.until > Date.now() + 60000) return kept.token;
      this.forget();
      return '';
    },
    forget() { write('github', null); },
    async open(back, files) {
      const token = this.ready && await this.token(back);
      if (!token) return null;
      const { openGithubStore } = await import('./store-github.js');
      return openGithubStore({ token, config, files, signIn: () => this.start(), expired: () => this.forget() });
    },
  };
}
