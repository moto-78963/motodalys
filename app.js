'use strict';

const CFG = window.MOTODALYS_CONFIG || {};
const CONFIGURED = typeof CFG.SUPABASE_URL === 'string' && /^https:\/\/.+\.supabase\.co\/?$/.test(CFG.SUPABASE_URL.trim()) &&
  typeof CFG.SUPABASE_ANON_KEY === 'string' && CFG.SUPABASE_ANON_KEY.length > 20 && !CFG.SUPABASE_ANON_KEY.includes('PASTE');

const TYPES = ['Motociklas', 'Motoroleris', 'Mopedas', 'ATV', 'Vandens motociklas'];
const CONDS = ['Nauja', 'Gera', 'Naudota', 'Dalims'];
const CITIES = ['Vilnius', 'Kaunas', 'Klaipėda', 'Šiauliai', 'Panevėžys', 'Alytus', 'Marijampolė', 'Mažeikiai', 'Jonava', 'Utena', 'Kėdainiai', 'Telšiai', 'Tauragė', 'Ukmergė', 'Plungė', 'Kita'];
const PAGE_SIZE = 24;
const MAX_PHOTOS = 5;
const BUCKET = 'listing-photos';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
const eur = (n) => Number(n).toLocaleString('lt-LT', { minimumFractionDigits: 0, maximumFractionDigits: 2 }) + ' €';

let sb = null;
let user = null;
let cats = [], brands = [], models = [];
let page = 0;
let totalCount = 0;
let condSel = new Set();
let extraFits = [];
let pendingAction = null;
let searchSeq = 0;

// ---------- pagalbinės ----------
function toast(msg) {
  let t = document.querySelector('.toast');
  if (!t) { t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
  t.textContent = msg;
  clearTimeout(toast._t);
  toast._t = setTimeout(() => t.remove(), 3000);
}
function setMsg(id, text, kind) { const el = $(id); el.textContent = text || ''; el.className = 'msg' + (el.classList.contains('full') ? ' full' : '') + (kind ? ' ' + kind : ''); }
function fillSel(sel, items, placeholder) {
  const opts = (placeholder != null ? [{ v: '', t: placeholder }] : []).concat(items);
  sel.innerHTML = opts.map((o) => `<option value="${esc(o.v)}">${esc(o.t)}</option>`).join('');
}
const plain = (arr) => arr.map((x) => ({ v: x, t: x }));
const photoUrl = (path) => sb.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
const sortedPhotos = (l) => (l.listing_photos || []).slice().sort((a, b) => a.sort - b.sort);
const brandOf = (id) => brands.find((b) => b.id === id);
const modelLabel = (m) => { const b = brandOf(m.brand_id); return b ? `${b.name} ${m.name}` : m.name; };

const ICON = '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="24" cy="24" r="8"/><circle cx="24" cy="24" r="3"/><path d="M24 6v6M24 36v6M6 24h6M36 24h6M11 11l4 4M33 33l4 4M37 11l-4 4M15 33l-4 4"/></svg>';

function showSheet(id) { $(id).hidden = false; }
async function openSeller(id) {
  closeAll();
  $('sBody').innerHTML = '<p class="fit">Kraunama…</p>';
  showSheet('seller');
  const [pr, ls] = await Promise.all([
    sb.from('profiles').select('display_name,seller_type,city,created_at').eq('id', id).maybeSingle(),
    sb.from('listings').select('id,title,price,city,condition,listing_photos(path,sort)').eq('seller_id', id).eq('status', 'active').order('created_at', { ascending: false })
  ]);
  const p = pr.data;
  if (!p) { $('sBody').innerHTML = '<p class="fit">Pardavėjas nerastas.</p>'; return; }
  const rows = ls.data || [];
  const type = p.seller_type === 'shop' ? 'Parduotuvė / laužynas' : 'Privatus pardavėjas';
  const since = (p.created_at || '').slice(0, 10);
  $('sBody').innerHTML = `<h3 style="margin:0 0 4px">${esc(p.display_name || 'Pardavėjas')}</h3>
    <div class="fit">${type}${p.city ? ' · ' + esc(p.city) : ''}${since ? ' · Nuo ' + esc(since) : ''}</div>
    <h4 style="margin:16px 0 8px">Aktyvūs skelbimai (${rows.length})</h4>` +
    (rows.length ? rows.map(l => {
      const ph = sortedPhotos(l)[0];
      return `<button type="button" class="srow" data-id="${esc(l.id)}"><div class="ph">${ph ? `<img loading="lazy" alt="" src="${esc(photoUrl(ph.path))}">` : ICON}</div><div><strong>${esc(l.title)}</strong><div class="price">${eur(l.price)}</div><div class="fit">${esc(l.city || '')} · ${esc(l.condition || '')}</div></div></button>`;
    }).join('') : '<p class="fit">Šiuo metu aktyvių skelbimų nėra.</p>');
}
function closeAll() {
  ['detail', 'auth', 'add', 'mine', 'order', 'orders', 'cart', 'offer', 'favs', 'chat', 'admin', 'seller', 'import', 'shipset'].forEach((i) => { $(i).hidden = true; });
  if (location.hash) history.replaceState(null, '', location.pathname + location.search);
}

// ---------- katalogas ----------
async function loadAllModels() {
  const all = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await sb.from('models').select('id,name,brand_id').order('id').range(from, from + 999);
    if (error) return { data: null, error };
    all.push(...data);
    if (data.length < 1000) break;
  }
  all.sort((x, y) => x.name.localeCompare(y.name, 'lt', { numeric: true }));
  return { data: all, error: null };
}
async function loadCatalog() {
  const [c, b, m] = await Promise.all([
    sb.from('categories').select('id,name').order('sort'),
    sb.from('brands').select('id,name,vehicle_type').order('name'),
    loadAllModels()
  ]);
  if (c.error || b.error || m.error) throw (c.error || b.error || m.error);
  cats = c.data; brands = b.data; models = m.data;
}

function brandOptions(type) {
  return brands.filter((b) => !type || b.vehicle_type === type)
    .map((b) => ({ v: String(b.id), t: type ? b.name : `${b.name} (${b.vehicle_type})` }));
}
function modelOptions(brandId) { return models.filter((m) => String(m.brand_id) === String(brandId)).map((m) => ({ v: String(m.id), t: m.name })); }

function initSearchControls() {
  fillSel($('fType'), plain(TYPES), 'Visi tipai');
  fillSel($('fCat'), cats.map((c) => ({ v: String(c.id), t: c.name })), 'Visos kategorijos');
  fillSel($('fCity'), plain(CITIES), 'Visi miestai');
  syncBrand();
  $('conds').innerHTML = CONDS.map((c) => `<button type="button" class="chip" aria-pressed="false" data-c="${c}">${c}</button>`).join('');
  $('conds').onclick = (e) => {
    const b = e.target.closest('.chip'); if (!b) return;
    const c = b.dataset.c; condSel.has(c) ? condSel.delete(c) : condSel.add(c);
    b.setAttribute('aria-pressed', String(condSel.has(c)));
    runSearch(true);
  };
  $('fType').onchange = () => { syncBrand(); runSearch(true); };
  $('fBrand').onchange = () => { syncModel(); runSearch(true); };
  ['fModel', 'fCat', 'fCity', 'fSeller', 'fSort'].forEach((i) => { $(i).onchange = () => runSearch(true); });
  let tm; const debounced = () => { clearTimeout(tm); tm = setTimeout(() => runSearch(true), 350); };
  $('fQ').oninput = debounced; $('fMax').oninput = debounced; $('fYear').oninput = debounced;
  $('btnMore').onclick = () => runSearch(false);
}
function syncBrand() { fillSel($('fBrand'), brandOptions($('fType').value), 'Visos markės'); syncModel(); }
function syncModel() {
  const b = $('fBrand').value;
  fillSel($('fModel'), b ? modelOptions(b) : [], b ? 'Visi modeliai' : 'Pirmiausia pasirinkite markę');
  $('fModel').disabled = !b;
}

// ---------- paieška ----------
const LIST_SELECT = 'id,title,price,condition,city,years,oem_code,created_at,model_id,' +
  'categories(name),models!model_id(name,brands(name,vehicle_type)),profiles!listings_seller_id_fkey!inner(display_name,seller_type),listing_photos(path,sort)';

async function runSearch(reset) {
  const seq = ++searchSeq;
  if (reset) { page = 0; }
  const t = $('fType').value, b = $('fBrand').value, m = $('fModel').value;
  let modelIds = null;
  if (m) modelIds = [Number(m)];
  else if (b) modelIds = models.filter((x) => String(x.brand_id) === b).map((x) => x.id);
  else if (t) {
    const bids = brands.filter((x) => x.vehicle_type === t).map((x) => x.id);
    modelIds = models.filter((x) => bids.includes(x.brand_id)).map((x) => x.id);
  }

  let q = sb.from('listings').select(LIST_SELECT, { count: 'exact' }).eq('status', 'active');
  if (modelIds) {
    let fitIds = [];
    if (modelIds.length) {
      const f = await sb.from('listing_fits').select('listing_id').in('model_id', modelIds).limit(1000);
      fitIds = (f.data || []).map((x) => x.listing_id);
    }
    if (!modelIds.length) { renderGrid([], 0, reset); return; }
    q = q.or(`model_id.in.(${modelIds.join(',')})` + (fitIds.length ? `,id.in.(${fitIds.join(',')})` : ''));
  }
  const cat = $('fCat').value; if (cat) q = q.eq('category_id', Number(cat));
  const city = $('fCity').value; if (city) q = q.eq('city', city);
  const seller = $('fSeller').value; if (seller) q = q.eq('profiles.seller_type', seller);
  const max = parseFloat($('fMax').value); if (!isNaN(max)) q = q.lte('price', max); const yr = parseInt($('fYear').value, 10); if (!isNaN(yr)) q = q.lte('year_from', yr).gte('year_to', yr);
  if (condSel.size) q = q.in('condition', [...condSel]);
  const text = $('fQ').value.replace(/[,()%*\\]/g, ' ').trim();
  if (text) q = q.or(`title.ilike.%${text}%,oem_code.ilike.%${text}%,description.ilike.%${text}%`);

  const s = $('fSort').value;
  if (s === 'pa') q = q.order('price', { ascending: true });
  else if (s === 'pd') q = q.order('price', { ascending: false });
  else q = q.order('created_at', { ascending: false });
  q = q.range(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE - 1);

  const { data, count, error } = await q;
  if (seq !== searchSeq) return; // atėjo naujesnė paieška
  if (error) { console.error(error); $('grid').innerHTML = '<div class="empty">Nepavyko įkelti skelbimų. Bandykite dar kartą.</div>'; return; }
  renderGrid(data || [], count || 0, reset);
  page += 1;
}

function cardHtml(l) {
  const ph = sortedPhotos(l)[0];
  const m = l.models;
  const veh = m ? `${m.brands.name} ${m.name}${l.years ? ' · ' + l.years : ''}` : (l.years || '');
  const who = l.profiles && l.profiles.seller_type === 'shop' ? 'Parduotuvė / laužynas' : 'Privatus pardavėjas';
  return `<div class="cardw"><button type="button" class="card" data-id="${esc(l.id)}"><div class="ph">${ph ? `<img loading="lazy" alt="" src="${esc(photoUrl(ph.path))}">` : ICON}</div>
    <div class="cb"><h3>${esc(l.title)}</h3><div class="fit">${esc(veh)}</div><div class="code">${esc(l.oem_code || 'Be kodo')}</div>
    <div class="row"><span class="price">${eur(l.price)}</span><span class="badge b-${esc(l.condition)}">${esc(l.condition)}</span></div>
    <div class="loc">${esc(l.city)} · ${who}</div></div></button>${heartBtn(l.id)}</div>`;
}
function renderGrid(rows, count, reset) {
  totalCount = count;
  const html = rows.map(cardHtml).join('');
  if (reset) $('grid').innerHTML = html || '<div class="empty">Pagal šiuos kriterijus skelbimų nerasta. Pabandykite pašalinti kurį nors filtrą arba būkite pirmas, kuris įkels skelbimą.</div>';
  else $('grid').insertAdjacentHTML('beforeend', html);
  $('count').textContent = `${count} skelb.`;
  const shown = $('grid').querySelectorAll('.card').length;
  $('btnMore').hidden = shown >= count;
}

