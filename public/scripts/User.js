const channel = 'BroadcastChannel' in window ? new BroadcastChannel('auth_channel') : null;
if (channel) channel.onmessage = e => { if (e.data === 'logout') location.href = 'Sofa.html'; };

new Vue({
  el: '#app',
  data: {
    login: '', goods: [], loading: true, loadError: false,
    selected: null, quantity: 1, file: null,
    isExitModalOpen: false, downOnBackdrop: false,
    chat: { open: false, input: '', messages: [], history: [], busy: false },
  },
  computed: {
    mult() { return Math.max(1, Number(this.selected && this.selected.multiplicity) || 1); },
    minQ() {
      const m = Math.max(1, Number(this.selected && this.selected.min_order_quantity) || 1);
      return Math.ceil(m / this.mult) * this.mult;
    },
    qtyError() {
      const q = Number(this.quantity);
      if (!Number.isInteger(q) || q < this.minQ) return 'Минимум ' + this.minQ + ' шт.';
      if (q % this.mult !== 0) return 'Количество должно быть кратно ' + this.mult + '.';
      return '';
    },
    total() { return this.selected ? Math.round(Number(this.selected.price) * (Number(this.quantity) || 0) * 100) / 100 : 0; },
    accept() { const f = this.selected && this.selected.maket_format; return f ? '.' + String(f).toLowerCase() + (f === 'jpg' ? ',.jpeg' : '') : ''; },
    canAdd() { return !this.qtyError && (!this.selected.need_maket || this.file); },
  },
  mounted() {
    fetch('/api/authenticate', { credentials: 'include' })
      .then(r => { if (!r.ok) throw 0; return r.json(); })
      .then(d => { if (!d || !d.success) throw 0; this.login = d.login || ''; this.fetchGoods(); })
      .catch(() => { location.href = 'Sofa.html'; });
  },
  methods: {
    fmt(n) { return Number(n).toLocaleString('ru-RU'); },
    safeLink(u) { return /^https?:\/\//.test(u || ''); },
    notify(m, t) {
      const c = document.getElementById('notifications'), n = document.createElement('div');
      n.className = 'notification ' + (t || 'success'); n.innerText = m; c.appendChild(n);
      setTimeout(() => n.remove(), 3000);
    },
    onDown(e) { this.downOnBackdrop = e.target === e.currentTarget; },
    onUp(e) {
      if (this.downOnBackdrop && e.target === e.currentTarget) { this.selected = null; this.isExitModalOpen = false; }
      this.downOnBackdrop = false;
    },
    fetchGoods() {
      this.loading = true; this.loadError = false;
      fetch('/api/getgoods', { credentials: 'include' })
        .then(r => { if (!r.ok) throw 0; return r.json(); })
        .then(d => { this.goods = Array.isArray(d) ? d : []; })
        .catch(() => { this.loadError = true; })
        .finally(() => { this.loading = false; });
    },
    openProduct(g) { this.selected = g; this.file = null; this.$nextTick(() => { this.quantity = this.minQ; }); },
    step(d) { this.quantity = Math.max(this.minQ, (Number(this.quantity) || this.minQ) + d * this.mult); },
    onFile(e) {
      const f = e.target.files[0], want = this.selected.maket_format;
      if (!f) return;
      let ext = f.name.split('.').pop().toLowerCase(); if (ext === 'jpeg') ext = 'jpg';
      if (want && ext !== String(want).toLowerCase()) {
        this.notify('Неверный формат файла! Ожидается ' + String(want).toUpperCase(), 'error');
        e.target.value = ''; this.file = null; return;
      }
      this.file = f;
    },
    addToCart() {
      if (!this.canAdd) return;
      const fd = new FormData();
      fd.append('article', this.selected.article); fd.append('quantity', this.quantity);
      if (this.selected.need_maket) fd.append('file', this.file);
      fetch('/api/addToCart', { method: 'POST', credentials: 'include', body: fd })
        .then(r => { if (r.status === 401) { location.href = 'Sofa.html'; return; } if (!r.ok) throw 0; this.notify('Товар добавлен в корзину ♥'); this.selected = null; })
        .catch(() => this.notify('Ошибка при добавлении в корзину', 'error'));
    },
    logout() {
      fetch('/api/logout', { method: 'POST', credentials: 'include' })
        .then(r => { if (!r.ok) throw 0; if (channel) channel.postMessage('logout'); location.href = 'Sofa.html'; })
        .catch(() => this.notify('Не удалось выйти', 'error'));
    },
    sendMessage() {
      const text = this.chat.input.trim(); if (!text || this.chat.busy) return;
      this.chat.input = ''; this.chat.busy = true;
      this.chat.messages.push({ id: Date.now(), text, user: true });
      this.chat.history.push('Пользователь: ' + text);
      fetch('/api/gemini', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ input: text, history: this.chat.history }) })
        .then(r => { if (!r.ok) throw 0; return r.json(); })
        .then(d => { this.chat.messages.push({ id: Date.now() + 1, text: d.response, user: false }); this.chat.history.push('Бот: ' + d.response); })
        .catch(() => this.chat.messages.push({ id: Date.now() + 1, text: 'Помощник сейчас недоступен. Попробуйте позже.', user: false }))
        .finally(() => { this.chat.busy = false; this.$nextTick(() => { const l = this.$refs.chatList; if (l) l.scrollTop = l.scrollHeight; }); });
    },
  },
});
