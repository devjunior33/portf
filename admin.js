(() => {
  'use strict';
  const URL_BASE = 'https://uloarsuwsopocfeqfwoq.supabase.co';
  const PUBLIC_KEY = 'sb_publishable_VMinen1e2lfnC8DS1_EVWg_bq54HS3I';
  const el = id => document.getElementById(id);
  let session = null, factor = null, offset = 0, busy = false;
  const pageSize = 50;
  const notice = msg => { el('notice').textContent = msg; };
  const panel = name => {
    for (const id of ['login-panel','mfa-panel','admin-panel']) el(id).hidden = id !== name;
    el('logout').hidden = name === 'login-panel';
  };
  async function request(path, options = {}, token = session?.access_token) {
    const headers = { apikey: PUBLIC_KEY, 'Content-Type': 'application/json', ...options.headers };
    if (token) headers.Authorization = 'Bearer ' + token;
    const res = await fetch(URL_BASE + path, {
      ...options, headers, cache: 'no-store', credentials: 'omit', redirect: 'error'
    });
    if (!res.ok) throw new Error('Requête refusée');
    const body = await res.text();
    return body ? JSON.parse(body) : null;
  }
  const post = (path, data, token) => request(path, {method:'POST', body:JSON.stringify(data)}, token);
  function clear() {
    session = null; factor = null; offset = 0;
    el('items').replaceChildren(); el('secret').textContent = ''; el('secret').hidden = true;
    el('code').value = ''; el('password').value = ''; panel('login-panel');
  }
  function claims(token) {
    try { return JSON.parse(atob(token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/'))); }
    catch { return {}; }
  }
  async function fresh() {
    if (!session) throw new Error('Session absente');
    if ((claims(session.access_token).exp || 0) * 1000 < Date.now() + 60000) {
      const renewed = await post('/auth/v1/token?grant_type=refresh_token', {refresh_token:session.refresh_token}, null);
      session = renewed;
    }
  }
  async function enter() {
    const user = await request('/auth/v1/user');
    if (user.app_metadata?.role !== 'admin') {
      await logout(); notice('Accès refusé.'); return;
    }
    if (claims(session.access_token).aal === 'aal2') {
      el('secret').textContent = ''; el('secret').hidden = true;
      panel('admin-panel'); notice(''); await load(); return;
    }
    factor = (user.factors || []).find(f => f.factor_type === 'totp' && f.status === 'verified')?.id || null;
    panel('mfa-panel');
    el('enroll').hidden = !!factor;
    el('mfa-form').hidden = !factor;
    el('mfa-help').textContent = factor ? 'Saisissez votre code TOTP.' : 'Ajoutez votre compte à une application TOTP.';
  }
  async function logout() {
    try { if (session) await request('/auth/v1/logout?scope=local', {method:'POST'}); }
    finally { clear(); }
  }
  async function load() {
    await fresh();
    const query = new URLSearchParams({
      select:'id,category,message,status,created_at', order:'created_at.desc,id.desc',
      limit:String(pageSize), offset:String(offset)
    });
    if (el('filter').value) query.set('status','eq.' + el('filter').value);
    const rows = await request('/rest/v1/anonymous_feedback?' + query);
    const items = el('items'); items.replaceChildren();
    for (const row of rows) {
      if (!/^\d+$/.test(String(row.id))) continue;
      const card = document.createElement('article'); card.className = 'item';
      const title = document.createElement('h3'); title.textContent = row.category;
      const meta = document.createElement('p'); meta.className = 'meta';
      meta.textContent = row.status + ' · ' + new Date(row.created_at).toLocaleString('fr-FR');
      const message = document.createElement('p'); message.textContent = row.message;
      const actions = document.createElement('div'); actions.className = 'actions';
      for (const [label, value] of [['Marquer lu','lu'],['Archiver','archive'],['Supprimer',null]]) {
        const btn = document.createElement('button'); btn.type = 'button'; btn.textContent = label;
        if (!value) btn.className = 'danger';
        btn.addEventListener('click', () => run(async () => {
          if (!value && !confirm('Supprimer définitivement cet avis ?')) return;
          await fresh();
          await request('/rest/v1/anonymous_feedback?id=eq.' + encodeURIComponent(row.id), {
            method:value ? 'PATCH' : 'DELETE',
            headers:{Prefer:'return=minimal'},
            ...(value ? {body:JSON.stringify({status:value})} : {})
          });
          notice('Avis mis à jour.'); await load();
        }));
        actions.append(btn);
      }
      card.append(title, meta, message, actions); items.append(card);
    }
    if (!rows.length) { const p = document.createElement('p'); p.textContent = 'Aucun avis sur cette page.'; items.append(p); }
    el('page').textContent = 'Page ' + (Math.floor(offset / pageSize) + 1);
    el('prev').disabled = offset === 0; el('next').disabled = rows.length < pageSize;
  }
  async function run(fn) {
    if (busy) return;
    busy = true;
    try { await fn(); }
    catch { notice('Opération impossible. Vérifiez la connexion et les droits, puis réessayez.'); }
    finally { busy = false; }
  }
  el('login-form').addEventListener('submit', e => {
    e.preventDefault(); run(async () => {
      const email = el('email').value.trim(), password = el('password').value;
      el('password').value = '';
      try {
        session = await post('/auth/v1/token?grant_type=password', {email,password}, null);
        notice(''); await enter();
      } catch { clear(); notice('Connexion impossible.'); }
    });
  });
  el('enroll').addEventListener('click', () => run(async () => {
    await fresh();
    const result = await post('/auth/v1/factors', {factor_type:'totp'});
    factor = result.id;
    el('secret').textContent = 'Clé secrète à saisir dans votre application TOTP : ' + result.totp.secret;
    el('secret').hidden = false; el('enroll').hidden = true; el('mfa-form').hidden = false;
  }));
  el('mfa-form').addEventListener('submit', e => {
    e.preventDefault(); run(async () => {
      const code = el('code').value;
      if (!factor || !/^\d{6}$/.test(code)) return;
      await fresh();
      const path = '/auth/v1/factors/' + encodeURIComponent(factor);
      const challenge = await post(path + '/challenge', {});
      session = await post(path + '/verify', {challenge_id:challenge.id, code});
      el('code').value = ''; el('secret').textContent = ''; el('secret').hidden = true;
      await enter();
    });
  });
  el('logout').addEventListener('click', () => run(async () => { await logout(); notice('Déconnecté.'); }));
  el('refresh').addEventListener('click', () => run(load));
  el('filter').addEventListener('change', () => run(async () => { offset = 0; await load(); }));
  el('prev').addEventListener('click', () => run(async () => { offset = Math.max(0, offset-pageSize); await load(); }));
  el('next').addEventListener('click', () => run(async () => { offset += pageSize; await load(); }));
  window.addEventListener('pagehide', clear);
})();