// ---------- skelbimo puslapis ----------
async function openListing(id) {
  const { data: l, error } = await sb.from('listings').select(
    'id,title,description,price,ship_price,ship_days,condition,city,years,oem_code,status,seller_id,categories(name),models!model_id(name,brands(name,vehicle_type)),' +
    'profiles!listings_seller_id_fkey(display_name,seller_type),listing_photos(path,sort),listing_fits(years,models(name,brands(name)))').eq('id', id).maybeSingle();
  if (error || !l) { toast('Skelbimas nerastas'); history.replaceState(null, '', location.pathname); return; }
  const photos = sortedPhotos(l);
  const m = l.models;
  const veh = m ? `${m.brands.vehicle_type} · ${m.brands.name} ${m.name}${l.years ? ' · ' + l.years : ''}` : (l.years || 'nenurodyta');
  const fits = (l.listing_fits || []).map((f) => `${f.models.brands.name} ${f.models.name}${f.years ? ' ' + f.years : ''}`);
  if (m) fits.unshift(`${m.brands.name} ${m.name}${l.years ? ' ' + l.years : ''}`);
  const who = l.profiles && l.profiles.seller_type === 'shop' ? 'Parduotuvė / laužynas' : 'Privatus pardavėjas';
  const canBuy = l.status === 'active' && !(user && user.id === l.seller_id);
  $('dBody').innerHTML =
    `<header><div><span class="badge b-${esc(l.condition)}">${esc(l.condition)}</span><h2 style="margin-top:6px">${esc(l.title)}</h2></div><button class="x" type="button" data-close aria-label="Uždaryti">×</button></header>
    <div class="gal"><div class="main" id="gMain">${photos[0] ? `<img alt="" src="${esc(photoUrl(photos[0].path))}">` : ICON}</div>
    ${photos.length > 1 ? `<div class="ths">${photos.map((p, i) => `<button type="button" data-src="${esc(photoUrl(p.path))}" aria-label="Nuotrauka ${i + 1}" ${i === 0 ? 'aria-current="true"' : ''}><img alt="" src="${esc(photoUrl(p.path))}"></button>`).join('')}</div>` : ''}</div>
    <div class="price" style="font-size:1.8rem;margin-top:12px">${eur(l.price)}</div>${shipLine(l.ship_price, l.ship_days)}
    <dl class="dl"><dt>Kategorija</dt><dd>${esc(l.categories ? l.categories.name : '')}</dd><dt>Nuimta nuo</dt><dd>${esc(veh)}</dd>
    <dt>Detalės kodas</dt><dd class="code" style="font-size:.9rem">${esc(l.oem_code || 'nenurodytas')}</dd><dt>Miestas</dt><dd>${esc(l.city)}</dd>
    <dt>Pardavėjas</dt><dd><button type="button" class="linkbtn" id="sellerBtn">${esc(l.profiles ? l.profiles.display_name : '') || 'Pardavėjas'}</button> · ${who}</dd></dl>
    ${l.description ? `<p style="margin:0 0 12px;white-space:pre-wrap">${esc(l.description)}</p>` : ''}
    ${fits.length ? `<h3 style="font-size:1rem">Tinka šiems modeliams</h3><div class="fits">${fits.map((f) => `<span>${esc(f)}</span>`).join('')}</div>` : ''}
    <div class="contact">${canBuy ? '<button class="btn primary" type="button" id="buyBtn">Pirkti</button><button class="btn" type="button" id="cartBtn">Į krepšelį</button><button class="btn" type="button" id="offerBtn">Siūlyti kainą</button><button class="btn" type="button" id="msgBtn">Rašyti pardavėjui</button>' : ''}<button class="btn${canBuy ? '' : ' primary'}" type="button" id="showPhone">Rodyti telefoną</button><button class="btn" type="button" id="favBtn" data-id="${esc(l.id)}">${favs.has(l.id) ? '♥ Mėgstamiausiuose' : '♡ Į mėgstamiausius'}</button><span id="phone" class="code" style="font-size:1rem"></span></div>
    <p class="fit" style="margin:10px 0 0">Prieš pirkdami pasitikslinkite detalės būklę ir suderinamumą su pardavėju.</p>`;
  showSheet('detail');
  $('favBtn').onclick = () => toggleFav(l.id);
  $('sellerBtn').onclick = () => openSeller(l.seller_id);
  if (canBuy) {
    $('buyBtn').onclick = () => startOrder(l);
    $('offerBtn').onclick = () => startOffer(l);
    $('msgBtn').onclick = () => startChat(l);
    $('cartBtn').textContent = inCart(l.id) ? 'Krepšelyje ✓' : 'Į krepšelį';
    $('cartBtn').onclick = () => {
      if (inCart(l.id)) { $('detail').hidden = true; openCart(); return; }
      addToCart(l); $('cartBtn').textContent = 'Krepšelyje ✓';
    };
  }
  $('dBody').querySelectorAll('.ths button').forEach((b) => b.onclick = () => {
    $('gMain').innerHTML = `<img alt="" src="${esc(b.dataset.src)}">`;
    $('dBody').querySelectorAll('.ths button').forEach((x) => x.removeAttribute('aria-current'));
    b.setAttribute('aria-current', 'true');
  });
  $('showPhone').onclick = async () => {
    if (!user) { pendingAction = () => openListing(id); closeAll(); openAuth('login', 'Telefono numeris rodomas tik prisijungusiems.'); return; }
    const { data, error: e } = await sb.rpc('get_seller_phone', { p_listing: id });
    if (e) { toast('Nepavyko gauti telefono'); return; }
    $('phone').textContent = data || 'Pardavėjas telefono nenurodė. Susisiekite kitu būdu.';
    $('showPhone').hidden = true;
  };
}

// ---------- prisijungimas ----------
let authMode = 'login';
function openAuth(mode, note) {
  setAuthMode(mode || 'login');
  setMsg('authMsg', note || '', note ? 'ok' : '');
  showSheet('auth');
  (authMode === 'newpass' ? $('uPass') : $('uEmail')).focus();
}
function setAuthMode(mode) {
  authMode = mode;
  const lg = mode === 'login', su = mode === 'signup', fg = mode === 'forgot', np = mode === 'newpass';
  $('tabLogin').setAttribute('aria-pressed', String(lg || fg));
  $('tabSignup').setAttribute('aria-pressed', String(su));
  $('authTabs').hidden = np;
  $('nameRow').hidden = !su;
  $('consentRow').hidden = !su;
  $('emailRow').hidden = np;
  $('passRow').hidden = fg;
  $('forgotRow').hidden = !lg;
  $('uEmail').required = !np;
  $('uPass').required = !fg;
  $('uPassLbl').textContent = np ? 'Naujas slaptažodis' : 'Slaptažodis';
  $('authTitle').textContent = lg ? 'Prisijungimas' : su ? 'Registracija' : fg ? 'Slaptažodžio atkūrimas' : 'Naujas slaptažodis';
  $('authGo').textContent = lg ? 'Prisijungti' : su ? 'Registruotis' : fg ? 'Siųsti atkūrimo nuorodą' : 'Išsaugoti slaptažodį';
  $('uPass').autocomplete = lg ? 'current-password' : 'new-password'; $('uPass').minLength = lg ? 1 : 10; $('passMeter').hidden = !(su || np); $('uPass').type = 'password'; $('showPass').checked = false; updatePassMeter();
}
function authError(e) {
  const m = (e && e.message) || '';
  if (/only request this after/i.test(m)) return 'Per dažnai. Palaukite minutę ir bandykite dar kartą.';
  if (/different from the old/i.test(m)) return 'Naujas slaptažodis turi skirtis nuo senojo.';
  if (/invalid login/i.test(m)) return 'Neteisingas el. paštas arba slaptažodis.';
  if (/already registered/i.test(m)) return 'Šis el. paštas jau užregistruotas. Pabandykite prisijungti.';
  if (/email not confirmed/i.test(m)) return 'Patvirtinkite el. paštą per laišką, kurį gavote.';
  if (/rate limit/i.test(m)) return 'Per daug bandymų. Palaukite kelias minutes.';
  if (/password/i.test(m)) return 'Slaptažodis turi būti bent 6 simbolių.';
  return 'Nepavyko: ' + m;
}
function passChecks(p) {
  return [
    ['Bent 10 simbolių', p.length >= 10],
    ['Didžioji raidė (A-Z)', /[A-ZĄČĘĖĮŠŲŪŽ]/.test(p)],
    ['Mažoji raidė (a-z)', /[a-ząčęėįšųūž]/.test(p)],
    ['Skaitmuo (0-9)', /[0-9]/.test(p)],
    ['Nėra paprasto žodžio ar sekos', !/(password|slaptazodis|slaptažodis|qwerty|123456|abcdef|motodalys)/i.test(p)]
  ];
}
function passOk(p) { return passChecks(p).every((x) => x[1]); }
function updatePassMeter() {
  const p = $('uPass').value;
  const ch = passChecks(p);
  const strong = passOk(p) && (p.length >= 14 || /[^A-Za-z0-9ĄČĘĖĮŠŲŪŽąčęėįšųūž]/.test(p));
  const label = !p ? '' : (!passOk(p) ? 'Silpnas' : (strong ? 'Stiprus' : 'Tinkamas'));
  $('passMeter').innerHTML = ch.map((x) => `<li class="${x[1] ? 'ok' : 'no'}">${x[1] ? '✓' : '○'} ${x[0]}</li>`).join('') + (label ? `<li class="lvl"><strong>Slaptažodis: ${label}</strong></li>` : '');
}
async function submitAuth(e) {
  e.preventDefault();
  const email = $('uEmail').value.trim(), password = $('uPass').value;
  if ((authMode === 'signup' || authMode === 'newpass') && !passOk(password)) { setMsg('authMsg', 'Slaptažodis per silpnas. Reikia bent 10 simbolių, didžiosios ir mažosios raidės bei skaitmens.', 'err'); return; }
  if (authMode === 'signup' && !$('uAgree').checked) { setMsg('authMsg', 'Pažymėkite, kad sutinkate su taisyklėmis ir privatumo politika.', 'err'); return; }
  $('authGo').disabled = true; setMsg('authMsg', '');
  try {
    if (authMode === 'forgot') {
      const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + '/' });
      if (error) throw error;
      setMsg('authMsg', 'Jei šis el. paštas užregistruotas, išsiuntėme slaptažodžio atkūrimo nuorodą. Patikrinkite pašto dėžutę ir šlamšto aplanką.', 'ok');
      return;
    }
    if (authMode === 'newpass') {
      const { error } = await sb.auth.updateUser({ password });
      if (error) throw error;
      closeAll(); toast('Slaptažodis pakeistas');
      return;
    }
    if (authMode === 'login') {
      const { error } = await sb.auth.signInWithPassword({ email, password });
      if (error) throw error;
      closeAll(); toast('Prisijungta');
    } else {
      const name = $('uName').value.trim();
      const { data, error } = await sb.auth.signUp({ email, password, options: { data: { display_name: name || email.split('@')[0] } } });
      if (error) throw error;
      if (!data.session) { setMsg('authMsg', 'Išsiuntėme patvirtinimo laišką. Paspauskite jame esančią nuorodą, tada prisijunkite.', 'ok'); return; }
      closeAll(); toast('Paskyra sukurta');
    }
    const act = pendingAction; pendingAction = null;
    if (act) setTimeout(act, 300);
  } catch (err) {
    setMsg('authMsg', authError(err), 'err');
  } finally { $('authGo').disabled = false; }
}
let adUsers = [];
async function openAdmin() {
  $('adBody').innerHTML = '<p class="fit">Kraunama...</p>';
  showSheet('admin');
  const { data, error } = await sb.rpc('admin_list_users');
  if (error) { $('adBody').innerHTML = '<p class="fit">Nepavyko įkelti.</p>'; return; }
  adUsers = data;
  renderAdmin();
}
function renderAdmin() {
  const q = $('adQ').value.trim().toLowerCase();
  const rows = adUsers.filter((u) => !q || [u.email, u.display_name, u.phone, u.city].some((v) => (v || '').toLowerCase().includes(q)));
  const head = '<p class="fit">Iš viso klientų: ' + adUsers.length + ' · užblokuota: ' + adUsers.filter((u) => u.blocked).length + '</p>';
  $('adBody').innerHTML = head + (rows.map((u) => `<div class="mine adm"><div><strong>${esc(u.display_name || '(be vardo)')}</strong>${u.blocked ? ' <span class="badge">Užblokuotas</span>' : ''}${u.is_admin ? ' <span class="badge">Administratorius</span>' : ''}<div class="fit">${esc(u.email)}${u.phone ? ' · ' + esc(u.phone) : ''}</div><div class="fit">${esc(u.city || '-')} · ${u.seller_type === 'shop' ? 'Parduotuvė / laužynas' : 'Privatus'} · skelbimų: ${u.listings} · užsakymų: ${u.orders} · nuo ${esc((u.created_at || '').slice(0, 10))}</div></div><div class="acts">${u.is_admin ? '' : `<button class="btn ${u.blocked ? '' : 'danger'}" type="button" data-blk="${u.id}" data-to="${u.blocked ? '0' : '1'}">${u.blocked ? 'Atblokuoti' : 'Blokuoti'}</button>`}</div></div>`).join('') || '<p class="fit">Nieko nerasta.</p>');
}
async function adminClick(e) {
  const b = e.target.closest('button[data-blk]');
  if (!b) return;
  if (b.dataset.to === '1' && b.dataset.armed !== '1') { b.dataset.armed = '1'; b.textContent = 'Spauskite dar kartą, kad užblokuotumėte'; return; }
  b.disabled = true;
  const { error } = await sb.rpc('admin_set_blocked', { p_user: b.dataset.blk, p_blocked: b.dataset.to === '1' });
  if (error) { toast('Nepavyko pakeisti'); b.disabled = false; return; }
  toast(b.dataset.to === '1' ? 'Klientas užblokuotas, jo skelbimai paslėpti' : 'Klientas atblokuotas');
  openAdmin();
  runSearch(true);
}
async function checkRole() {
  if (!user) { $('btnAdmin').hidden = true; return; }
  const r = await sb.rpc('is_admin');
  $('btnAdmin').hidden = !(r.data === true);
  const p = await sb.from('profiles').select('blocked').eq('id', user.id).maybeSingle();
  if (p.data && p.data.blocked) { toast('Jūsų paskyra užblokuota. Susisiekite: info@usedmotoparts.eu'); await sb.auth.signOut(); }
}
function setUser(u) {
  user = u;
  $('btnAuth').hidden = !!u; $('btnOut').hidden = !u; $('btnMine').hidden = !u; $('btnOrders').hidden = !u; $('btnFav').hidden = !u; $('btnChat').hidden = !u;
  setTimeout(() => { loadFavs().then(paintHearts); refreshBadges(); checkRole(); }, 0);
}

