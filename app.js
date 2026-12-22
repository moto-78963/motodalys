'use strict';

const CFG = window.MOTODALYS_CONFIG || {};
const CONFIGURED = typeof CFG.SUPABASE_URL === 'string' && /^https:\/\/.+\.supabase\.co\/?$/.test(CFG.SUPABASE_URL.trim()) &&
  typeof CFG.SUPABASE_ANON_KEY === 'string' && CFG.SUPABASE_ANON_KEY.length > 20 && !CFG.SUPABASE_ANON_KEY.includes('PASTE');

const TYPES = ['Motociklas', 'Motoroleris', 'Mopedas', 'ATV'];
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
function closeAll() {
  ['detail', 'auth', 'add', 'mine', 'order', 'orders', 'cart'].forEach((i) => { $(i).hidden = true; });
  if (location.hash) history.replaceState(null, '', location.pathname + location.search);
}

// ---------- katalogas ----------
async function loadCatalog() {
  const [c, b, m] = await Promise.all([
    sb.from('categories').select('id,name').order('sort'),
    sb.from('brands').select('id,name,vehicle_type').order('name'),
    sb.from('models').select('id,name,brand_id').order('name')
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
  $('fQ').oninput = debounced; $('fMax').oninput = debounced;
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
  'categories(name),models!model_id(name,brands(name,vehicle_type)),profiles!inner(display_name,seller_type),listing_photos(path,sort)';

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
  const max = parseFloat($('fMax').value); if (!isNaN(max)) q = q.lte('price', max);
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
  return `<button type="button" class="card" data-id="${esc(l.id)}"><div class="ph">${ph ? `<img loading="lazy" alt="" src="${esc(photoUrl(ph.path))}">` : ICON}</div>
    <div class="cb"><h3>${esc(l.title)}</h3><div class="fit">${esc(veh)}</div><div class="code">${esc(l.oem_code || 'Be kodo')}</div>
    <div class="row"><span class="price">${eur(l.price)}</span><span class="badge b-${esc(l.condition)}">${esc(l.condition)}</span></div>
    <div class="loc">${esc(l.city)} · ${who}</div></div></button>`;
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
    'id,title,description,price,condition,city,years,oem_code,status,seller_id,categories(name),models!model_id(name,brands(name,vehicle_type)),' +
    'profiles(display_name,seller_type),listing_photos(path,sort),listing_fits(years,models(name,brands(name)))').eq('id', id).maybeSingle();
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
    <div class="price" style="font-size:1.8rem;margin-top:12px">${eur(l.price)}</div>
    <dl class="dl"><dt>Kategorija</dt><dd>${esc(l.categories ? l.categories.name : '')}</dd><dt>Nuimta nuo</dt><dd>${esc(veh)}</dd>
    <dt>Detalės kodas</dt><dd class="code" style="font-size:.9rem">${esc(l.oem_code || 'nenurodytas')}</dd><dt>Miestas</dt><dd>${esc(l.city)}</dd>
    <dt>Pardavėjas</dt><dd>${esc(l.profiles ? l.profiles.display_name : '')} · ${who}</dd></dl>
    ${l.description ? `<p style="margin:0 0 12px;white-space:pre-wrap">${esc(l.description)}</p>` : ''}
    ${fits.length ? `<h3 style="font-size:1rem">Tinka šiems modeliams</h3><div class="fits">${fits.map((f) => `<span>${esc(f)}</span>`).join('')}</div>` : ''}
    <div class="contact">${canBuy ? '<button class="btn primary" type="button" id="buyBtn">Pirkti</button><button class="btn" type="button" id="cartBtn">Į krepšelį</button>' : ''}<button class="btn${canBuy ? '' : ' primary'}" type="button" id="showPhone">Rodyti telefoną</button><span id="phone" class="code" style="font-size:1rem"></span></div>
    <p class="fit" style="margin:10px 0 0">Prieš pirkdami pasitikslinkite detalės būklę ir suderinamumą su pardavėju.</p>`;
  showSheet('detail');
  if (canBuy) {
    $('buyBtn').onclick = () => startOrder(l);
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
  $('uPass').autocomplete = lg ? 'current-password' : 'new-password';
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
async function submitAuth(e) {
  e.preventDefault();
  const email = $('uEmail').value.trim(), password = $('uPass').value;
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
function setUser(u) {
  user = u;
  $('btnAuth').hidden = !!u; $('btnOut').hidden = !u; $('btnMine').hidden = !u; $('btnOrders').hidden = !u;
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
    photoFiles = [...e.target.files].slice(0, MAX_PHOTOS);
    $('thumbs').innerHTML = '';
    photoFiles.forEach((f) => { const i = document.createElement('img'); i.alt = ''; i.src = URL.createObjectURL(f); $('thumbs').appendChild(i); });
    if (e.target.files.length > MAX_PHOTOS) toast(`Įkelsime tik pirmas ${MAX_PHOTOS} nuotraukas`);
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
async function submitListing(e) {
  e.preventDefault();
  if (!user) { pendingAction = () => showSheet('add'); closeAll(); openAuth('login', 'Norėdami įkelti skelbimą, prisijunkite arba užsiregistruokite.'); return; }
  $('addGo').disabled = true; setMsg('addMsg', 'Skelbiama...');
  try {
    const who = $('aWho').value, city = $('aCityIn').value, phone = $('aPhone').value.trim();
    let r = await sb.from('profiles').update({ seller_type: who, city }).eq('id', user.id);
    if (r.error) throw r.error;
    if (phone) { r = await sb.from('seller_contacts').upsert({ user_id: user.id, phone }); if (r.error) throw r.error; }

    const ins = await sb.from('listings').insert({
      seller_id: user.id, title: $('aTitleIn').value.trim(), description: $('aDesc').value.trim() || null,
      category_id: Number($('aCat').value), model_id: Number($('aModel').value), years: $('aYears').value.trim() || null,
      oem_code: $('aCode').value.trim() || null, condition: $('aCond').value, price: Number($('aPrice').value), city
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
      <div class="acts">
        <button class="btn" type="button" data-open="${l.id}">Atidaryti</button>
        ${l.status === 'active' ? `<button class="btn" type="button" data-st="sold" data-id="${l.id}">Pažymėti parduota</button><button class="btn" type="button" data-st="hidden" data-id="${l.id}">Paslėpti</button>` : `<button class="btn" type="button" data-st="active" data-id="${l.id}">Vėl rodyti</button>`}
        <button class="btn danger" type="button" data-del="${l.id}">Ištrinti</button></div></div>`;
  }).join('');
}
async function mineClick(e) {
  const b = e.target.closest('button'); if (!b) return;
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
function addToCart(l) {
  if (!inCart(l.id)) cart.push({ id: l.id, title: l.title, price: Number(l.price), seller: l.seller_id, desc: l.description || '', photo: (sortedPhotos(l)[0] || {}).path || '' });
  saveCart(); toast('Įdėta į krepšelį');
}
async function openCart() {
  $('cartBody').innerHTML = '<p class="fit">Kraunama...</p>'; showSheet('cart');
  if (cart.length) {
    const { data, error } = await sb.from('listings').select('id,title,description,price,status,seller_id,listing_photos(path,sort)').in('id', cart.map((x) => x.id));
    if (!error && data) {
      const active = new Map(data.filter((d) => d.status === 'active').map((d) => [d.id, d]));
      const before = cart.length;
      cart = cart.filter((x) => active.has(x.id)).map((x) => ({ id: x.id, title: active.get(x.id).title, price: Number(active.get(x.id).price), seller: active.get(x.id).seller_id, desc: active.get(x.id).description || '', photo: (sortedPhotos(active.get(x.id))[0] || {}).path || '' }));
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
    <div class="cinfo"><strong>${esc(x.title)}</strong><span class="price">${eur(x.price)}</span>${x.desc ? `<p class="cdesc">${esc(x.desc)}</p>` : ''}
    <div class="acts"><button class="btn" type="button" data-open="${esc(x.id)}">Atidaryti</button><button class="btn danger" type="button" data-rm="${esc(x.id)}">Pašalinti</button></div></div></div>`).join('')
    + `<div class="osum"><strong>Iš viso: ${cart.length} prek.</strong><span class="price">${eur(total)}</span></div>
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
  if (/duplicate_order/.test(m)) return 'Jau turite aktyvų užsakymą šiai detalei.';
  if (/address_required/.test(m)) return 'Įrašykite paštomatą arba adresą.';
  if (/not_authenticated/.test(m)) return 'Prisijunkite iš naujo.';
  return 'Nepavyko pateikti užsakymo. Patikrinkite laukus.';
}
function syncShip() {
  const v = $('oShip').value;
  $('oToRow').hidden = v === 'pickup';
  $('oTo').required = v !== 'pickup';
  $('oToLbl').textContent = v === 'courier' ? 'Pristatymo adresas' : 'Paštomatas (tinklas ir pavadinimas)';
  $('oTo').placeholder = v === 'courier' ? 'Gatvė, namo nr., miestas, pašto kodas' : 'pvz. Omniva, Plungė, Maxima';
}
async function startOrder(l, items) {
  if (!user) { pendingAction = () => openListing(l.id); closeAll(); openAuth('login', 'Norėdami pirkti, prisijunkite arba užsiregistruokite.'); return; }
  orderListing = l; orderItems = items || null;
  $('oSum').innerHTML = items
    ? `<strong>${items.length} prek. iš krepšelio</strong><span class="price">${eur(items.reduce((s, x) => s + x.price, 0))}</span>`
    : `<strong>${esc(l.title)}</strong><span class="price">${eur(l.price)}</span>`;
  $('oName').value = (user.user_metadata && user.user_metadata.display_name) || '';
  $('oTo').value = ''; $('oNote').value = ''; setMsg('oMsg', '');
  syncShip();
  $('detail').hidden = true; $('cart').hidden = true;
  showSheet('order');
  try {
    const { data } = await sb.from('seller_contacts').select('phone').eq('user_id', user.id).maybeSingle();
    if (data && data.phone && !$('oPhone').value) $('oPhone').value = data.phone;
  } catch (e) { /* neprivaloma */ }
}
async function submitOrder(e) {
  e.preventDefault();
  $('oGo').disabled = true; setMsg('oMsg', '');
  const f = { p_name: $('oName').value, p_phone: $('oPhone').value, p_shipping: $('oShip').value, p_ship_to: $('oTo').value, p_payment: $('oPay').value, p_note: $('oNote').value };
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
  } else {
    if (o.status === 'new') acts = btn('cancelled', 'Atšaukti užsakymą', 'danger');
    else if (o.status === 'shipped') acts = btn('completed', 'Gavau detalę', 'primary');
    if (o.listing_id && ['confirmed', 'shipped'].includes(o.status))
      acts += `<button class="btn" type="button" data-phone="${o.listing_id}">Rodyti pardavėjo telefoną</button>`;
  }
  return `<div class="ord"><div class="top2"><strong>${esc(o.title)}</strong><span class="st st-${esc(o.status)}">${esc(ST_LBL[o.status] || o.status)}</span></div>
    <div class="price">${eur(o.price)} <span class="fit">· ${new Date(o.created_at).toLocaleDateString('lt-LT')}</span></div>
    <dl>${who}<dt>Gavimas</dt><dd>${esc(SHIP_LBL[o.shipping] || '')}${o.ship_to ? ': ' + esc(o.ship_to) : ''}</dd>
    <dt>Apmokėjimas</dt><dd>${esc(PAY_LBL[o.payment] || '')}</dd>${o.note ? `<dt>Žinutė</dt><dd>${esc(o.note)}</dd>` : ''}</dl>
    ${acts ? `<div class="acts">${acts}</div>` : ''}<span class="phoneOut code" style="font-size:.95rem"></span></div>`;
}
async function openOrders(tab) {
  if (!user) { openAuth('login'); return; }
  $('ordBody').innerHTML = '<p class="fit">Kraunama...</p>'; showSheet('orders');
  const { data, error } = await sb.from('orders').select(
    'id,listing_id,title,price,buyer_name,buyer_phone,shipping,ship_to,payment,note,status,created_at,seller_id,buyer_id,seller:profiles!orders_seller_id_fkey(display_name)')
    .order('created_at', { ascending: false });
  if (error) { $('ordBody').innerHTML = '<p class="fit">Nepavyko įkelti užsakymų. Ar paleistas užsakymų SQL?</p>'; return; }
  const sell = data.filter((o) => o.seller_id === user.id), buy = data.filter((o) => o.buyer_id === user.id);
  ordTab = tab || ordTab || (sell.length ? 'sell' : 'buy');
  $('tabSell').textContent = `Gauti užsakymai (${sell.length})`; $('tabBuy').textContent = `Mano pirkimai (${buy.length})`;
  $('tabSell').setAttribute('aria-pressed', String(ordTab === 'sell')); $('tabBuy').setAttribute('aria-pressed', String(ordTab === 'buy'));
  const list = ordTab === 'sell' ? sell : buy;
  $('ordBody').innerHTML = list.length
    ? list.map((o) => orderCard(o, ordTab === 'sell')).join('')
    : `<p class="fit">${ordTab === 'sell' ? 'Gautų užsakymų dar nėra.' : 'Pirkimų dar nėra. Skelbime spauskite „Pirkti“.'}</p>`;
}
async function ordersClick(e) {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.phone) {
    const { data } = await sb.rpc('get_seller_phone', { p_listing: b.dataset.phone });
    b.closest('.ord').querySelector('.phoneOut').textContent = data || 'Telefono nėra.';
    b.hidden = true; return;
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
  $('grid').onclick = (e) => { const c = e.target.closest('.card'); if (c) location.hash = '#listing/' + c.dataset.id; };
  $('btnAdd').onclick = () => {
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
}

if (!CONFIGURED) {
  document.querySelector('.wrap').insertAdjacentHTML('afterbegin',
    '<div class="notice bad">Svetainė dar nesukonfigūruota: faile config.js įrašykite savo Supabase adresą ir raktą.</div>');
} else {
  start();
}
