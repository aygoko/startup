const channel = 'BroadcastChannel' in window ? new BroadcastChannel('auth_channel') : null;
if (channel) channel.onmessage = e => { if (e.data === 'logout') location.href = 'Sofa.html'; };

new Vue({
  el: '#app',
  data: { loading: true, saving: false, login: '', newLogin: '', email: '', nickname: '', vk: '', isAuthor: false },
  mounted() {
    fetch('/api/authenticate', { credentials: 'include' })
      .then(r => { if (!r.ok) throw 0; return r.json(); })
      .then(d => {
        if (!d || !d.success) throw 0;
        this.login = this.newLogin = d.login || ''; this.email = d.email || '';
        return fetch('/api/checkUserFields?login=' + encodeURIComponent(this.login), { credentials: 'include' })
          .then(r => (r.ok ? r.json() : {})).catch(() => ({}));
      })
      .then(f => { if (f && f.nickname && f.vk) { this.nickname = f.nickname; this.vk = f.vk; this.isAuthor = true; } this.loading = false; })
      .catch(() => { location.href = 'Sofa.html'; });
  },
  methods: {
    notify(m, t) {
      const c = document.getElementById('notifications'), n = document.createElement('div');
      n.className = 'notification ' + (t || 'success'); n.innerText = m; c.appendChild(n);
      setTimeout(() => n.remove(), 3000);
    },
    save() {
      this.saving = true;
      fetch('/api/changeLogin', { method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ login: this.newLogin }) })
        .then(r => r.text().then(t => {
          if (r.status === 401) { location.href = 'Sofa.html'; return; }
          if (!r.ok) {
            const low = t.toLowerCase();
            return this.notify(low.includes('exists') ? 'Пользователь с таким именем уже существует.' : 'Не удалось изменить логин. Попробуйте позже.', 'error');
          }
          this.login = this.newLogin; this.notify('Логин успешно изменён!');
        }))
        .catch(() => this.notify('Нет связи с сервером.', 'error'))
        .finally(() => { this.saving = false; });
    },
    logout() {
      fetch('/api/logout', { method: 'POST', credentials: 'include' })
        .then(r => { if (!r.ok) throw 0; if (channel) channel.postMessage('logout'); location.href = 'Sofa.html'; })
        .catch(() => this.notify('Не удалось выйти', 'error'));
    },
  },
});