// ---------- naujas skelbimas ----------
let photoFiles = [];
function initAddForm() {
  fillSel($('aType'), plain(TYPES));
  fillSel($('aCat'), cats.map((c) => ({ v: String(c.id), t: c.name })));
  fillSel($('aCityIn'), plain(CITIES));
  const byType = TYPES.map((t) => ({ t, bs: brands.filter((b) => b.vehicle_type === t) }));
  $('aXModel').innerHTML = '<option value="">Pasirinkite modelį...</option>' + byType.map(({ t, bs }) =>
    `<optgroup label="${esc(t)}">${bs.flatMap((b) => models.filter((m) => m.brand_id === b.id).map((m) => `<option value="${m.id}">${esc(b.name + ' ' + m.name)}</option>`)).join('')}</optgroup>`).join('');
  const syncB = () => { fillSel($('aBrand'), brandOptions($('aType').value)); syncM(); };
  const syncM = () => fillSel($('aModel'), modelOptions($('aBrand').value));
  $('aType').onchange = syncB; $('aBrand').onchange = syncM; syncB();

  $('aXAdd').onclick = () => {
    const id = Number($('aXModel').value);
    if (id && !extraFits.includes(id)) { extraFits.push(id); renderExtra(); }
  };
  $('aXList').onclick = (e) => {
    const b = e.target.closest('button[data-rm]'); if (!b) return;
    extraFits = extraFits.filter((x) => x !== Number(b.dataset.rm)); renderExtra();
  };
  $('aPhotos').onchange = (e) => {
    const room = Math.max(0, MAX_PHOTOS - (editId ? editPhotos.length : 0));
    photoFiles = [...e.target.files].slice(0, room);
    $('thumbs').innerHTML = '';
    photoFiles.forEach((f) => { const i = document.createElement('img'); i.alt = ''; i.src = URL.createObjectURL(f); $('thumbs').appendChild(i); });
    if (e.target.files.length > room) toast(`Įkelsime tik pirmas ${room} nuotraukas`);
  };
  $('addForm').onsubmit = submitListing;
}
function renderExtra() {
  $('aXList').innerHTML = extraFits.map((id) => {
    const m = models.find((x) => x.id === id);
    return `<span>${esc(m ? modelLabel(m) : id)}<button type="button" data-rm="${id}" aria-label="Pašalinti">×</button></span>`;
  }).join('');
}
async function shrink(file, max = 1600) {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  return await new Promise((res) => c.toBlob(res, 'image/jpeg', 0.82));
}
let editId = null;
let editPhotos = [];
let delPhotos = [];
function renderEditPhotos() {
  let box = $('ePhotos');
  if (!box) {
    box = document.createElement('div'); box.id = 'ePhotos'; box.className = 'ephotos';
    $('thumbs').parentNode.insertBefore(box, $('thumbs'));
    box.onclick = (e) => {
      const b = e.target.closest('button[data-delph]'); if (!b) return;
      const p = editPhotos.find((x) => x.path === b.dataset.delph); if (!p) return;
      editPhotos = editPhotos.filter((x) => x !== p); delPhotos.push(p); renderEditPhotos();
    };
  }
  box.innerHTML = editId ? editPhotos.map((p) => `<span class="eph"><img alt="" src="${esc(photoUrl(p.path))}"><button type="button" data-delph="${esc(p.path)}" aria-label="Pašalinti nuotrauką">×</button></span>`).join('') : '';
}
async function saveEditPhotos(id) {
  let failed = 0;
  if (delPhotos.length) {
    setMsg('addMsg', 'Šalinamos nuotraukos...');
    const paths = delPhotos.map((p) => p.path);
    const r = await sb.from('listing_photos').delete().eq('listing_id', id).in('path', paths);
    if (r.error) { console.error(r.error); failed += paths.length; } else { await sb.storage.from(BUCKET).remove(paths); }
  }
  let sort = editPhotos.reduce((m, p) => Math.max(m, p.sort || 0), -1) + 1;
  for (let i = 0; i < photoFiles.length; i++) {
    setMsg('addMsg', `Keliamos nuotraukos ${i + 1}/${photoFiles.length}...`);
    try {
      const blob = await shrink(photoFiles[i]);
      const path = `${user.id}/${id}/${Date.now().toString(36)}-${i}-${Math.random().toString(36).slice(2, 8)}.jpg`;
      const up = await sb.storage.from(BUCKET).upload(path, blob, { contentType: 'image/jpeg' });
      if (up.error) throw up.error;
      const pr = await sb.from('listing_photos').insert({ listing_id: id, path, sort: sort++ });
      if (pr.error) throw pr.error;
    } catch (err) { console.error(err); failed++; }
  }
  photoFiles = []; $('thumbs').innerHTML = ''; $('aPhotos').value = ''; editPhotos = []; delPhotos = [];
  return failed;
}
async function startEdit(id) {
  const { data: l, error } = await sb.from('listings').select('id,title,description,category_id,model_id,years,oem_code,condition,price,ship_price,ship_days,city,models!model_id(brand_id,brands(vehicle_type))').eq('id', id).eq('seller_id', user.id).maybeSingle();
  if (error || !l) { toast('Nepavyko atidaryti skelbimo'); return; }
  const { data: pf } = await sb.from('profiles').select('seller_type').eq('id', user.id).maybeSingle();
  const { data: sc } = await sb.from('seller_contacts').select('phone').eq('user_id', user.id).maybeSingle();
  editId = id; closeAll(); showSheet('add');
  $('aTitle').textContent = 'Redaguoti skelbimą';
  $('addGo').textContent = 'Išsaugoti';
  $('aPhotos').closest('.field').hidden = false; photoFiles = []; $('thumbs').innerHTML = ''; $('aPhotos').value = '';
  const { data: eph } = await sb.from('listing_photos').select('path,sort').eq('listing_id', id).order('sort');
  editPhotos = eph || []; delPhotos = []; renderEditPhotos();
  const setv = (el, v) => { $(el).value = v; if ($(el).onchange) $(el).onchange(); };
  setv('aType', l.models.brands.vehicle_type);
  setv('aBrand', String(l.models.brand_id));
  $('aModel').value = String(l.model_id);
  $('aCat').value = String(l.category_id);
  $('aTitleIn').value = l.title || '';
  $('aDesc').value = l.description || '';
  $('aYears').value = l.years || '';
  $('aCode').value = l.oem_code || '';
  $('aCond').value = l.condition;
  $('aPrice').value = l.price;
  $('aShip').value = l.ship_price === null ? '' : l.ship_price;
  $('aShipDays').value = l.ship_days === null ? '' : l.ship_days;
  $('aCityIn').value = l.city || '';
  if (pf && pf.seller_type) $('aWho').value = pf.seller_type;
  $('aPhone').value = (sc && sc.phone) || '';
  setMsg('addMsg', '');
}
function resetEdit() {
  editId = null;
  $('aTitle').textContent = 'Naujas skelbimas';
  $('addGo').textContent = 'Paskelbti';
  $('aPhotos').closest('.field').hidden = false;
  editPhotos = []; delPhotos = []; if ($('ePhotos')) $('ePhotos').innerHTML = '';
}
async function submitListing(e) {
  e.preventDefault();
  if (!user) { pendingAction = () => showSheet('add'); closeAll(); openAuth('login', 'Norėdami įkelti skelbimą, prisijunkite arba užsiregistruokite.'); return; }
  $('addGo').disabled = true; setMsg('addMsg', 'Skelbiama...');
  try {
    const who = $('aWho').value, city = $('aCityIn').value, phone = $('aPhone').value.trim();
    let r = await sb.from('profiles').update({ seller_type: who, city }).eq('id', user.id);
    if (r.error) throw r.error;
    if (phone) { r = await sb.from('seller_contacts').upsert({ user_id: user.id, phone }); if (r.error) throw r.error; }

    if (editId) { const up = await sb.from('listings').update({ title: $('aTitleIn').value.trim(), description: $('aDesc').value.trim() || null, category_id: Number($('aCat').value), model_id: Number($('aModel').value), years: $('aYears').value.trim() || null, oem_code: $('aCode').value.trim() || null, condition: $('aCond').value, price: Number($('aPrice').value), ship_price: $('aShip').value === '' ? null : Number($('aShip').value), ship_days: $('aShipDays').value === '' ? null : Number($('aShipDays').value), city }).eq('id', editId).eq('seller_id', user.id); if (up.error) throw up.error; const phFail = await saveEditPhotos(editId); $('addForm').reset(); resetEdit(); closeAll(); toast(phFail ? `Skelbimas atnaujintas, bet ${phFail} nuotraukų pakeisti nepavyko` : 'Skelbimas atnaujintas'); runSearch(true); openMine(); return; }
    const ins = await sb.from('listings').insert({
      seller_id: user.id, title: $('aTitleIn').value.trim(), description: $('aDesc').value.trim() || null,
      category_id: Number($('aCat').value), model_id: Number($('aModel').value), years: $('aYears').value.trim() || null,
      oem_code: $('aCode').value.trim() || null, condition: $('aCond').value, price: Number($('aPrice').value), ship_price: $('aShip').value === '' ? null : Number($('aShip').value), ship_days: $('aShipDays').value === '' ? null : Number($('aShipDays').value), city
    }).select('id').single();
    if (ins.error) throw ins.error;
    const id = ins.data.id;

    const mainModel = Number($('aModel').value);
    const fits = extraFits.filter((x) => x !== mainModel).map((model_id) => ({ listing_id: id, model_id }));
    if (fits.length) { r = await sb.from('listing_fits').insert(fits); if (r.error) throw r.error; }

    let failed = 0;
    for (let i = 0; i < photoFiles.length; i++) {
      setMsg('addMsg', `Keliamos nuotraukos ${i + 1}/${photoFiles.length}...`);
      try {
        const blob = await shrink(photoFiles[i]);
        const path = `${user.id}/${id}/${i}-${Math.random().toString(36).slice(2, 8)}.jpg`;
        const up = await sb.storage.from(BUCKET).upload(path, blob, { contentType: 'image/jpeg' });
        if (up.error) throw up.error;
        const pr = await sb.from('listing_photos').insert({ listing_id: id, path, sort: i });
        if (pr.error) throw pr.error;
      } catch (err) { console.error(err); failed++; }
    }
    $('addForm').reset(); photoFiles = []; extraFits = []; $('thumbs').innerHTML = ''; renderExtra();
    $('aType').dispatchEvent(new Event('change'));
    setMsg('addMsg', '');
    closeAll();
    toast(failed ? `Skelbimas paskelbtas, bet ${failed} nuotraukų įkelti nepavyko` : 'Skelbimas paskelbtas');
    runSearch(true);
  } catch (err) {
    console.error(err);
    setMsg('addMsg', 'Nepavyko paskelbti: ' + (err.message || 'nežinoma klaida'), 'err');
  } finally { $('addGo').disabled = false; }
}

