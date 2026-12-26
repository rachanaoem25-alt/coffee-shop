/* =====================================================
   Rachana Cafe - app.js (កំណែកែសម្រួល)
   ===================================================== */
(function () {
  'use strict';

  const RATE = 4100; // $1 = 4,100៛
  const SHOP_PHONE = '096 698 4487';

  /* កំណត់តាមរយៈ Backend / Proxy ដើម្បីកុំឱ្យលាតត្រដាង Bot Token ក្នុង Browser */
  const ORDER_WEBHOOK_URL = ''; // ឧទាហរណ៍: 'https://your-worker.workers.dev/order'
  const TELEGRAM_BOT_TOKEN = '';
  const TELEGRAM_CHAT_ID = '';

  function getSchedule(date = new Date()) {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Phnom_Penh',
      weekday: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    }).formatToParts(date);
    const get = (t) => parts.find((x) => x.type === t)?.value || '';
    const weekday = get('weekday');
    const isWeekend = weekday === 'Sat' || weekday === 'Sun';
    const openMin = isWeekend ? 7 * 60 : 6 * 60 + 30;
    const closeMin = isWeekend ? 22 * 60 : 21 * 60;
    const nowMin = (parseInt(get('hour'), 10) % 24) * 60 + parseInt(get('minute'), 10);
    return {
      isWeekend,
      openMin,
      closeMin,
      nowMin,
      openStr: isWeekend ? '07:00' : '06:30',
      closeStr: isWeekend ? '22:00' : '21:00'
    };
  }

  function formatOrderMessage(order, note) {
    const lines = [
      '🆕 កម្មង់ថ្មី ' + order.id,
      '👤 ' + order.name,
      '📞 ' + order.phone,
      '',
      ...order.items.map((i) => '☕ ' + i.name + ' ×' + i.qty + ' (' + usd(i.price) + ')'),
      '',
      '💰 សរុប: ' + usd(order.total) + ' (' + riel(order.total) + ')',
      '🕒 ' + order.status
    ];
    if (note) lines.push('📝 ចំណាំ: ' + note);
    return lines.join('\n');
  }

  async function sendOrderNotification(order, note) {
    const text = formatOrderMessage(order, note);
    if (ORDER_WEBHOOK_URL) {
      try {
        const res = await fetch(ORDER_WEBHOOK_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ order, note, text })
        });
        return res.ok;
      } catch (e) {
        return false;
      }
    }
    if (!/^\d+:/.test(TELEGRAM_BOT_TOKEN) || !/^-?\d+$/.test(TELEGRAM_CHAT_ID)) return null;
    try {
      const res = await fetch('https://api.telegram.org/bot' + TELEGRAM_BOT_TOKEN + '/sendMessage', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chat_id: TELEGRAM_CHAT_ID, text })
      });
      const data = await res.json();
      return !!data.ok;
    } catch (e) {
      return false;
    }
  }

  function notifyShop(order, note) {
    sendOrderNotification(order, note).then((ok) => {
      if (ok === false) {
        toast('⚠️ មិនអាចផ្ញើទៅហាងបានទេ សូមទូរស័ព្ទទៅ ' + SHOP_PHONE);
      }
    });
  }

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const load = (k, d) => {
    try {
      const v = JSON.parse(localStorage.getItem(k));
      return v === null ? d : v;
    } catch (e) {
      return d;
    }
  };
  const save = (k, v) => {
    try {
      localStorage.setItem(k, JSON.stringify(v));
      return true;
    } catch (e) {
      return false;
    }
  };
  const usd = (n) => '$' + Number(n || 0).toFixed(2);
  const riel = (n) => Math.round(Number(n || 0) * RATE).toLocaleString('en-US') + '៛';
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  async function hash(text) {
    if (window.crypto && crypto.subtle) {
      const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
      return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
    }
    return 'plain:' + btoa(unescape(encodeURIComponent(text)));
  }

  let cart = load('rc_cart', []);
  let user = load('rc_user', null);
  function toast(msg) {
    let box = $('#rc-toasts');
    if (!box) {
      box = document.createElement('div');
      box.id = 'rc-toasts';
      document.body.appendChild(box);
    }
    const t = document.createElement('div');
    t.className = 'rc-toast';
    t.textContent = msg;
    box.appendChild(t);
    setTimeout(() => t.classList.add('rc-out'), 2600);
    setTimeout(() => t.remove(), 3100);
  }

  function openModal(title, html) {
    closeModal();
    const o = document.createElement('div');
    o.className = 'rc-overlay';
    o.id = 'rc-modal';
    o.innerHTML =
      '<div class="rc-modal" role="dialog" aria-modal="true">' +
      '<button class="rc-x" aria-label="បិទ">✕</button>' +
      '<h3>' + title + '</h3>' + html + '</div>';
    o.addEventListener('click', (e) => {
      if (e.target === o || e.target.classList.contains('rc-x')) closeModal();
    });
    document.body.appendChild(o);
    return o;
  }
  function closeModal() { const m = $('#rc-modal'); if (m) m.remove(); }
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { closeModal(); closeCart(); }
  });

  function buildHeaderTools() {
    const header = $('.site-header');
    if (!header) return;
    const box = document.createElement('div');
    box.className = 'rc-tools';
    box.innerHTML =
      '<button id="rc-user-btn" class="rc-btn"></button>' +
      '<button id="rc-cart-btn" class="rc-btn rc-cart-btn" aria-label="កន្ត្រក">🛒 <span id="rc-count">0</span></button>';
    header.appendChild(box);
    $('#rc-user-btn').addEventListener('click', onUserClick);
    $('#rc-cart-btn').addEventListener('click', openCart);
    updateHeader();
  }

  function updateHeader() {
    const btn = $('#rc-user-btn');
    if (btn) btn.textContent = user ? '👤 ' + user.name : '🔑 ចូលគណនី';
    const count = $('#rc-count');
    if (count) {
      count.textContent = cart.reduce((s, i) => s + i.qty, 0);
      count.classList.remove('rc-bump');
      void count.offsetWidth;
      count.classList.add('rc-bump');
    }
  }

  function buildCart() {
    const o = document.createElement('div');
    o.className = 'rc-overlay rc-cart-overlay';
    o.id = 'rc-cart-overlay';
    o.innerHTML =
      '<aside class="rc-cart" id="rc-cart">' +
      '<div class="rc-cart-head"><h3>🛒 កន្ត្រករបស់អ្នក</h3><button class="rc-x" id="rc-cart-close" aria-label="បិទ">✕</button></div>' +
      '<div id="rc-cart-body"></div>' +
      '<div class="rc-cart-foot" id="rc-cart-foot"></div>' +
      '</aside>';
    o.addEventListener('click', (e) => { if (e.target === o) closeCart(); });
    document.body.appendChild(o);
    $('#rc-cart-close').addEventListener('click', closeCart);
    $('#rc-cart-body').addEventListener('click', onCartClick);
    $('#rc-cart-foot').addEventListener('click', (e) => {
      const a = e.target.closest('[data-act]');
      if (!a) return;
      if (a.dataset.act === 'checkout') checkout();
      if (a.dataset.act === 'clear') { cart = []; saveCart(); renderCart(); }
    });
    renderCart();
  }
  function openCart() { renderCart(); $('#rc-cart-overlay').classList.add('rc-open'); }
  function closeCart() { const o = $('#rc-cart-overlay'); if (o) o.classList.remove('rc-open'); }

  function saveCart() { save('rc_cart', cart); updateHeader(); }

  function addToCart(name, price, img) {
    if (Number.isNaN(price) || price <= 0) return;
    const found = cart.find((i) => i.name === name);
    if (found) found.qty += 1; else cart.push({ name, price, img, qty: 1 });
    saveCart();
    renderCart();
    toast('✅ បានបន្ថែម ' + name);
  }

  function cartTotal() { return cart.reduce((s, i) => s + i.price * i.qty, 0); }

  function renderCart() {
    const body = $('#rc-cart-body');
    const foot = $('#rc-cart-foot');
    if (!body) return;
    if (!cart.length) {
        body.innerHTML = '<p class="rc-empty">កន្ត្រកទទេ ☕<br>សូមជ្រើសរើសភេសជ្ជៈពី Menu</p>';
      foot.innerHTML = '';
      return;
    }
    body.innerHTML = cart.map((i, idx) =>
      '<div class="rc-item">' +
      (i.img ? '<img src="' + esc(i.img) + '" alt="">' : '') +
      '<div class="rc-item-info"><strong>' + esc(i.name) + '</strong>' +
      '<small>' + usd(i.price) + ' · ' + riel(i.price) + '</small></div>' +
      '<div class="rc-qty">' +
      '<button data-act="minus" data-i="' + idx + '" aria-label="ដក">−</button>' +
      '<span>' + i.qty + '</span>' +
      '<button data-act="plus" data-i="' + idx + '" aria-label="បន្ថែម">+</button></div>' +
      '<button class="rc-del" data-act="del" data-i="' + idx + '" aria-label="លុប">🗑</button>' +
      '</div>').join('');
    const t = cartTotal();
    foot.innerHTML =
      '<div class="rc-total"><span>សរុប</span><strong>' + usd(t) + ' · ' + riel(t) + '</strong></div>' +
      '<button class="rc-primary" data-act="checkout">បញ្ជាក់ការកម្មង់</button>' +
      '<button class="rc-link" data-act="clear">សម្អាតកន្ត្រក</button>';
  }

  function onCartClick(e) {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const i = Number(b.dataset.i);
    if (b.dataset.act === 'plus') cart[i].qty += 1;
    if (b.dataset.act === 'minus') { cart[i].qty -= 1; if (cart[i].qty <= 0) cart.splice(i, 1); }
    if (b.dataset.act === 'del') cart.splice(i, 1);
    saveCart();
    renderCart();
  }

  function checkout() {
    if (!cart.length) return;
    if (!user) {
      toast('សូមចូលគណនីជាមុនសិន 🔑');
      closeCart();
      openAuth();
      return;
    }
    const order = {
      id: 'RC' + Date.now().toString().slice(-6),
      date: new Date().toLocaleString('km-KH'),
      name: user.name,
      phone: user.phone,
      items: cart.map((i) => ({ name: i.name, qty: i.qty, price: i.price })),
      total: cartTotal(),
      status: 'កំពុងរៀបចំ'
    };
    const orders = load('rc_orders', []);
    orders.unshift(order);
    save('rc_orders', orders);
    notifyShop(order);
    cart = [];
    saveCart();
    renderCart();
    closeCart();
    openModal('🎉 កម្មង់ជោគជ័យ',
      '<p>លេខកម្មង់របស់អ្នក: <strong>' + order.id + '</strong></p>' +
      '<p>សរុប: <strong>' + usd(order.total) + ' (' + riel(order.total) + ')</strong></p>' +
      '<p>អរគុណ ' + esc(user.name) + '! យើងកំពុងរៀបចំកាហ្វេរបស់អ្នក ☕</p>');
  }

  function onUserClick() {
    if (!user) return openAuth();
    const m = openModal('👤 ' + esc(user.name),
      '<p>លេខទូរស័ព្ទ: ' + esc(user.phone) + '</p>' +
      '<button class="rc-primary" id="rc-orders-btn">ប្រវត្តិកម្មង់</button>' +
      '<button class="rc-link" id="rc-logout-btn">ចាកចេញ</button>');
    $('#rc-orders-btn', m).addEventListener('click', showOrders);
    $('#rc-logout-btn', m).addEventListener('click', () => {
      user = null;
      try { localStorage.removeItem('rc_user'); } catch (e) {}
      updateHeader();
      closeModal();
      toast('បានចាកចេញ 👋');
    });
  }

  function showOrders() {
    const orders = load('rc_orders', []).filter((o) => user && o.phone === user.phone);
    const html = orders.length
      ? orders.map((o) =>
        '<div class="rc-order"><strong>' + esc(o.id) + '</strong> · ' + esc(o.date) +
        '<br>' + o.items.map((i) => esc(i.name) + ' ×' + i.qty).join(', ') +
        '<br><b>' + usd(o.total) + '</b> · ' + esc(o.status) + '</div>').join('')
      : '<p class="rc-empty">មិនទាន់មានប្រវត្តិកម្មង់ទេ</p>';
    openModal('ប្រវត្តិកម្មង់', html);
  }

  function openAuth(mode) {
    mode = mode || 'login';
    const isReg = mode === 'register';
    const m = openModal(isReg ? 'បង្កើតគណនី' : 'ចូលគណនី',
      '<form id="rc-auth" class="rc-form" novalidate>' +
      (isReg ? '<label>ឈ្មោះ<input name="name" type="text" autocomplete="name"></label>' : '') +
      '<label>លេខទូរស័ព្ទ<input name="phone" type="tel" placeholder="012345678" autocomplete="tel"></label>' +
      '<label>ពាក្យសម្ងាត់<input name="pass" type="password" autocomplete="' + (isReg ? 'new-password' : 'current-password') + '"></label>' +
      '<p class="rc-error" id="rc-err"></p>' +
      '<button class="rc-primary" type="submit">' + (isReg ? 'បង្កើតគណនី' : 'ចូល') + '</button>' +
      '</form>' +
      '<p class="rc-switch">' + (isReg ? 'មានគណនីហើយ?' : 'មិនទាន់មានគណនី?') +
      ' <a href="#" id="rc-switch">' + (isReg ? 'ចូលគណនី' : 'បង្កើតគណនី') + '</a></p>');
    $('#rc-switch', m).addEventListener('click', (e) => {
      e.preventDefault();
      openAuth(isReg ? 'login' : 'register');
    });
    $('#rc-auth', m).addEventListener('submit', async (e) => {
      e.preventDefault();
      const f = e.target;
      const err = $('#rc-err', m);
      const phone = f.phone.value.trim();
      const pass = f.pass.value;
      if (!/^0\d{7,8}$/.test(phone)) { err.textContent = 'លេខទូរស័ព្ទមិនត្រឹមត្រូវ (ឧ. 012345678)'; return; }
      if (pass.length < 4) { err.textContent = 'ពាក្យសម្ងាត់យ៉ាងតិច ៤ តួអក្សរ'; return; }
      const users = load('rc_users', {});
      const h = await hash(pass);
      if (isReg) {
        const name = f.name.value.trim();
        if (!name) { err.textContent = 'សូមបញ្ចូលឈ្មោះ'; return; }
        if (users[phone]) { err.textContent = 'លេខនេះមានគណនីរួចហើយ'; return; }
        users[phone] = { name, pass: h };
        save('rc_users', users);
        user = { name, phone };
      } else {
        const u = users[phone];
        if (!u || u.pass !== h) { err.textContent = 'លេខទូរស័ព្ទ ឬពាក្យសម្ងាត់ខុស'; return; }
        user = { name: u.name, phone };
      }
      save('rc_user', user);
      updateHeader();
      closeModal();
      fillOrderForm();
      toast('ស្វាគមន៍ ' + user.name + ' 💚');
    });
  }

  function setupMenuButtons() {
    $$('.menu-card').forEach((card) => {
      const nameEl = $('.name', card);
      const priceEl = $('.price', card);
      if (!nameEl || !priceEl || $('.rc-add', card)) return;
      const price = parseFloat(priceEl.textContent.replace(/[^0-9.]/g, ''));
      const img = $('img', card);
      const b = document.createElement('button');
      b.className = 'rc-add';
      b.type = 'button';
      b.textContent = '+ ដាក់ចូលកន្ត្រក';
      b.addEventListener('click', () =>
        addToCart(nameEl.textContent.trim(), price, img ? img.getAttribute('src') : ''));
      card.appendChild(b);
    });
  }

  function fillOrderForm() {
    const form = $('form[action="order.html"]');
    if (!form || !user) return;
    if (form.name && !form.name.value) form.name.value = user.name;
    if (form.phone && !form.phone.value) form.phone.value = user.phone;
  }

  function setupOrderForm() {
    const form = $('form[action="order.html"]');
    if (!form) return;
    fillOrderForm();
    const timeInput = $('#time', form);
    if (timeInput && !timeInput.value) {
      const d = new Date(Date.now() + 30 * 60000);
      timeInput.value = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
    }
    const sum = document.createElement('p');
    sum.className = 'rc-live-total';
    const submitBtn = $('button[type="submit"]', form);
    if (submitBtn) form.insertBefore(sum, submitBtn);

    const calc = () => {
      const drinkEl = $('#drink', form);
      const opt = drinkEl && drinkEl.selectedOptions[0];
      const rawText = opt ? opt.textContent.trim() : '';
      const dataPrice = opt && opt.dataset ? parseFloat(opt.dataset.price) : NaN;
      const matchPrice = rawText.match(/\$([\d.]+)/);
      const p = !Number.isNaN(dataPrice) ? dataPrice : parseFloat((matchPrice || [0, 0])[1]);
      const qtyEl = $('#qty', form);
      const q = Math.max(1, parseInt(qtyEl ? qtyEl.value : '1', 10) || 1);sum.innerHTML = 'សរុប: <strong>' + usd(p * q) + ' · ' + riel(p * q) + '</strong>';
      const label = (rawText.split('—')[0] || rawText.split('-')[0] || rawText).trim();
      return { p, q, label };
    };
    form.addEventListener('input', calc);
    calc();

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const t = timeInput ? timeInput.value : '';
      const sched = getSchedule();
      if (t) {
        const [hh, mm] = t.split(':').map(Number);
        const pickMin = hh * 60 + mm;
        if (pickMin < sched.openMin || pickMin > sched.closeMin) {
          toast('⏰ សូមជ្រើសម៉ោងចន្លោះ ' + sched.openStr + ' – ' + sched.closeStr);
          return;
        }
      }
      const { p, q, label } = calc();
      const sizeVal = form.size ? form.size.value : 'medium';
      const size = sizeVal === 'small' ? 'តូច' : sizeVal === 'big' ? 'ធំ' : 'មធ្យម';
      const sugarVal = form.sugar ? form.sugar.value : '100';
      const iceChecked = !!(form.ice && form.ice.checked);
      const noteVal = form.note ? form.note.value.trim() : '';

      const order = {
        id: 'RC' + Date.now().toString().slice(-6),
        date: new Date().toLocaleString('km-KH'),
        name: (form.name && form.name.value.trim()) || (user ? user.name : 'ភ្ញៀវ'),
        phone: form.phone ? form.phone.value.trim() : '',
        items: [{
          name: label + ' (' + size + ', ស្ករ ' + sugarVal + '%' + (iceChecked ? ', ទឹកកក' : '') + ')',
          qty: q,
          price: p
        }],
        total: p * q,
        status: 'មកយកម៉ោង ' + (t || 'ឆាប់ៗ')
      };
      const orders = load('rc_orders', []);
      orders.unshift(order);
      save('rc_orders', orders);
      notifyShop(order, noteVal);
      openModal('🎉 ទទួលបានការកម្មង់',
        '<p>លេខកម្មង់: <strong>' + order.id + '</strong></p>' +
        '<p>' + esc(order.items[0].name) + ' ×' + q + '</p>' +
        '<p>សរុប: <strong>' + usd(order.total) + ' (' + riel(order.total) + ')</strong></p>' +
        '<p>មកយកម៉ោង: ' + esc(t || 'ឆាប់ៗ') + ' ☕</p>');
      form.reset();
      fillOrderForm();
      calc();
    });
  }

  function setupOpenStatus() {
    const hours = $('.hours');
    if (!hours) return;
    const p = document.createElement('p');
    p.className = 'rc-status';
    hours.appendChild(p);
    const update = () => {
      const sched = getSchedule();
      const isOpen = sched.nowMin >= sched.openMin && sched.nowMin < sched.closeMin;
      p.className = 'rc-status ' + (isOpen ? 'rc-on' : 'rc-off');
      p.textContent = isOpen ? '🟢 ឥឡូវនេះហាងកំពុងបើក' : '🔴 ឥឡូវនេះហាងបិទ';
    };
    update();
    setInterval(update, 60000);
  }

  function setupReveal() {
    const els = $$('.menu-card, .pick-card, .team li, .hours, .story, .contact, .price-table');
    if (!('IntersectionObserver' in window)) return;
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (en.isIntersecting) { en.target.classList.add('rc-show'); io.unobserve(en.target); }
      });
    }, { threshold: 0.1 });
    els.forEach((el) => { el.classList.add('rc-reveal'); io.observe(el); });
  }

  function setupBackToTop() {
    const b = document.createElement('button');
    b.id = 'rc-top';
    b.type = 'button';
    b.setAttribute('aria-label', 'ឡើងលើ');
    b.textContent = '↑';
    b.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
    document.body.appendChild(b);
    window.addEventListener('scroll', () => {
      b.classList.toggle('rc-show', window.scrollY > 400);
    }, { passive: true });
  }

  document.addEventListener('DOMContentLoaded', () => {
    buildHeaderTools();
    buildCart();
    setupMenuButtons();
    setupOrderForm();
    setupOpenStatus();
    setupReveal();
    setupBackToTop();
   });
})();