// ---------- mano skelbimai ----------
let impRows = [];
let impRaw = [];
let impFiles = new Map();
const IMP_COLS = ['Pavadinimas', 'Tipas', 'Markė', 'Modelis', 'Kategorija', 'Metai', 'Kodas', 'Būklė', 'Kaina', 'Miestas', 'Aprašymas', 'Siuntimo kaina', 'Siuntimo dienos', 'Nuotraukos'];
function impNorm(s) { return String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/gi, '').toLowerCase(); }
function impNum(s) { const t = String(s == null ? '' : s).replace(/[€\s]/g, '').replace(',', '.'); if (t === '') return null; const n = Number(t); return isNaN(n) ? null : n; }
function impParseCsv(text) {
  text = text.replace(/^\uFEFF/, '');
  const first = text.split(/\r?\n/)[0] || '';
  const cnt = (c) => first.split(c).length - 1;
  const d = cnt(';') >= cnt(',') && cnt(';') >= cnt('\t') ? ';' : (cnt('\t') > cnt(',') ? '\t' : ',');
  const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) { if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += ch; }
    else if (ch === '"') q = true;
    else if (ch === d) { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += ch;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows;
}
async function impReadFile(file) {
  const buf = await file.arrayBuffer();
  if (/\.xlsx?$/i.test(file.name)) {
    if (!window.XLSX) await new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js'; s.onload = res; s.onerror = () => rej(new Error('Nepavyko įkelti Excel skaitytuvo')); document.head.appendChild(s); });
    const wb = XLSX.read(buf, { type: 'array' });
    return XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: false, defval: '' });
  }
  let text;
  try { text = new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch (e) { text = new TextDecoder('windows-1257').decode(buf); }
  return impParseCsv(text);
}
function impValidate(rows) {
  const head = (rows[0] || []).map(impNorm);
  const col = (n) => head.indexOf(impNorm(n));
  const miss = ['Pavadinimas', 'Tipas', 'Markė', 'Kategorija', 'Kaina', 'Miestas'].filter((n) => col(n) < 0);
  if (miss.length) throw new Error('faile trūksta stulpelių: ' + miss.join(', '));
  const cities = [...$('aCityIn').options].map((o) => o.text);
  const conds = ['Nauja', 'Gera', 'Naudota', 'Dalims'];
  const out = [];
  rows.slice(1).forEach((r, idx) => {
    if (!r.some((v) => String(v).trim())) return;
    const g = (n) => { const c = col(n); return c < 0 ? '' : String(r[c] == null ? '' : r[c]).trim(); };
    const o = { line: idx + 2, errs: [], warns: [] };
    o.title = g('Pavadinimas').slice(0, 120);
    if (!o.title) o.errs.push('nėra pavadinimo');
    const t = TYPES.find((x) => impNorm(x) === impNorm(g('Tipas')));
    if (!t) o.errs.push('neteisingas tipas (Motociklas, Motoroleris, Mopedas, ATV, Vandens motociklas)');
    const b = t && brands.find((x) => x.vehicle_type === t && impNorm(x.name) === impNorm(g('Markė')));
    if (t && !b) o.errs.push('nerasta markė „' + g('Markė') + '“ tipui ' + t);
    if (b) {
      const mm = models.filter((m) => String(m.brand_id) === String(b.id));
      let m = g('Modelis') ? mm.find((x) => impNorm(x.name) === impNorm(g('Modelis'))) : null;
      if (!m) {
        m = mm.find((x) => impNorm(x.name) === impNorm('Kitas modelis'));
        if (g('Modelis')) o.warns.push('modelis „' + g('Modelis') + '“ nerastas, naudotas „Kitas modelis“');
      }
      if (m) o.model_id = m.id; else o.errs.push('markei nėra modelių');
    }
    const c = cats.find((x) => impNorm(x.name) === impNorm(g('Kategorija')));
    if (c) o.category_id = c.id; else o.errs.push('nerasta kategorija „' + g('Kategorija') + '“');
    o.years = g('Metai') || null;
    o.oem_code = g('Kodas') || null;
    const cond = g('Būklė') ? conds.find((x) => impNorm(x) === impNorm(g('Būklė'))) : 'Naudota';
    if (cond) o.condition = cond; else o.errs.push('neteisinga būklė (Nauja, Gera, Naudota, Dalims)');
    const price = impNum(g('Kaina'));
    if (price == null || price < 0 || price > 1000000) o.errs.push('neteisinga kaina'); else o.price = price;
    const city = cities.find((x) => impNorm(x) === impNorm(g('Miestas')));
    if (city) o.city = city;
    else if (g('Miestas')) { o.city = 'Kita'; o.warns.push('miestas „' + g('Miestas') + '“ sąraše nerastas, nustatyta „Kita“'); }
    else o.errs.push('nėra miesto');
    o.description = g('Aprašymas') || null;
    const sp = impNum(g('Siuntimo kaina'));
    if (g('Siuntimo kaina') !== '' && (sp == null || sp < 0 || sp > 500)) o.errs.push('siuntimo kaina turi būti 0–500'); else o.ship_price = sp;
    const sd = impNum(g('Siuntimo dienos'));
    if (g('Siuntimo dienos') !== '' && (sd == null || sd < 1 || sd > 30 || !Number.isInteger(sd))) o.errs.push('siuntimo dienos turi būti sveikas skaičius 1–30'); else o.ship_days = sd;
    o.photos = g('Nuotraukos').split(/[|,;]/).map((s) => s.trim()).filter(Boolean).slice(0, 10);
    o.photos.forEach((n) => { if (!impFiles.has(n.toLowerCase())) o.warns.push('nuotrauka „' + n + '“ nepasirinkta'); });
    out.push(o);
  });
  return out;
}
function impRender() {
  const ok = impRows.filter((r) => !r.errs.length);
  $('impBody').innerHTML = impRows.length ? `<p class="fit">Eilučių: ${impRows.length} · tinkamų: ${ok.length} · su klaidomis: ${impRows.length - ok.length}</p>` + impRows.map((r) => `<div class="irow${r.errs.length ? ' bad' : ''}"><strong>${esc(r.title || '(be pavadinimo)')}</strong> <span class="fit">eilutė ${r.line}${r.price != null ? ' · ' + eur(r.price) : ''}</span>${r.errs.map((e) => `<div class="ierr">✗ ${esc(e)}</div>`).join('')}${r.warns.map((w) => `<div class="fit">⚠ ${esc(w)}</div>`).join('')}</div>`).join('') : '';
  $('impGo').disabled = !ok.length;
  $('impGo').textContent = ok.length ? `Importuoti ${ok.length} skelbimų` : 'Importuoti';
}
async function impOnFile() {
  const f = $('impFile').files[0];
  if (!f) return;
  setMsg('impMsg', 'Skaitoma...');
  try {
    impRaw = await impReadFile(f);
    if (impRaw.length - 1 > 200) throw new Error('per daug eilučių (daugiausia 200 vienu kartu)');
    impRows = impValidate(impRaw);
    setMsg('impMsg', '');
  } catch (e) {
    impRaw = []; impRows = [];
    setMsg('impMsg', 'Klaida: ' + e.message, 'err');
  }
  impRender();
}
function impOnPhotos() {
  impFiles = new Map();
  [...$('impPhotos').files].forEach((f) => impFiles.set(f.name.toLowerCase(), f));
  $('impPhotoInfo').textContent = impFiles.size ? 'Pasirinkta nuotraukų: ' + impFiles.size : '';
  if (impRaw.length) { try { impRows = impValidate(impRaw); impRender(); } catch (e) { /* klaida jau parodyta */ } }
}
function impTemplate() {
  const rows = [IMP_COLS, ['(pavyzdys) Variklis CBR600RR', 'Motociklas', 'Honda', 'CBR600RR', 'Variklis', '2003-2006', 'PC37E', 'Naudota', '450', 'Vilnius', 'Veikiantis variklis, nuvažiuota 32000 km', '15', '3', 'variklis1.jpg, variklis2.jpg']];
  const csv = '\uFEFF' + rows.map((r) => r.map((v) => '"' + String(v).replace(/"/g, '""') + '"').join(';')).join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  a.download = 'skelbimu-sablonas.csv';
  document.body.appendChild(a); a.click(); a.remove();
}
function impOpen() {
  if (!user) { openAuth('login'); return; }
  closeAll();
  impRows = []; impRaw = []; impFiles = new Map();
  $('impFile').value = ''; $('impPhotos').value = ''; $('impBody').innerHTML = ''; $('impPhotoInfo').textContent = '';
  setMsg('impMsg', ''); $('impGo').disabled = true; $('impGo').textContent = 'Importuoti';
  showSheet('import');
}
async function impRun() {
  if (!user) { openAuth('login'); return; }
  const ok = impRows.filter((r) => !r.errs.length);
  if (!ok.length) return;
  $('impGo').disabled = true;
  let done = 0, photoFail = 0;
  try {
    for (let i = 0; i < ok.length; i += 25) {
      const chunk = ok.slice(i, i + 25);
      setMsg('impMsg', `Kuriami skelbimai ${Math.min(i + 25, ok.length)}/${ok.length}...`);
      const ins = await sb.from('listings').insert(chunk.map((r) => ({ seller_id: user.id, title: r.title, description: r.description, category_id: r.category_id, model_id: r.model_id, years: r.years, oem_code: r.oem_code, condition: r.condition, price: r.price, ship_price: r.ship_price, ship_days: r.ship_days, city: r.city }))).select('id');
      if (ins.error) throw ins.error;
      chunk.forEach((r, k) => { r.id = ins.data[k].id; });
      done += chunk.length;
    }
    const jobs = [];
    ok.forEach((r) => r.photos.forEach((n, si) => { const f = impFiles.get(n.toLowerCase()); if (f && r.id) jobs.push({ r, f, si }); }));
    let k = 0;
    const worker = async () => {
      while (k < jobs.length) {
        const j = jobs[k++];
        setMsg('impMsg', `Keliamos nuotraukos ${Math.min(k, jobs.length)}/${jobs.length}...`);
        try {
          const blob = await shrink(j.f);
          const path = `${user.id}/${j.r.id}/${j.si}-${Math.random().toString(36).slice(2, 8)}.jpg`;
          const up = await sb.storage.from(BUCKET).upload(path, blob, { contentType: 'image/jpeg' });
          if (up.error) throw up.error;
          const pr = await sb.from('listing_photos').insert({ listing_id: j.r.id, path, sort: j.si });
          if (pr.error) throw pr.error;
        } catch (e) { console.error(e); photoFail++; }
      }
    };
    await Promise.all([worker(), worker(), worker()]);
    impRows = []; impRaw = []; impFiles = new Map();
    closeAll();
    toast(`Importuota skelbimų: ${done}` + (photoFail ? `, nepavyko įkelti nuotraukų: ${photoFail}` : ''));
    runSearch(true);
    openMine();
  } catch (e) {
    console.error(e);
    setMsg('impMsg', `Importas sustojo po ${done} skelbimų: ` + (e.message || 'nežinoma klaida'), 'err');
    if (done) runSearch(true);
  } finally { $('impGo').disabled = false; }
}
async function openMine() {
  if (!user) { openAuth('login'); return; }
  $('mBody').innerHTML = '<p class="fit">Kraunama...</p>'; showSheet('mine');
  const { data, error } = await sb.from('listings').select('id,title,price,status,created_at,listing_photos(path,sort)')
    .eq('seller_id', user.id).order('created_at', { ascending: false });
  if (error) { $('mBody').innerHTML = '<p class="fit">Nepavyko įkelti.</p>'; return; }
  if (!data.length) { $('mBody').innerHTML = '<p class="fit">Skelbimų dar neturite. Spauskite „+ Įkelti skelbimą“.</p>'; return; }
  const label = { active: 'Aktyvus', sold: 'Parduota', hidden: 'Paslėpta' };
  $('mBody').innerHTML = data.map((l) => {
    const ph = sortedPhotos(l)[0];
    return `<div class="mine"><div class="ph">${ph ? `<img alt="" src="${esc(photoUrl(ph.path))}">` : ICON}</div>
      <div><strong>${esc(l.title)}</strong><div class="fit">${eur(l.price)} · ${label[l.status] || l.status}</div></div>
      <div class="acts"> <button class="btn" type="button" data-open="${l.id}">Atidaryti</button> <button class="btn" type="button" data-edit="${l.id}">Redaguoti</button>
        ${l.status === 'active' ? `<button class="btn" type="button" data-st="sold" data-id="${l.id}">Pažymėti parduota</button><button class="btn" type="button" data-st="hidden" data-id="${l.id}">Paslėpti</button>` : `<button class="btn" type="button" data-st="active" data-id="${l.id}">Vėl rodyti</button>`}
        <button class="btn danger" type="button" data-del="${l.id}">Ištrinti</button></div></div>`;
  }).join('');
}
async function mineClick(e) { const b = e.target.closest('button'); if (!b) return; if (b.dataset.edit) { startEdit(b.dataset.edit); return; }
  if (b.dataset.open) { closeAll(); location.hash = '#listing/' + b.dataset.open; return; }
  if (b.dataset.st) {
    const { error } = await sb.from('listings').update({ status: b.dataset.st }).eq('id', b.dataset.id);
    if (error) toast('Nepavyko pakeisti'); else { openMine(); runSearch(true); }
  } else if (b.dataset.del) {
    if (b.dataset.armed !== '1') { b.dataset.armed = '1'; b.textContent = 'Spauskite dar kartą, kad ištrintumėte'; return; }
    const { data: ph } = await sb.from('listing_photos').select('path').eq('listing_id', b.dataset.del);
    const { error } = await sb.from('listings').delete().eq('id', b.dataset.del);
    if (error) { toast('Nepavyko ištrinti'); return; }
    if (ph && ph.length) await sb.storage.from(BUCKET).remove(ph.map((p) => p.path));
    toast('Skelbimas ištrintas'); openMine(); runSearch(true);
  }
}

// ---------- pradžios plytelės ----------
function monoBadge(name) { let h = 0; for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) % 360; const t = name.replace(/[^A-Za-z0-9]/g, '').slice(0, 2); return `<span class="mono" style="background:hsl(${h} 38% 34%)" aria-hidden="true">${esc(t)}</span>`; }
function letterHead(list, i, all) { const L = list[i].name[0].toUpperCase(); return all && (i === 0 || list[i - 1].name[0].toUpperCase() !== L) ? `<div class="letter">${esc(L)}</div>` : ''; }
function renderTiles(all) {
  const PREF = { Motociklas: 0, Motoroleris: 1 }; const bs = brands.slice().sort((a, b) => a.name.localeCompare(b.name, 'lt') || (PREF[a.vehicle_type] ?? 9) - (PREF[b.vehicle_type] ?? 9)).filter((b, i, arr) => i === 0 || arr[i - 1].name !== b.name);
  const dup = new Set(bs.filter((b, i) => bs.some((o, k) => k !== i && o.name === b.name)).map((b) => b.name));
  const MAIN = ['Honda', 'BMW', 'Yamaha', 'Suzuki', 'Kawasaki', 'Harley-Davidson']; const shown = all ? bs : bs.filter((b) => MAIN.includes(b.name) && (b.vehicle_type === 'Motociklas' || b.vehicle_type === 'Motoroleris'));
  $('brandTiles').innerHTML = shown.map((b, i) => letterHead(shown, i, all) + `<button type="button" class="tile" data-brand="${b.id}" data-type="${esc(b.vehicle_type)}">${esc(b.name)}</button>`).join('')
    + (!all ? '<button type="button" class="tile more" data-allbrands>Visos markės</button>' : '');
  $('catTiles').innerHTML = cats.map((c) => `<button type="button" class="tile" data-cat="${c.id}">${esc(c.name)}</button>`).join('');
}
function tilesClick(e) {
  const b = e.target.closest('.tile'); if (!b) return;
  if (b.dataset.allbrands !== undefined) { renderTiles(true); return; }
  if (b.dataset.brand) { $('fType').value = b.dataset.type; syncBrand(); $('fBrand').value = b.dataset.brand; syncModel(); }
  if (b.dataset.cat) $('fCat').value = b.dataset.cat;
  runSearch(true);
  $('listHead').scrollIntoView({ behavior: 'smooth' });
}

// ---------- mėgstamiausi ----------
let favs = new Set();
const heartBtn = (id) => `<button type="button" class="heart" data-fav="${esc(id)}" aria-pressed="${favs.has(id)}" aria-label="Mėgstamiausi">${favs.has(id) ? '♥' : '♡'}</button>`;
async function loadFavs() {
  favs = new Set();
  if (user) { const { data } = await sb.from('favorites').select('listing_id'); (data || []).forEach((r) => favs.add(r.listing_id)); }
}
function paintHearts() {
  document.querySelectorAll('.heart').forEach((h) => { const on = favs.has(h.dataset.fav); h.setAttribute('aria-pressed', String(on)); h.textContent = on ? '♥' : '♡'; });
  const fb = document.getElementById('favBtn');
  if (fb && fb.dataset.id) fb.textContent = favs.has(fb.dataset.id) ? '♥ Mėgstamiausiuose' : '♡ Į mėgstamiausius';
}
async function toggleFav(id) {
  if (!user) { pendingAction = () => toggleFav(id); closeAll(); openAuth('login', 'Norėdami išsaugoti skelbimą, prisijunkite arba užsiregistruokite.'); return; }
  const on = favs.has(id);
  const r = on ? await sb.from('favorites').delete().eq('listing_id', id).eq('user_id', user.id) : await sb.from('favorites').insert({ listing_id: id, user_id: user.id });
  if (r.error) { toast('Nepavyko išsaugoti'); return; }
  if (on) favs.delete(id); else favs.add(id);
  paintHearts();
  if (!$('favs').hidden) openFavs();
}
async function openFavs() {
  if (!user) { openAuth('login'); return; }
  $('favBody').innerHTML = '<p class="fit" style="grid-column:1/-1">Kraunama...</p>'; showSheet('favs');
  const f = await sb.from('favorites').select('listing_id').order('created_at', { ascending: false });
  if (f.error) { $('favBody').innerHTML = '<p class="fit" style="grid-column:1/-1">Nepavyko įkelti.</p>'; return; }
  const ids = f.data.map((r) => r.listing_id);
  if (!ids.length) { $('favBody').innerHTML = '<p class="fit" style="grid-column:1/-1">Mėgstamiausių dar nėra. Skelbime spauskite širdelę.</p>'; return; }
  const { data, error } = await sb.from('listings').select(LIST_SELECT).in('id', ids).eq('status', 'active');
  if (error) { $('favBody').innerHTML = '<p class="fit" style="grid-column:1/-1">Nepavyko įkelti.</p>'; return; }
  const order = new Map(ids.map((id, i) => [id, i]));
  data.sort((a, b) => order.get(a.id) - order.get(b.id));
  $('favBody').innerHTML = data.length ? data.map(cardHtml).join('') : '<p class="fit" style="grid-column:1/-1">Šiuo metu aktyvių mėgstamiausių skelbimų nėra.</p>';
}

// ---------- ženkliukai ----------
function setDot(id, n) { const d = $(id); if (!d) return; d.textContent = String(n); d.hidden = !n; }
async function refreshBadges() {
  if (!user) { setDot('chatN', 0); setDot('ordN', 0); return; }
  try {
    const [c, o, f] = await Promise.all([
      sb.from('conversations').select('id,buyer_id,last_at,last_sender,buyer_read,seller_read'),
      sb.from('orders').select('id', { count: 'exact', head: true }).eq('seller_id', user.id).eq('status', 'new'),
      sb.from('offers').select('id', { count: 'exact', head: true }).eq('seller_id', user.id).eq('status', 'new')
    ]);
    const unread = (c.data || []).filter((x) => x.last_sender && x.last_sender !== user.id && new Date(x.last_at) > new Date(x.buyer_id === user.id ? x.buyer_read : x.seller_read)).length;
    setDot('chatN', unread); setDot('ordN', (o.count || 0) + (f.count || 0));
  } catch (e) { /* neprivaloma */ }
}

// ---------- pasiūlymai ----------
let offerListing = null;
const OF_LBL = { new: 'Laukia atsakymo', accepted: 'Priimtas', declined: 'Atmestas', withdrawn: 'Atšauktas' };
function offerError(e) {
  const m = (e && e.message) || '';
  if (/listing_unavailable/.test(m)) return 'Šis skelbimas nebeaktyvus.';
  if (/own_listing/.test(m)) return 'Savo skelbimui siūlyti kainos negalima.';
  if (/duplicate_offer/.test(m)) return 'Jau turite aktyvų pasiūlymą šiam skelbimui.';
  if (/bad_amount/.test(m)) return 'Siūloma kaina turi būti mažesnė už skelbimo kainą.';
  if (/not_authenticated/.test(m)) return 'Prisijunkite iš naujo.';
  return 'Nepavyko išsiųsti pasiūlymo.';
}
function startOffer(l) {
  if (!user) { pendingAction = () => openListing(l.id); closeAll(); openAuth('login', 'Norėdami siūlyti kainą, prisijunkite arba užsiregistruokite.'); return; }
  offerListing = l;
  $('ofSum').innerHTML = `<strong>${esc(l.title)}</strong><span class="price">${eur(l.price)}</span>`;
  $('ofAmount').value = ''; $('ofAmount').max = String(Math.max(1, Number(l.price) - 0.01)); setMsg('ofMsg', '');
  $('detail').hidden = true; showSheet('offer'); $('ofAmount').focus();
}
async function submitOffer(e) {
  e.preventDefault();
  $('ofGo').disabled = true; setMsg('ofMsg', '');
  try {
    const { error } = await sb.rpc('make_offer', { p_listing: offerListing.id, p_amount: Number($('ofAmount').value) });
    if (error) throw error;
    closeAll(); toast('Pasiūlymas išsiųstas pardavėjui'); openOrders('offers');
  } catch (err) { setMsg('ofMsg', offerError(err), 'err'); }
  finally { $('ofGo').disabled = false; }
}
function offerCard(x) {
  const mine = x.seller_id === user.id;
  const btn = (st, txt, cls) => `<button class="btn ${cls || ''}" type="button" data-of="${x.id}" data-to="${st}">${txt}</button>`;
  let acts = '';
  if (mine && x.status === 'new') acts = btn('accepted', 'Priimti', 'primary') + btn('declined', 'Atmesti', 'danger');
  else if (!mine && x.status === 'new') acts = btn('withdrawn', 'Atšaukti pasiūlymą', 'danger');
  else if (!mine && x.status === 'accepted') acts = (x.listing_id ? `<button class="btn primary" type="button" data-buy="${x.listing_id}">Pirkti už ${eur(x.amount)}</button>` : '') + btn('withdrawn', 'Atsisakyti', 'danger');
  const cls = x.status === 'new' ? 'new' : x.status === 'accepted' ? 'completed' : 'cancelled';
  return `<div class="ord"><div class="top2"><strong>${esc(x.title)}</strong><span class="st st-${cls}">${esc(OF_LBL[x.status] || x.status)}</span></div>
    <div class="price">${eur(x.amount)} <span class="fit">· skelbimo kaina ${eur(x.list_price)} · ${mine ? 'gautas pasiūlymas' : 'jūsų pasiūlymas'} · ${new Date(x.created_at).toLocaleDateString('lt-LT')}</span></div>
    ${acts ? `<div class="acts">${acts}</div>` : ''}</div>`;
}

// ---------- žinutės ----------
let chatConv = null, chatTimer = null, chatListing = null;
function chatError(e) {
  const m = (e && e.message) || '';
  if (/too_many/.test(m)) return 'Per daug žinučių. Palaukite minutę.';
  if (/bad_message/.test(m)) return 'Žinutė turi būti 1–1000 simbolių.';
  if (/listing_unavailable/.test(m)) return 'Šis skelbimas nebeaktyvus.';
  if (/own_listing/.test(m)) return 'Savo skelbimui rašyti negalima.';
  return 'Nepavyko išsiųsti žinutės.';
}
function stopChatTimer() { clearInterval(chatTimer); chatTimer = null; }
const fmtT = (t) => new Date(t).toLocaleString('lt-LT', { dateStyle: 'short', timeStyle: 'short' });
async function openChats() {
  if (!user) { openAuth('login'); return; }
  stopChatTimer(); chatConv = null; chatListing = null;
  $('chTitle').textContent = 'Žinutės';
  $('chBody').innerHTML = '<p class="fit">Kraunama...</p>'; showSheet('chat');
  const { data, error } = await sb.from('conversations').select('id,listing_id,title,seller_id,buyer_id,last_at,last_sender,buyer_read,seller_read').order('last_at', { ascending: false });
  if (error) { $('chBody').innerHTML = '<p class="fit">Nepavyko įkelti žinučių.</p>'; return; }
  if (!data.length) { $('chBody').innerHTML = '<p class="fit">Pokalbių dar nėra. Skelbime spauskite „Rašyti pardavėjui“.</p>'; refreshBadges(); return; }
  $('chBody').innerHTML = data.map((c) => {
    const unread = c.last_sender && c.last_sender !== user.id && new Date(c.last_at) > new Date(c.buyer_id === user.id ? c.buyer_read : c.seller_read);
    return `<button type="button" class="conv${unread ? ' unread' : ''}" data-conv="${c.id}"><strong>${esc(c.title)}</strong><span class="fit">${c.seller_id === user.id ? 'Pirkėjas rašo jums' : 'Jūsų žinutės pardavėjui'} · ${fmtT(c.last_at)}</span>${unread ? '<span class="dot">naujas</span>' : ''}</button>`;
  }).join('');
  refreshBadges();
}
async function openThread(id, title) {
  chatConv = id; chatListing = null;
  $('chTitle').textContent = title || 'Pokalbis';
  $('chBody').innerHTML = `<button type="button" class="btn" data-back>← Visi pokalbiai</button><div class="thread" id="thread"><p class="fit">Kraunama...</p></div>
    <form class="chatform" id="chatForm"><textarea id="chText" rows="2" maxlength="1000" placeholder="Rašykite žinutę..." required></textarea><button class="btn primary" type="submit" id="chGo">Siųsti</button></form><div class="msg" id="chMsg" role="status"></div>`;
  $('chatForm').onsubmit = sendChat;
  await loadThread(true);
  stopChatTimer();
  chatTimer = setInterval(() => { if ($('chat').hidden) stopChatTimer(); else loadThread(false); }, 10000);
}
async function loadThread(scroll) {
  if (!chatConv) return;
  const { data, error } = await sb.from('messages').select('id,sender_id,body,created_at').eq('conversation_id', chatConv).order('created_at', { ascending: true });
  const t = $('thread'); if (!t || error) return;
  const atBottom = scroll || t.scrollTop + t.clientHeight >= t.scrollHeight - 40;
  t.innerHTML = data.map((m) => `<div class="bub ${m.sender_id === user.id ? 'me' : 'them'}"><div>${esc(m.body)}</div><span>${fmtT(m.created_at)}</span></div>`).join('') || '<p class="fit">Žinučių dar nėra.</p>';
  if (atBottom) t.scrollTop = t.scrollHeight;
  sb.rpc('mark_read', { p_conv: chatConv }).then(refreshBadges);
}
async function sendChat(e) {
  e.preventDefault();
  const text = $('chText').value.trim(); if (!text) return;
  $('chGo').disabled = true; setMsg('chMsg', '');
  try {
    if (chatListing) {
      const { data, error } = await sb.rpc('start_conversation', { p_listing: chatListing.id, p_body: text });
      if (error) throw error;
      const title = chatListing.title; chatListing = null;
      await openThread(data, title);
      return;
    }
    const { error } = await sb.rpc('send_message', { p_conv: chatConv, p_body: text });
    if (error) throw error;
    $('chText').value = ''; await loadThread(true);
  } catch (err) { setMsg('chMsg', chatError(err), 'err'); }
  finally { const g = $('chGo'); if (g) g.disabled = false; }
}
async function startChat(l) {
  if (!user) { pendingAction = () => openListing(l.id); closeAll(); openAuth('login', 'Norėdami rašyti pardavėjui, prisijunkite arba užsiregistruokite.'); return; }
  $('detail').hidden = true; showSheet('chat'); stopChatTimer();
  const ex = await sb.from('conversations').select('id').eq('listing_id', l.id).eq('buyer_id', user.id).maybeSingle();
  if (ex.data) { openThread(ex.data.id, l.title); return; }
  chatConv = null; chatListing = l;
  $('chTitle').textContent = 'Rašyti pardavėjui';
  $('chBody').innerHTML = `<div class="osum"><strong>${esc(l.title)}</strong><span class="price">${eur(l.price)}</span></div>
    <form class="chatform" id="chatForm"><textarea id="chText" rows="3" maxlength="1000" placeholder="Pvz.: Ar detalė dar parduodama? Ar tinka mano modeliui?" required></textarea><button class="btn primary" type="submit" id="chGo">Siųsti</button></form>
    <div class="msg" id="chMsg" role="status"></div><p class="fit">Nesiųskite slaptažodžių ar banko duomenų. Atsiskaitydami būkite atsargūs.</p>`;
  $('chatForm').onsubmit = sendChat;
}
function chatClick(e) {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.conv) openThread(b.dataset.conv, b.querySelector('strong').textContent);
  else if (b.dataset.back !== undefined) openChats();
}

// ---------- krepšelis ----------
const CART_KEY = 'motodalys_cart';
let cart = [];
let orderItems = null;
function loadCart() {
  try { cart = JSON.parse(localStorage.getItem(CART_KEY) || '[]').filter((x) => x && x.id); } catch (e) { cart = []; }
}
function saveCart() {
  try { localStorage.setItem(CART_KEY, JSON.stringify(cart)); } catch (e) { /* neprivaloma */ }
  $('cartN').textContent = String(cart.length);
}
const inCart = (id) => cart.some((x) => x.id === id);
function shipLine(p, d) { const days = d ? ' · išsiunčiama per ' + d + ' d. d.' : ''; if (p === null || p === undefined) return '<div class="fit">Siuntimas: kaina suderinama su pardavėju' + days + '</div>'; return '<div class="fit">Siuntimas: ' + (Number(p) === 0 ? 'nemokamas' : eur(Number(p))) + days + '</div>'; }
function cartShip() { let sum = 0, unk = 0; for (const x of cart) { if (x.ship === null || x.ship === undefined) unk++; else sum += x.ship; } return { sum, unk }; }
function addToCart(l) {
  if (!inCart(l.id)) cart.push({ id: l.id, title: l.title, price: Number(l.price), seller: l.seller_id, desc: l.description || '', ship: l.ship_price === null || l.ship_price === undefined ? null : Number(l.ship_price), days: l.ship_days || null, photo: (sortedPhotos(l)[0] || {}).path || '' });
  saveCart(); toast('Įdėta į krepšelį');
}
async function openCart() {
  $('cartBody').innerHTML = '<p class="fit">Kraunama...</p>'; showSheet('cart');
  if (cart.length) {
    const { data, error } = await sb.from('listings').select('id,title,description,price,ship_price,ship_days,status,seller_id,listing_photos(path,sort)').in('id', cart.map((x) => x.id));
    if (!error && data) {
      const active = new Map(data.filter((d) => d.status === 'active').map((d) => [d.id, d]));
      const before = cart.length;
      cart = cart.filter((x) => active.has(x.id)).map((x) => ({ id: x.id, title: active.get(x.id).title, price: Number(active.get(x.id).price), seller: active.get(x.id).seller_id, desc: active.get(x.id).description || '', ship: active.get(x.id).ship_price === null ? null : Number(active.get(x.id).ship_price), days: active.get(x.id).ship_days || null, photo: (sortedPhotos(active.get(x.id))[0] || {}).path || '' }));
      saveCart();
      if (cart.length < before) toast('Kai kurios prekės nebeaktyvios ir pašalintos iš krepšelio');
    }
  }
  renderCart();
}
function renderCart() {
  if (!cart.length) { $('cartBody').innerHTML = '<p class="fit">Krepšelis tuščias. Skelbime spauskite „Į krepšelį“.</p>'; return; }
  const total = cart.reduce((s, x) => s + x.price, 0);
  $('cartBody').innerHTML = cart.map((x) => `<div class="citem"><button type="button" class="cph" data-open="${esc(x.id)}" aria-label="Atidaryti skelbimą">${x.photo ? `<img alt="" src="${esc(photoUrl(x.photo))}">` : ICON}</button>
    <div class="cinfo"><strong>${esc(x.title)}</strong><span class="price">${eur(x.price)}</span>${shipLine(x.ship, x.days)}${x.desc ? `<p class="cdesc">${esc(x.desc)}</p>` : ''}
    <div class="acts"><button class="btn" type="button" data-open="${esc(x.id)}">Atidaryti</button><button class="btn danger" type="button" data-rm="${esc(x.id)}">Pašalinti</button></div></div></div>`).join('')
    + `<div class="osum"><strong>Prekės (${cart.length})</strong><span>${eur(total)}</span></div><div class="osum"><strong>Siuntimas</strong><span>${eur(cartShip().sum)}${cartShip().unk ? ' + suderinama (' + cartShip().unk + ')' : ''}</span></div><div class="osum"><strong>Iš viso</strong><span class="price">${eur(total + cartShip().sum)}</span></div>
    <p class="fit">Kiekviena detalė užsakoma atskirai pardavėjui. Pristatymą ir apmokėjimą derinate su kiekvienu pardavėju.</p>
    <button class="btn primary" type="button" id="cartGo">Užsakyti viską</button>`;
}
function cartClick(e) {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.rm) { cart = cart.filter((x) => x.id !== b.dataset.rm); saveCart(); renderCart(); return; }
  if (b.dataset.open) { closeAll(); location.hash = '#listing/' + b.dataset.open; return; }
  if (b.id === 'cartGo') checkoutCart();
}
function checkoutCart() {
  if (!user) { pendingAction = () => openCart(); closeAll(); openAuth('login', 'Norėdami užsakyti, prisijunkite arba užsiregistruokite.'); return; }
  const items = cart.filter((x) => x.seller !== user.id);
  if (!items.length) { toast('Savo skelbimų pirkti negalima'); return; }
  startOrder(null, items);
}

// ---------- užsakymai ----------
const SHIP_LBL = { locker: 'Paštomatas', courier: 'Kurjeris į namus', pickup: 'Atsiėmimas pas pardavėją' };
const PAY_LBL = { transfer: 'Banko pavedimu', cash: 'Grynais atsiimant', agree: 'Susitarus su pardavėju' };
const ST_LBL = { new: 'Naujas', confirmed: 'Patvirtintas', shipped: 'Išsiųsta / paruošta atsiėmimui', completed: 'Įvykdytas', cancelled: 'Atšauktas' };
let orderListing = null;
let ordTab = null;

function orderError(e) {
  const m = (e && e.message) || '';
  if (/listing_unavailable/.test(m)) return 'Šis skelbimas nebeaktyvus.';
  if (/own_listing/.test(m)) return 'Savo skelbimo pirkti negalima.';
  if (/carrier_unavailable/.test(m)) return 'Pardavėjas šios tarnybos nebesiūlo. Pasirinkite kitą.';
  if (/duplicate_order/.test(m)) return 'Jau turite aktyvų užsakymą šiai detalei.';
  if (/address_required/.test(m)) return 'Įrašykite paštomatą arba adresą.';
  if (/not_authenticated/.test(m)) return 'Prisijunkite iš naujo.';
  return 'Nepavyko pateikti užsakymo. Patikrinkite laukus.';
}
function syncShip() {
  const v = $('oShip').value;
  $('oToRow').hidden = v === 'pickup';
  $('oCarRow').hidden = v === 'pickup';
  $('oTo').required = v !== 'pickup';
  $('oToLbl').textContent = v === 'courier' ? 'Pristatymo adresas' : 'Paštomatas (miestas ir pavadinimas)';
  $('oTo').placeholder = v === 'courier' ? 'Gatvė, namo nr., miestas, pašto kodas' : 'pvz. Plungė, Maxima';
  refreshCarriers();
}
const CARRIERS = ['Omniva', 'DPD', 'LP Express', 'Venipak', 'DHL', 'UPS'];
const shipCache = {};
async function loadShipRows(sid) {
  if (!sid) return [];
  try {
    const { data } = await sb.from('seller_shipping').select('carrier,kind,price').eq('seller_id', sid);
    shipCache[sid] = data || [];
  } catch (e) { shipCache[sid] = []; }
  return shipCache[sid];
}
function refreshCarriers() {
  const v = $('oShip').value;
  const sel = $('oCar'), info = $('oShipInfo');
  $('oGo').disabled = false;
  if (v === 'pickup') { info.textContent = 'Atsiimant pas pardavėją siuntimas nemokamas.'; return; }
  const rows = (!orderItems && orderListing) ? (shipCache[orderListing.seller_id] || []) : [];
  if (!rows.length) {
    sel.innerHTML = CARRIERS.map(c => '<option value="' + c + '">' + c + '</option>').join('') + '<option value="">Kita / susitarsime su pardavėju</option>';
    const sp = (!orderItems && orderListing) ? orderListing.ship_price : null;
    info.textContent = sp != null && sp !== '' ? 'Siuntimas: ' + eur(Number(sp)) + ' (kainą nustatė pardavėjas).' : '';
    return;
  }
  const mine = rows.filter(r => r.kind === v);
  if (!mine.length) {
    sel.innerHTML = '<option value="">Nėra galimų siuntimo būdų</option>';
    info.textContent = 'Pardavėjas šio gavimo būdo nesiūlo. Pasirinkite kitą gavimo būdą.';
    $('oGo').disabled = true; return;
  }
  sel.innerHTML = mine.map(r => '<option value="' + esc(r.carrier) + '" data-p="' + Number(r.price) + '">' + esc(r.carrier) + ' · ' + eur(Number(r.price)) + '</option>').join('');
  updateShipInfo();
}
function updateShipInfo() {
  const o = $('oCar').selectedOptions[0];
  if (o && o.dataset.p != null && o.dataset.p !== '') $('oShipInfo').textContent = 'Siuntimas: ' + eur(Number(o.dataset.p)) + '.';
}
async function ssOpen() {
  if (!user) { openAuth('login'); return; }
  closeAll(); setMsg('ssMsg', '');
  let rows = [];
  try { const { data } = await sb.from('seller_shipping').select('carrier,kind,price').eq('seller_id', user.id); rows = data || []; } catch (e) { rows = []; }
  const val = (c, k) => { const r = rows.find(x => x.carrier === c && x.kind === k); return r ? Number(r.price) : ''; };
  $('ssBody').innerHTML = CARRIERS.map((c, i) => '<div class="field"><label>' + c + '</label><div style="display:flex;gap:8px"><input id="ssL' + i + '" type="number" min="0" max="500" step="0.01" inputmode="decimal" placeholder="Paštomatas, €" value="' + val(c, 'locker') + '"><input id="ssC' + i + '" type="number" min="0" max="500" step="0.01" inputmode="decimal" placeholder="Kurjeris, €" value="' + val(c, 'courier') + '"></div></div>').join('');
  showSheet('shipset');
}
async function ssSave() {
  if (!user) return;
  const out = [];
  CARRIERS.forEach((c, i) => {
    [['L', 'locker'], ['C', 'courier']].forEach(([p, k]) => {
      const raw = $('ss' + p + i).value.trim().replace(',', '.');
      if (raw === '') return;
      const n = Number(raw);
      if (isFinite(n) && n >= 0 && n <= 500) out.push({ seller_id: user.id, carrier: c, kind: k, price: Math.round(n * 100) / 100 });
    });
  });
  $('ssSave').disabled = true; setMsg('ssMsg', '');
  try {
    const d = await sb.from('seller_shipping').delete().eq('seller_id', user.id);
    if (d.error) throw d.error;
    if (out.length) { const r = await sb.from('seller_shipping').insert(out); if (r.error) throw r.error; }
    toast(out.length ? 'Siuntimo kainos išsaugotos' : 'Siuntimo kainos išvalytos');
    $('shipset').hidden = true;
  } catch (e) { setMsg('ssMsg', 'Nepavyko išsaugoti. Bandykite dar kartą.'); }
  $('ssSave').disabled = false;
}
async function startOrder(l, items) {
  if (!user) { pendingAction = () => openListing(l.id); closeAll(); openAuth('login', 'Norėdami pirkti, prisijunkite arba užsiregistruokite.'); return; }
  orderListing = l; orderItems = items || null;
  $('oSum').innerHTML = items
    ? `<strong>${items.length} prek. iš krepšelio</strong><span class="price">${eur(items.reduce((s, x) => s + x.price, 0))}</span>`
    : `<strong>${esc(l.title)}</strong><span class="price">${eur(l.price)}</span>`;
  $('oName').value = (user.user_metadata && user.user_metadata.display_name) || '';
  $('oTo').value = ''; $('oNote').value = ''; setMsg('oMsg', '');
  if (!items) await loadShipRows(l.seller_id);
  syncShip();
  $('detail').hidden = true; $('cart').hidden = true;
  showSheet('order');
  try {
    if (!items) {
      const { data: of } = await sb.from('offers').select('amount').eq('listing_id', l.id).eq('buyer_id', user.id).eq('status', 'accepted').order('created_at', { ascending: false }).limit(1);
      if (of && of[0]) $('oSum').innerHTML = `<strong>${esc(l.title)}</strong><span class="price">${eur(of[0].amount)} <span class="fit">(priimtas pasiūlymas)</span></span>`;
    }
  } catch (e) { /* neprivaloma */ }

  try {
    const { data } = await sb.from('seller_contacts').select('phone').eq('user_id', user.id).maybeSingle();
    if (data && data.phone && !$('oPhone').value) $('oPhone').value = data.phone;
  } catch (e) { /* neprivaloma */ }
}
async function submitOrder(e) {
  e.preventDefault();
  $('oGo').disabled = true; setMsg('oMsg', '');
  const f = { p_name: $('oName').value, p_phone: $('oPhone').value, p_shipping: $('oShip').value, p_ship_to: ($('oShip').value !== 'pickup' && $('oCar').value ? $('oCar').value + ': ' : '') + $('oTo').value, p_carrier: (!orderItems && $('oShip').value !== 'pickup' && $('oCar').value) ? $('oCar').value : null, p_payment: $('oPay').value, p_note: $('oNote').value };
  try {
    if (orderItems) {
      let ok = 0, fail = 0;
      for (const it of orderItems) {
        const { error } = await sb.rpc('place_order', { p_listing: it.id, ...f });
        if (error) { fail++; if (/listing_unavailable|duplicate_order/.test(error.message)) cart = cart.filter((x) => x.id !== it.id); }
        else { ok++; cart = cart.filter((x) => x.id !== it.id); }
      }
      saveCart();
      if (!ok) { setMsg('oMsg', 'Nepavyko pateikti užsakymų. Prekės gali būti nebeaktyvios arba jau užsakytos.', 'err'); return; }
      closeAll(); toast(fail ? `Pateikta užsakymų: ${ok}, nepavyko: ${fail}` : `Pateikta užsakymų: ${ok}`);
      openOrders('buy');
      return;
    }
    const { error } = await sb.rpc('place_order', { p_listing: orderListing.id, ...f });
    if (error) throw error;
    cart = cart.filter((x) => x.id !== orderListing.id); saveCart();
    closeAll(); toast('Užsakymas pateiktas. Pardavėjas susisieks su jumis.');
    openOrders('buy');
  } catch (err) { setMsg('oMsg', orderError(err), 'err'); }
  finally { $('oGo').disabled = false; }
}

function orderCard(o, sell) {
  const who = sell
    ? `<dt>Pirkėjas</dt><dd>${esc(o.buyer_name)}</dd><dt>Telefonas</dt><dd><a href="tel:${esc(o.buyer_phone.replace(/[^\d+]/g, ''))}">${esc(o.buyer_phone)}</a></dd>`
    : `<dt>Pardavėjas</dt><dd>${esc(o.seller ? o.seller.display_name : '')}</dd>`;
  const btn = (st, txt, cls) => `<button class="btn ${cls || ''}" type="button" data-ord="${o.id}" data-to="${st}">${txt}</button>`;
  let acts = '';
  if (sell) {
    if (o.status === 'new') acts = btn('confirmed', 'Patvirtinti', 'primary') + btn('cancelled', 'Atmesti', 'danger');
    else if (o.status === 'confirmed') acts = btn('shipped', 'Pažymėti išsiųsta', 'primary') + btn('cancelled', 'Atšaukti', 'danger');
    else if (o.status === 'shipped') acts = btn('completed', 'Pažymėti įvykdyta', 'primary');
    if (ordPaid[o.id] && o.status !== 'cancelled') acts = acts.split('</button>').filter(x => x && x.indexOf('data-to="cancelled"') < 0).map(x => x + '</button>').join('') + '<button class="btn danger" type="button" data-refund="' + o.id + '">Grąžinti pinigus</button>';
  } else {
    if (o.status === 'new') acts = btn('cancelled', 'Atšaukti užsakymą', 'danger');
    else if (o.status === 'shipped') acts = btn('completed', 'Gavau detalę', 'primary');
    if (o.status === 'confirmed' && !ordPaid[o.id] && ordReady[o.seller_id])
      acts += `<button class="btn primary" type="button" data-pay="${o.id}">Apmokėti internetu (${eur(Number(o.price) + Number(o.ship_price || 0))})</button>`;
    if (['shipped', 'completed'].includes(o.status) && !o.return_requested_at)
      acts += '<button class="btn" type="button" data-return="' + o.id + '">Noriu grąžinti (14 d.)</button>';
    if (o.listing_id && ['confirmed', 'shipped'].includes(o.status))
      acts += `<button class="btn" type="button" data-phone="${o.listing_id}">Rodyti pardavėjo telefoną</button>`;
  }
  return `<div class="ord"><div class="top2"><strong>${esc(o.title)}</strong><span class="st st-${esc(o.status)}">${esc(ST_LBL[o.status] || o.status)}</span></div>
    <div class="price">${eur(o.price)} <span class="fit">· ${new Date(o.created_at).toLocaleDateString('lt-LT')}</span></div>
    <dl>${who}<dt>Gavimas</dt><dd>${esc(SHIP_LBL[o.shipping] || '')}${o.ship_to ? ': ' + esc(o.ship_to) : ''}</dd>
    <dt>Apmokėjimas</dt><dd>${esc(PAY_LBL[o.payment] || '')}${ordPaid[o.id] ? ' · <strong>Apmokėta internetu ✓</strong>' : ''}</dd>${o.return_requested_at ? '<dt>Grąžinimas</dt><dd><strong>Pirkėjas prašo grąžinti detalę</strong>' + (o.return_note ? ': ' + esc(o.return_note) : '') + '</dd>' : ''}${o.note ? `<dt>Žinutė</dt><dd>${esc(o.note)}</dd>` : ''}</dl>
    ${acts ? `<div class="acts">${acts}</div>` : ''}<span class="phoneOut code" style="font-size:.95rem"></span></div>`;
}
async function openOrders(tab) {
  if (!user) { openAuth('login'); return; }
  $('ordBody').innerHTML = '<p class="fit">Kraunama...</p>'; showSheet('orders');
  const [o, f] = await Promise.all([
    sb.from('orders').select(
      'id,listing_id,title,price,ship_price,buyer_name,buyer_phone,shipping,ship_to,payment,note,status,created_at,return_requested_at,return_note,seller_id,buyer_id,seller:profiles!orders_seller_id_fkey(display_name)')
      .order('created_at', { ascending: false }),
    sb.from('offers').select('id,listing_id,title,list_price,amount,status,created_at,seller_id,buyer_id').order('created_at', { ascending: false })
  ]);
  if (o.error) { $('ordBody').innerHTML = '<p class="fit">Nepavyko įkelti užsakymų.</p>'; return; }
  const data = o.data, offers = f.data || [];
  await loadPayInfo(data);
  const sell = data.filter((x) => x.seller_id === user.id), buy = data.filter((x) => x.buyer_id === user.id);
  ordTab = tab || ordTab || (sell.length ? 'sell' : 'buy');
  $('tabSell').textContent = `Gauti užsakymai (${sell.length})`; $('tabBuy').textContent = `Mano pirkimai (${buy.length})`;
  $('tabOffers').textContent = `Pasiūlymai (${offers.length})`;
  $('tabSell').setAttribute('aria-pressed', String(ordTab === 'sell')); $('tabBuy').setAttribute('aria-pressed', String(ordTab === 'buy'));
  $('tabOffers').setAttribute('aria-pressed', String(ordTab === 'offers'));
  if (ordTab === 'offers') {
    $('ordBody').innerHTML = offers.length ? offers.map(offerCard).join('') : '<p class="fit">Pasiūlymų dar nėra. Skelbime spauskite „Siūlyti kainą“.</p>';
  } else {
    const list = ordTab === 'sell' ? sell : buy;
    $('ordBody').innerHTML = list.length
      ? list.map((x) => orderCard(x, ordTab === 'sell')).join('')
      : `<p class="fit">${ordTab === 'sell' ? 'Gautų užsakymų dar nėra.' : 'Pirkimų dar nėra. Skelbime spauskite „Pirkti“.'}</p>`;
  }
  refreshBadges();
}
async function ordersClick(e) {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.pay) {
    const old = b.textContent; b.disabled = true; b.textContent = 'Kraunama...';
    const r = await payFn({ action: 'checkout', order: b.dataset.pay });
    if (r.url) { location.href = r.url; return; }
    b.disabled = false; b.textContent = old;
    toast(PAY_ERR[r.error] || 'Nepavyko pradėti apmokėjimo');
    return;
  }
  if (b.dataset.return) {
    const why = prompt('Trumpai nurodykite grąžinimo priežastį (neprivaloma). Detalė turi būti neįmontuota, tokios pat būklės ir tvarkingoje pakuotėje.');
    if (why === null) return;
    b.disabled = true;
    const { error } = await sb.rpc('request_return', { p_order: b.dataset.return, p_note: why });
    if (!error) { toast('Prašymas išsiųstas pardavėjui. Susisiekite su juo dėl detalės siuntimo.'); openOrders('buy'); return; }
    b.disabled = false;
    toast(/too_late/.test(error.message) ? 'Grąžinimo laikas (14 dienų) pasibaigė.' : /already_requested/.test(error.message) ? 'Prašymas jau išsiųstas.' : 'Nepavyko išsiųsti prašymo.');
    return;
  }
  if (b.dataset.refund) {
    if (!confirm('Grąžinti pinigus pirkėjui? Užsakymas bus atšauktas.')) return;
    b.disabled = true; b.textContent = 'Kraunama...';
    const r = await payFn({ action: 'refund', order_id: b.dataset.refund });
    if (r.refunded) { toast('Pinigai grąžinti pirkėjui'); openOrders('sell'); return; }
    b.disabled = false; b.textContent = 'Grąžinti pinigus';
    toast(r.error === 'already_refunded' ? 'Pinigai jau grąžinti' : 'Nepavyko grąžinti pinigų');
    return;
  }
  if (b.dataset.phone) {
    const { data } = await sb.rpc('get_seller_phone', { p_listing: b.dataset.phone });
    b.closest('.ord').querySelector('.phoneOut').textContent = data || 'Telefono nėra.';
    b.hidden = true; return;
  }
  if (b.dataset.buy) {
    const { data: l } = await sb.from('listings').select('id,title,price,status,seller_id').eq('id', b.dataset.buy).maybeSingle();
    if (!l || l.status !== 'active') { toast('Skelbimas nebeaktyvus'); return; }
    $('orders').hidden = true; startOrder(l); return;
  }
  if (b.dataset.of) {
    if (b.dataset.to !== 'accepted' && b.dataset.armed !== '1') { b.dataset.armed = '1'; b.textContent = 'Spauskite dar kartą'; return; }
    b.disabled = true;
    const { error } = await sb.rpc('set_offer_status', { p_offer: b.dataset.of, p_status: b.dataset.to });
    if (error) { toast('Nepavyko pakeisti'); b.disabled = false; return; }
    toast('Atnaujinta'); openOrders(); return;
  }
  if (!b.dataset.ord) return;
  if (b.dataset.to === 'cancelled' && b.dataset.armed !== '1') { b.dataset.armed = '1'; b.textContent = 'Spauskite dar kartą'; return; }
  b.disabled = true;
  const { error } = await sb.rpc('set_order_status', { p_order: b.dataset.ord, p_status: b.dataset.to });
  if (error) { toast('Nepavyko pakeisti būsenos'); b.disabled = false; return; }
  toast('Atnaujinta'); openOrders(); runSearch(true);
}

// ---------- maršrutas (nuoroda į skelbimą) ----------
function route() {
  const m = /^#listing\/([0-9a-f-]{36})$/i.exec(location.hash);
  if (m) openListing(m[1]);
}

let ordPaid = {}, ordReady = {};
const PAY_ERR = { seller_not_ready: 'Pardavėjas dar negali priimti mokėjimų internetu.', not_confirmed: 'Pirmiausia užsakymą turi patvirtinti pardavėjas.', already_paid: 'Užsakymas jau apmokėtas.', amount: 'Suma per maža apmokėjimui internetu (min. 0,50 €).', login: 'Prisijunkite iš naujo.' };
async function payFn(body) {
  const { data: { session } } = await sb.auth.getSession();
  if (!session) return { error: 'login' };
  const r = await fetch(CFG.SUPABASE_URL.trim() + '/functions/v1/stripe', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + session.access_token, apikey: CFG.SUPABASE_ANON_KEY.trim() }, body: JSON.stringify(body) });
  let j = {}; try { j = await r.json(); } catch (e) { /* tuščias atsakymas */ }
  return j;
}
async function loadPayInfo(rows) {
  ordPaid = {}; ordReady = {};
  try {
    const ids = rows.map(x => x.id);
    if (ids.length) {
      const { data } = await sb.from('order_payments').select('order_id,status').in('order_id', ids);
      (data || []).forEach(p => { if (p.status === 'paid') ordPaid[p.order_id] = true; });
    }
    const sellers = [...new Set(rows.filter(x => x.buyer_id === user.id && x.status === 'confirmed').map(x => x.seller_id))];
    await Promise.all(sellers.map(async s => { const { data } = await sb.rpc('seller_can_receive', { p_seller: s }); ordReady[s] = !!data; }));
  } catch (e) { /* neprivaloma */ }
}
async function payoutClick() {
  const btn = $('btnPayout'); const old = btn.textContent;
  btn.disabled = true; btn.textContent = 'Kraunama...';
  const s = await payFn({ action: 'status' });
  const r = await payFn({ action: s.ready ? 'dashboard' : 'onboard' });
  btn.disabled = false; btn.textContent = old;
  if (r.url) { location.href = r.url; return; }
  toast(r.ready ? 'Mokėjimų paskyra jau paruošta' : 'Nepavyko atidaryti Stripe. Bandykite dar kartą.');
}
async function payReturn() {
  const q = new URLSearchParams(location.search);
  const sid = q.get('sid'), st = q.get('stripe'), pay = q.get('pay');
  if (!sid && !st && !pay) return;
  history.replaceState(null, '', location.pathname + location.hash);
  if (pay === 'cancel') { toast('Apmokėjimas nutrauktas'); return; }
  if (!user) { toast('Prisijunkite, kad matytumėte būseną'); return; }
  if (st === 'refresh') {
    const r0 = await payFn({ action: 'onboard' });
    if (r0.url) { location.href = r0.url; return; }
  }
  if (sid) {
    const r = await payFn({ action: 'verify', sid });
    toast(r.paid ? 'Apmokėjimas gautas. Ačiū!' : 'Apmokėjimas dar nepatvirtintas');
    openOrders('buy'); return;
  }
  const s = await payFn({ action: 'status' });
  toast(s.ready ? 'Mokėjimų paskyra paruošta. Galite gauti apmokėjimus.' : 'Registracija dar nebaigta. Spauskite „Gauti mokėjimus“ ir tęskite.');
}

// ---------- paleidimas ----------
async function start() {
  sb = window.supabase.createClient(CFG.SUPABASE_URL.trim(), CFG.SUPABASE_ANON_KEY.trim());
  sb.auth.onAuthStateChange((ev, session) => {
    setUser(session ? session.user : null);
    if (ev === 'PASSWORD_RECOVERY') { closeAll(); openAuth('newpass', 'Įveskite naują slaptažodį.'); }
  });
  try {
    await loadCatalog();
  } catch (err) {
    console.error(err);
    $('grid').innerHTML = '<div class="empty">Nepavyko prisijungti prie duomenų bazės. Patikrinkite, ar paleistas SQL failas ir ar config.js raktai teisingi.</div>';
    return;
  }
  const { data } = await sb.auth.getSession();
  setUser(data.session ? data.session.user : null);

  initSearchControls();
  initAddForm();
  $('grid').onclick = (e) => {
    const h = e.target.closest('.heart'); if (h) { toggleFav(h.dataset.fav); return; }
    const c = e.target.closest('.card'); if (c) location.hash = '#listing/' + c.dataset.id;
  };
  renderTiles(); $('tilesWrap').onclick = tilesClick;
  $('uPass').oninput = updatePassMeter; $('showPass').onchange = () => { $('uPass').type = $('showPass').checked ? 'text' : 'password'; };
  $('btnAdmin').onclick = openAdmin; $('adBody').onclick = adminClick; $('adQ').oninput = renderAdmin;
$('btnImport').onclick = impOpen; $('btnPayout').onclick = payoutClick; $('btnShipPrices').onclick = ssOpen; $('ssSave').onclick = ssSave; $('oCar').onchange = updateShipInfo; $('impTpl').onclick = impTemplate; $('impFile').onchange = impOnFile; $('impPhotos').onchange = impOnPhotos; $('impGo').onclick = impRun;
$('sBody').onclick = e => { const b = e.target.closest('[data-id]'); if (b) { const id = b.dataset.id; closeAll(); openListing(id); } };
  $('btnAdd').onclick = () => { resetEdit();
    if (!user) { pendingAction = () => showSheet('add'); openAuth('login', 'Norėdami įkelti skelbimą, prisijunkite arba užsiregistruokite.'); return; }
    showSheet('add');
  };
  $('btnAuth').onclick = () => openAuth('login');
  $('btnOut').onclick = async () => { await sb.auth.signOut(); closeAll(); toast('Atsijungta'); };
  $('btnMine').onclick = openMine;
  $('btnOrders').onclick = () => openOrders();
  loadCart(); saveCart();
  $('btnCart').onclick = openCart;
  $('cartBody').onclick = cartClick;
  $('orderForm').onsubmit = submitOrder;
  $('oShip').onchange = syncShip;
  $('ordBody').onclick = ordersClick;
  $('tabSell').onclick = () => openOrders('sell');
  $('tabBuy').onclick = () => openOrders('buy');
  $('tabOffers').onclick = () => openOrders('offers');
  $('btnFav').onclick = openFavs; $('btnChat').onclick = openChats;
  $('favBody').onclick = (e) => {
    const h = e.target.closest('.heart'); if (h) { toggleFav(h.dataset.fav); return; }
    const c = e.target.closest('.card'); if (c) { closeAll(); location.hash = '#listing/' + c.dataset.id; }
  };
  $('chBody').onclick = chatClick;
  $('offerForm').onsubmit = submitOffer;
  setInterval(refreshBadges, 60000);
  $('mBody').onclick = mineClick;
  $('tabLogin').onclick = () => setAuthMode('login');
  $('forgot').onclick = () => { setAuthMode('forgot'); setMsg('authMsg', ''); $('uEmail').focus(); };
  $('tabSignup').onclick = () => setAuthMode('signup');
  $('authForm').onsubmit = submitAuth;
  document.addEventListener('click', (e) => { if (e.target.closest('[data-close]') || e.target.classList.contains('sheet')) closeAll(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeAll(); });
  window.addEventListener('hashchange', () => { if (location.hash) route(); else { $('detail').hidden = true; } });

  runSearch(true);
  route();
  payReturn();
}

if (!CONFIGURED) {
  document.querySelector('.wrap').insertAdjacentHTML('afterbegin',
    '<div class="notice bad">Svetainė dar nesukonfigūruota: faile config.js įrašykite savo Supabase adresą ir raktą.</div>');
} else {
  start();
}
