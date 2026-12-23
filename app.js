/* APP DO COLABORADOR 360 — frontend GitHub Pages · v1.7.23 */
const API_URL = 'https://script.google.com/macros/s/AKfycbwFGQWpTI6pHIsOl7HL9zIvok9VU2iSEyZMRbv95qQdQpGf_G8CSf1blLsQ3IUwFcu0qQ/exec';
const APP_SOURCE = 'APP_COLABORADOR_360';
const state = {
  token: sessionStorage.getItem('colab360_token') || '',
  user: null,
  initial: null,
  admin: null,
  scheduleScope: 'all',
  carouselIndex: 0,
  carouselTimer: null,
  homeNoticeItems: [],
  homeNoticeIndex: 0,
  noticeCarouselTimer: null,
  pendingPost: null,
  postBusy: false,
  currentPage: 'home',
  profile: null,
  profilePromise: null,
  selectedProfilePhoto: '',
  removeProfilePhoto: false,
  birthdayMonth: new Date().getMonth() + 1,
  birthdayYear: new Date().getFullYear(),
  birthdayReferenceDate: '',
  birthdaySelectedDay: null,
  plantaoMonth: new Date(),
  plantaoSelectedDate: ''
};

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

function todayISO() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`;
}
function esc(value) {
  return String(value == null ? '' : value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}
function norm(value) {
  return String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
}
function formatDate(value, options = {}) {
  if (!value) return '—';
  const parts = String(value).split('-');
  if (parts.length === 3) {
    const d = new Date(Number(parts[0]), Number(parts[1])-1, Number(parts[2]), 12);
    return d.toLocaleDateString('pt-BR', options);
  }
  return value;
}
function showToast(message, duration = 3200) {
  const el = $('#toast');
  el.textContent = message;
  el.classList.add('show');
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => el.classList.remove('show'), duration);
}
function apiConfigured() {
  return API_URL && API_URL.startsWith('https://script.google.com/macros/s/') && API_URL.endsWith('/exec');
}
function apiGet(action, params = {}) {
  // Usa POST autenticado para evitar enviar o token de sessão na URL.
  return apiPost({acao:action, ...params});
}

function apiPost(payload) {
  return new Promise((resolve, reject) => {
    if (!apiConfigured()) return reject(new Error('Configure a URL do Google Apps Script no arquivo app.js antes de usar o aplicativo.'));
    if (state.postBusy) return reject(new Error('Aguarde a operação anterior terminar.'));
    state.postBusy = true;
    const form = $('#postForm');
    const input = $('#postPayload');
    const frame = $('#postFrame');
    let done = false;
    const requestId = `COL360-${Date.now()}-${Math.random().toString(36).slice(2,11)}`;
    const timeout = setTimeout(() => finish(new Error('O Apps Script não respondeu em 40 segundos. Confira se a implantação foi atualizada e se o acesso está configurado como “Qualquer pessoa”.')), 40000);
    function finish(error, result) {
      if (done) return;
      done = true;
      clearTimeout(timeout);
      state.postBusy = false;
      state.pendingPost = null;
      error ? reject(error) : resolve(result);
    }
    state.pendingPost = {finish, requestId};
    payload._origin = window.location.origin;
    payload._requestId = requestId;
    input.value = JSON.stringify(payload);
    form.action = API_URL;
    try { form.submit(); } catch (err) { finish(err); }
    // Keep a reference to avoid an unused variable warning in older browsers.
    void frame;
  });
}
window.addEventListener('message', event => {
  const data = event.data;
  const pending = state.pendingPost;
  if (!data || data.source !== APP_SOURCE || !pending) return;
  // Aceita somente respostas do Google Apps Script/Googleusercontent com o
  // identificador exato da chamada ativa. Isso também cobre o frame intermediário.
  const originHost = (() => { try { return new URL(event.origin).hostname; } catch (_) { return ''; } })();
  const trustedOrigin = originHost === 'script.google.com' || originHost === 'googleusercontent.com' || originHost.endsWith('.googleusercontent.com');
  if (!trustedOrigin) return;
  if (String(data._requestId || '') !== pending.requestId) return;
  const copy = {...data};
  delete copy.source;
  delete copy._requestId;
  pending.finish(null, copy);
});

function setLoggedIn(visible) {
  $('#loginView').classList.toggle('hidden', visible);
  $('#forcePasswordView').classList.add('hidden');
  $('#appView').classList.toggle('hidden', !visible);
}
function showForcePasswordView(user) {
  $('#loginView').classList.add('hidden');
  $('#appView').classList.add('hidden');
  $('#forcePasswordView').classList.remove('hidden');
  $('#forcePasswordGreeting').textContent = `Olá, ${(user && user.nome || 'colaborador').split(' ')[0]}. Para proteger seu acesso, crie sua senha pessoal antes de continuar.`;
  $('#firstAccessPasswordForm').reset();
}
function showLoginView() {
  $('#forcePasswordView').classList.add('hidden');
  $('#appView').classList.add('hidden');
  $('#loginView').classList.remove('hidden');
}
async function logoutCurrentUser(force = false) {
  if (!force && !window.confirm('Deseja realmente sair do aplicativo?')) return;
  closeSideMenu();
  const button = $('#logoutButton');
  if (button) button.disabled = true;
  try { if(state.token) await apiPost({acao:'logout',token:state.token}); } catch(_) {}
  sessionStorage.removeItem('colab360_token');
  state.token=''; state.user=null; state.initial=null; state.admin=null; state.profile=null; state.profilePromise=null; state.selectedProfilePhoto=''; state.removeProfilePhoto=false; state.currentPage='home';
  $$('.page').forEach(el=>el.classList.toggle('active',el.id==='page-home'));
  $$('.bottom-nav [data-page]').forEach(el=>el.classList.toggle('active',el.dataset.page==='home'));
  showLoginView();
  if (button) button.disabled = false;
  showToast('Você saiu do aplicativo.');
}
async function resumeSavedSession() {
  try {
    const check = await apiPost({acao:'verificarSessao',token:state.token});
    if(!check || !check.sucesso) throw new Error(check && check.erro || 'Sessão inválida.');
    state.user = check.usuario;
    if(check.trocarSenha) showForcePasswordView(check.usuario);
    else await loadInitial();
  } catch(err) {
    sessionStorage.removeItem('colab360_token'); state.token=''; state.user=null;
    showLoginView();
    if(err && err.message && !/sessão.*expirou/i.test(err.message)) showToast(err.message);
  }
}
function currentUserInitials(name) {
  return String(name || '360').split(/\s+/).filter(Boolean).slice(0,2).map(x=>x[0]).join('').toUpperCase();
}

function applyAvatar(element, name, photoDataUrl) {
  if (!element) return;
  if (photoDataUrl && /^data:image\/(jpeg|png|webp);base64,/i.test(photoDataUrl)) {
    element.innerHTML = `<img src=\"${photoDataUrl}\" alt=\"Foto de ${esc(name||'colaborador')}\">`;
    element.classList.add('has-photo');
  } else {
    element.textContent = currentUserInitials(name);
    element.classList.remove('has-photo');
  }
}
function openSideMenu() {
  const menu = $('#sideMenu');
  const backdrop = $('#menuBackdrop');
  if (!menu || !backdrop) return;
  menu.classList.add('open');
  menu.removeAttribute('inert');
  menu.setAttribute('aria-hidden', 'false');
  backdrop.classList.remove('hidden');
  backdrop.setAttribute('aria-hidden', 'false');
  $('#menuButton').setAttribute('aria-expanded', 'true');
  document.body.classList.add('menu-open');
  $('#closeMenuButton').focus({preventScroll:true});
}
function closeSideMenu() {
  const menu = $('#sideMenu');
  const backdrop = $('#menuBackdrop');
  if (!menu || !backdrop) return;
  menu.classList.remove('open');
  menu.setAttribute('inert', '');
  menu.setAttribute('aria-hidden', 'true');
  backdrop.classList.add('hidden');
  backdrop.setAttribute('aria-hidden', 'true');
  const menuButton = $('#menuButton');
  if (menuButton) {
    menuButton.setAttribute('aria-expanded', 'false');
    if (document.body.classList.contains('menu-open')) menuButton.focus({preventScroll:true});
  }
  document.body.classList.remove('menu-open');
}
function updateMenuUser() {
  const u = state.user || (state.initial && state.initial.usuario) || {};
  const name = u.nome || 'Colaborador';
  $('#menuUserName').textContent = name;
  $('#menuUserMeta').textContent = [u.empresa, u.funcao, u.perfil === 'ADMIN' ? 'Administrador' : 'Colaborador'].filter(Boolean).join(' · ') || 'Grupo 360';
  applyAvatar($('#menuAvatar'), name, state.profile && state.profile.fotoDataUrl);
  $('#menuAdminNav').classList.toggle('hidden', u.perfil !== 'ADMIN');
}
function goPage(page) {
  if (page === 'admin' && (!state.user || state.user.perfil !== 'ADMIN')) {
    showToast('Esta área é exclusiva da administração.');
    closeSideMenu();
    return;
  }
  state.currentPage = page;
  $$('.page').forEach(el => el.classList.toggle('active', el.id === `page-${page}`));
  $$('.bottom-nav [data-page]').forEach(el => el.classList.toggle('active', el.dataset.page === page));
  if (page === 'schedule') loadSchedule($('#scheduleDate').value || todayISO());
  if (page === 'birthdays') renderBirthdayCalendar((state.initial && state.initial.aniversariantes) || []);
  if (page === 'plantonista') renderPlantonistaArea((state.initial && state.initial.areaPlantonista) || {});
  if (page === 'admin') loadAdminData();
  if (page === 'profile') renderProfile();
  closeSideMenu();
  window.scrollTo({top:0, behavior:'smooth'});
}

function syncBirthdayReferenceDate(value) {
  const match=String(value||'').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if(!match) return;
  state.birthdayReferenceDate=`${match[1]}-${match[2]}-${match[3]}`;
  state.birthdayYear=Number(match[1]);
  state.birthdayMonth=Number(match[2]);
  state.birthdaySelectedDay=null;
}

async function loadInitial() {
  try {
    const result = await apiGet('dadosIniciais', {token:state.token, data:todayISO()});
    if (!result || !result.sucesso) throw new Error(result && result.erro || 'Não foi possível carregar os dados.');
    state.initial = result;
    syncPlantaoReferenceDate(result.dataServidor || todayISO());
    syncBirthdayReferenceDate(result.dataServidor || result.data || todayISO());
    state.user = result.usuario;
    state.profile = null; state.profilePromise = null;
    renderAll();
    setLoggedIn(true);
    goPage('home');
  } catch (err) {
    sessionStorage.removeItem('colab360_token');
    state.token = '';
    setLoggedIn(false);
    if (err.message.includes('sessão') || err.message.includes('Sessão')) showToast('Sua sessão expirou. Entre novamente.');
    else if (apiConfigured()) showToast(err.message);
  }
}
async function refreshAll() {
  const button = $('#refreshButton');
  const menuButton = $('#menuRefreshButton');
  if (button) { button.classList.add('spinning'); button.disabled = true; }
  if (menuButton) menuButton.disabled = true;
  try {
    const result = await apiGet('dadosIniciais', {token:state.token, data:todayISO()});
    if (!result || !result.sucesso) throw new Error(result && result.erro || 'Falha ao atualizar.');
    state.initial = result; syncPlantaoReferenceDate(result.dataServidor || todayISO()); syncBirthdayReferenceDate(result.dataServidor || result.data || todayISO()); state.user = result.usuario; state.profile = null; state.profilePromise = null; renderAll();
    if (state.currentPage === 'schedule') await loadSchedule($('#scheduleDate').value || todayISO());
    if (state.currentPage === 'admin' && state.user.perfil === 'ADMIN') await loadAdminData();
    showToast('Informações atualizadas.');
  } catch (err) { showToast(err.message || 'Não foi possível atualizar as informações.'); }
  finally {
    if (button) { button.classList.remove('spinning'); button.disabled = false; }
    if (menuButton) menuButton.disabled = false;
  }
}
function renderAll() {
  const d = state.initial || {};
  $('#welcomeName').textContent = `Olá, ${(d.usuario && d.usuario.nome || 'colaborador').split(' ')[0]}!`;
  $('#welcomeMeta').textContent = [d.usuario && d.usuario.empresa, d.usuario && d.usuario.funcao, d.usuario && d.usuario.equipe].filter(Boolean).join(' · ') || 'Bem-vindo ao seu espaço de trabalho.';
  applyAvatar($('#welcomeAvatar'), d.usuario && d.usuario.nome, state.profile && state.profile.fotoDataUrl);
  updateMenuUser();
  $('#todayLabel').textContent = new Date().toLocaleDateString('pt-BR',{weekday:'long',day:'2-digit',month:'long'}).toUpperCase();
  $('#adminNav').classList.toggle('hidden', !d.admin);
  renderCarousel(d.campanhas || []);
  renderScheduleCards(d.programacoes || [], $('#homeSchedule'));
  renderHomeNoticesCarousel(d.comunicados || []);
  const currentBirthdayMonth = Number(state.birthdayMonth) || new Date().getMonth() + 1;
  renderBirthdays((d.aniversariantes || []).filter(b => Number(b.mes) === currentBirthdayMonth), $('#homeBirthdays'), true);
  renderBirthdayCalendar(d.aniversariantes || []);
  renderCampaignPage(d.campanhas || []);
  renderNotices(d.comunicados || [], $('#communicationsList'));
  renderProfile();
  renderMyBankHours(d.bancoHoras || null);
  renderPlantonistaArea(d.areaPlantonista || {});
}

function syncPlantaoReferenceDate(value) {
  const parts=String(value||todayISO()).split('-').map(Number);
  if(parts.length!==3||!parts[0]||!parts[1]||!parts[2]) return;
  state.plantaoMonth=new Date(parts[0],parts[1]-1,1,12);
  state.plantaoSelectedDate=`${parts[0]}-${String(parts[1]).padStart(2,'0')}-${String(parts[2]).padStart(2,'0')}`;
}
function shiftPlantaoMonth(delta) {
  const ref=state.plantaoMonth||new Date();
  state.plantaoMonth=new Date(ref.getFullYear(),ref.getMonth()+delta,1,12);
  renderPlantonistaArea((state.initial&&state.initial.areaPlantonista)||{});
}
function renderPlantonistaArea(data) {
  const calendar=$('#plantaoCalendarGrid'), title=$('#plantaoCalendarTitle'), detail=$('#plantaoDayDetails');
  if(!calendar||!title||!detail) return;
  const today=String((data&&data.dataServidor)||(state.initial&&state.initial.dataServidor)||todayISO());
  const all=Array.isArray(data.escalaGeral)?data.escalaGeral:[];
  const mine=Array.isArray(data.minhasEscalas)?data.minhasEscalas:[];
  const roster=Array.isArray(data.plantonistas)?data.plantonistas:[];
  const ref=state.plantaoMonth||new Date();
  const year=ref.getFullYear(), month=ref.getMonth();
  title.textContent=new Date(year,month,1,12).toLocaleDateString('pt-BR',{month:'long',year:'numeric'});
  const key=(y,m,d)=>`${y}-${String(m+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
  const byDate={}; all.forEach(x=>{(byDate[x.DATA]||(byDate[x.DATA]=[])).push(x);});
  const first=new Date(year,month,1,12), lastDay=new Date(year,month+1,0,12).getDate();
  const offset=first.getDay();
  const cells=[];
  ['DOM','SEG','TER','QUA','QUI','SEX','SÁB'].forEach(d=>cells.push(`<div class="plantao-weekday">${d}</div>`));
  for(let i=0;i<offset;i++) cells.push('<div class="plantao-day-empty"></div>');
  for(let day=1;day<=lastDay;day++) {
    const date=key(year,month,day), assignments=byDate[date]||[];
    const names=assignments.map(x=>String(x.NOME||'').split(' ')[0]).join(', ');
    const classes=['plantao-day'];
    if(assignments.length) classes.push('has-shift');
    if(date===today) classes.push('is-today');
    if(date===state.plantaoSelectedDate) classes.push('selected');
    if(assignments.some(x=>mine.some(m=>m.ID===x.ID))) classes.push('mine');
    cells.push(`<button type="button" class="${classes.join(' ')}" data-plantao-date="${date}"><strong>${day}</strong>${names?`<small>${esc(names)}</small>`:''}</button>`);
  }
  calendar.innerHTML=cells.join('');
  if(!state.plantaoSelectedDate || !state.plantaoSelectedDate.startsWith(`${year}-${String(month+1).padStart(2,'0')}`)) {
    const todayInMonth=today.startsWith(`${year}-${String(month+1).padStart(2,'0')}`);
    const firstShift=all.find(x=>x.DATA.startsWith(`${year}-${String(month+1).padStart(2,'0')}`));
    state.plantaoSelectedDate=todayInMonth?today:(firstShift?firstShift.DATA:key(year,month,1));
    $(`[data-plantao-date="${state.plantaoSelectedDate}"]`,calendar)?.classList.add('selected');
  }
  const selected=byDate[state.plantaoSelectedDate]||[];
  const mineCodes=new Set(mine.map(x=>x.CODIGO_COLABORADOR));
  if(selected.length) {
    detail.innerHTML=`<div class="plantao-selected-head"><span class="eyebrow">PLANTÃO DO DIA</span><strong>${formatDate(state.plantaoSelectedDate,{weekday:'long',day:'2-digit',month:'long',year:'numeric'})}</strong></div>`+
      selected.map(x=>`<article class="plantao-assignment-card ${mineCodes.has(x.CODIGO_COLABORADOR)?'mine':''}"><div class="plantao-assignment-avatar">${esc(currentUserInitials(x.NOME))}</div><div class="plantao-assignment-copy"><strong>${esc(x.NOME)}</strong><small>${mineCodes.has(x.CODIGO_COLABORADOR)?'Sua escala':'Plantonista responsável'}</small>${x.OBSERVACOES?`<p>${esc(x.OBSERVACOES)}</p>`:''}</div><span class="plantao-assignment-status">${x.DATA===today?'HOJE':(x.DATA<today?'REALIZADO':'ESCALADO')}</span></article>`).join('');
  } else {
    detail.innerHTML=`<div class="plantao-day-empty-detail"><strong>${formatDate(state.plantaoSelectedDate,{day:'2-digit',month:'long'})}</strong><span>Não há plantão cadastrado para esta data.</span></div>`;
  }
  const upcoming=$('#plantaoUpcomingList');
  if(upcoming) {
    const next=all.filter(x=>x.DATA>=today).slice(0,10);
    upcoming.innerHTML=next.length?next.map(x=>`<article class="plantao-upcoming-row ${mineCodes.has(x.CODIGO_COLABORADOR)?'mine':''}"><div class="plantao-upcoming-date"><strong>${formatDate(x.DATA,{day:'2-digit'})}</strong><small>${formatDate(x.DATA,{month:'short'})}</small></div><div><strong>${esc(x.NOME)}</strong><small>${x.CODIGO_COLABORADOR===((state.user||{}).codigo)?'Seu plantão':'Plantão 360'}</small></div><span>${x.DATA===today?'HOJE':'ESCALA'}</span></article>`).join(''):'<div class="empty-state">Nenhum plantão futuro cadastrado.</div>';
  }
  const rosterHost=$('#plantaoRosterInfo');
  if(rosterHost) rosterHost.innerHTML=roster.length?roster.map(p=>`<span class="plantao-roster-chip">${esc(p.NOME)}</span>`).join(''):'<span class="muted">Cadastro de plantonistas ainda não carregado.</span>';
  const mineSummary=$('#plantaoMineSummary');
  if(mineSummary) {
    const nextMine=mine.filter(x=>x.DATA>=today).sort((a,b)=>a.DATA.localeCompare(b.DATA))[0];
    mineSummary.innerHTML=nextMine?`<div class="plantao-next-card"><span class="eyebrow">SUA PRÓXIMA ESCALA</span><strong>${formatDate(nextMine.DATA,{weekday:'long',day:'2-digit',month:'long'})}</strong><b>${esc(nextMine.NOME)}</b></div>`:
      (data&&data.souPlantonista?'<div class="plantao-next-card"><strong>Você está no cadastro do Plantão 360.</strong><small>Não há um próximo dia escalado no momento.</small></div>':'<div class="plantao-next-card"><strong>Consulte a escala geral do Plantão 360.</strong><small>Seu nome não está na lista atual de plantonistas.</small></div>');
  }
}

function campaignImageSources(campaign) {
  const raw = String(campaign && campaign.IMAGEM_URL || '').trim();
  let primary = '';
  if (/^https:\/\//i.test(raw)) {
    primary = raw;
    try {
      const parsed = new URL(raw);
      const host = parsed.hostname.toLowerCase();
      if (host === 'drive.google.com' || host.endsWith('.drive.google.com') || host === 'docs.google.com') {
        const pathId = parsed.pathname.match(/\/file\/d\/([^/]+)/i);
        const fileId = (pathId && pathId[1]) || parsed.searchParams.get('id') || '';
        if (fileId) primary = `https://drive.google.com/thumbnail?id=${encodeURIComponent(fileId)}&sz=w2000`;
      }
    } catch (_) {}
  }
  const title = norm(campaign && campaign.TITULO || '');
  const fallback = title.includes('dezembro lilas') ? './campanhas/dezembro-lilas.webp' : '';
  return { primary, fallback };
}
function bindCampaignImage(img, campaign) {
  if (!img) return;
  const sources = campaignImageSources(campaign);
  const candidates = [...new Set([sources.primary, sources.fallback].filter(Boolean))];
  if (!candidates.length) return;
  let position = 0;
  img.referrerPolicy = 'no-referrer';
  img.addEventListener('error', () => {
    position += 1;
    if (position < candidates.length) {
      img.src = candidates[position];
    } else {
      img.hidden = true;
      const frame = img.closest('.campaign-poster-frame, .campaign-image-frame');
      if (frame) frame.classList.add('image-unavailable');
    }
  });
  img.src = candidates[0];
}
function renderCarousel(campaigns) {
  const host = $('#campaignCarousel'), dots = $('#campaignDots');
  clearInterval(state.carouselTimer);
  if (!campaigns.length) {
    host.innerHTML = '<div class="campaign-empty"><span>📣</span><strong>Campanhas e novidades</strong><small>As campanhas publicadas pela 360 aparecerão aqui.</small></div>';
    dots.innerHTML = ''; return;
  }
  state.carouselIndex = Math.min(state.carouselIndex, campaigns.length-1);
  function draw() {
    const c = campaigns[state.carouselIndex];
    const sources = campaignImageSources(c);
    const hasImage = Boolean(sources.primary || sources.fallback);
    const slide = document.createElement('div');
    slide.className = hasImage ? 'campaign-slide poster-mode home-campaign-poster-only' : 'campaign-slide';
    if (hasImage) {
      // Na home mostramos somente a arte. O texto completo fica na página Campanhas.
      slide.innerHTML = `<div class="campaign-count">${state.carouselIndex+1} / ${campaigns.length}</div><div class="campaign-poster-frame"><img class="campaign-poster" data-campaign-poster alt="${esc(c.TITULO || 'Campanha 360')}" loading="eager"></div>`;
      bindCampaignImage(slide.querySelector('[data-campaign-poster]'), c);
    } else {
      slide.innerHTML = `<div class="campaign-count">${state.carouselIndex+1} / ${campaigns.length}</div><div class="campaign-copy"><span class="tag">${esc(c.CATEGORIA || 'Campanha 360')}</span><h3>${esc(c.TITULO)}</h3><p>${esc(c.TEXTO || 'Confira esta ação da Grupo 360 Manutenção.')}</p></div>`;
    }
    slide.setAttribute('role','button');
    slide.setAttribute('tabindex','0');
    const openCampaignDetails = () => { markRead('CAMPANHA', c.ID); goPage('campaigns'); };
    slide.addEventListener('click', openCampaignDetails);
    slide.addEventListener('keydown', event => { if(event.key==='Enter'||event.key===' '){event.preventDefault();openCampaignDetails();} });
    host.replaceChildren(slide);
    dots.innerHTML = campaigns.map((_,i)=>`<button class="carousel-dot ${i===state.carouselIndex?'active':''}" data-dot="${i}" aria-label="Campanha ${i+1}"></button>`).join('');
  }
  draw();
  dots.onclick = event => {
    const btn = event.target.closest('[data-dot]');
    if (!btn) return;
    state.carouselIndex = Number(btn.dataset.dot); draw(); restart();
  };
  function restart() {
    clearInterval(state.carouselTimer);
    if (campaigns.length > 1) state.carouselTimer = setInterval(() => { state.carouselIndex=(state.carouselIndex+1)%campaigns.length; draw(); }, 6000);
  }
  restart();
}

function renderScheduleCards(programs, host) {
  if (!programs || !programs.length) {
    host.innerHTML = '<div class="empty-state">Nenhuma programação publicada para esta data.</div>'; return;
  }
  host.innerHTML = programs.map(p => scheduleCardHtml(p)).join('') + scheduleReminderHtml();
}
function scheduleCardHtml(p) {
  const list = Array.isArray(p.DESTINOS) ? p.DESTINOS : [];
  const destinations = list.map((d,index) => {
    const local = typeof d === 'string' ? d : (d.local || d.LOCAL || '');
    const details = typeof d === 'string' ? '' : (d.detalhes || d.DETALHES || '');
    // Compatibility: a legacy team-level URL is only safe to reuse when
    // that programming has exactly one destination. Never duplicate it.
    const taskUrl = typeof d === 'object' && (d.auvoUrl || d.AUVO_URL || d.linkAuvo || d.LINK_AUVO)
      ? (d.auvoUrl || d.AUVO_URL || d.linkAuvo || d.LINK_AUVO)
      : (list.length === 1 ? p.AUVO_URL : '');
    const validUrl = /^https:\/\//i.test(String(taskUrl || '')) ? String(taskUrl) : '';
    return `<li class="destination-item">
      <div class="destination-copy"><strong>${esc(local)}</strong>${details?`<span class="destination-detail">${esc(details)}</span>`:''}</div>
      ${validUrl ? `<button type="button" class="auvo-button destination-auvo-button" data-auvo="${esc(validUrl)}">🔗 Link AUVO</button>` : '<span class="destination-no-link">Link AUVO não informado</span>'}
    </li>`;
  }).join('');
  return `<article class="team-card ${p.minhaEquipe?'mine':''}">
    <div class="team-card-head"><div><div class="team-name">${esc(p.EQUIPE || 'Equipe')}</div><div class="team-meta"><span class="meta-pill">👥 ${esc(p.COLABORADORES || p.EQUIPE || 'Equipe')}</span><span class="meta-pill">🚙 ${esc(p.VEICULO || 'Veículo não informado')}</span></div></div>${p.minhaEquipe?'<span class="mine-badge">MINHA EQUIPE</span>':''}</div>
    <ul class="destination-list">${destinations}</ul>
    ${p.OBSERVACOES?`<div class="team-observation">📝 ${esc(p.OBSERVACOES)}</div>`:''}
  </article>`;
}
function scheduleReminderHtml() {
  return `<aside class="schedule-reminder"><strong>📲 Não esqueça de consultar suas tarefas no AUVO!</strong><p>Registre o check-in ao iniciar cada atendimento e o check-out ao finalizar. Mantenha suas atividades atualizadas no aplicativo AUVO.</p></aside>`;
}

function renderNotices(items, host) {
  if (!items || !items.length) { host.innerHTML='<div class="empty-state">Nenhum comunicado disponível.</div>'; return; }
  host.innerHTML = items.map(n=>`<article class="notice-card"><div class="notice-icon">${noticeIcon(n.CATEGORIA)}</div><div class="notice-copy"><h3>${esc(n.TITULO)}</h3><p>${esc(n.TEXTO)}</p><div class="notice-meta">${esc(n.CATEGORIA || 'Comunicado')} · publicado em ${formatDate(n.DATA_INICIO)}</div></div><button class="notice-read" data-read="${esc(n.ID)}" aria-label="Confirmar leitura">✓</button></article>`).join('');
}
function renderHomeNoticesCarousel(items) {
  state.homeNoticeItems = Array.isArray(items) ? items.slice() : [];
  state.homeNoticeIndex = Math.min(state.homeNoticeIndex, Math.max(0, state.homeNoticeItems.length - 1));
  clearInterval(state.noticeCarouselTimer);
  drawHomeNotice();
  if (state.homeNoticeItems.length > 1) {
    state.noticeCarouselTimer = setInterval(() => {
      state.homeNoticeIndex = (state.homeNoticeIndex + 1) % state.homeNoticeItems.length;
      drawHomeNotice();
    }, 7000);
  }
}
function drawHomeNotice() {
  const host = $('#homeCommunications');
  if (!host) return;
  const items = state.homeNoticeItems;
  if (!items.length) {
    host.innerHTML = '<div class="empty-state">Nenhum informativo disponível.</div>';
    return;
  }
  const n = items[state.homeNoticeIndex] || items[0];
  const controls = items.length > 1 ? `
    <div class="home-notice-controls" aria-label="Navegação dos informativos">
      <button type="button" data-home-notice-step="-1" aria-label="Informativo anterior">‹</button>
      <span>${state.homeNoticeIndex + 1} de ${items.length}</span>
      <button type="button" data-home-notice-step="1" aria-label="Próximo informativo">›</button>
    </div>` : '';
  host.innerHTML = `
    <article class="notice-card home-notice-card">
      <div class="notice-icon">${noticeIcon(n.CATEGORIA)}</div>
      <div class="notice-copy">
        <h3>${esc(n.TITULO)}</h3>
        <p>${esc(n.TEXTO)}</p>
        <div class="notice-meta">${esc(n.CATEGORIA || 'Comunicado')} · publicado em ${formatDate(n.DATA_INICIO)}</div>
        <button type="button" class="home-notice-open" data-home-notice-open>Ver comunicado completo</button>
      </div>
      <button class="notice-read" data-read="${esc(n.ID)}" aria-label="Confirmar leitura">✓</button>
    </article>
    ${controls}`;
}
function moveHomeNotice(step) {
  const total = state.homeNoticeItems.length;
  if (total < 2) return;
  state.homeNoticeIndex = (state.homeNoticeIndex + step + total) % total;
  drawHomeNotice();
  clearInterval(state.noticeCarouselTimer);
  state.noticeCarouselTimer = setInterval(() => {
    state.homeNoticeIndex = (state.homeNoticeIndex + 1) % total;
    drawHomeNotice();
  }, 7000);
}
function noticeIcon(category) {
  const c=norm(category);
  if (c.includes('trein')) return '🎓';
  if (c.includes('proced')) return '📋';
  if (c.includes('reun')) return '👥';
  if (c.includes('inform')) return 'ℹ️';
  return '📢';
}
function renderCampaignPage(items) {
  const host=$('#campaignsList');
  if(!items || !items.length){host.innerHTML='<div class="empty-state">Nenhuma campanha ativa neste momento.</div>';return;}
  // A arte/banner fica exclusivamente na home. Aqui mostramos o conteúdo completo.
  host.innerHTML=items.map(c=>{
    return `<article class="campaign-card campaign-text-card"><div class="campaign-body"><span class="campaign-detail-label">CAMPANHA 360</span><h3>${esc(c.TITULO)}</h3><p>${esc(c.TEXTO)}</p><div class="campaign-period">Válida de ${formatDate(c.DATA_INICIO)} até ${formatDate(c.DATA_FIM)}</div>${c.LINK_URL&&/^https:\/\//i.test(c.LINK_URL)?`<p><a href="${esc(c.LINK_URL)}" target="_blank" rel="noopener">Saiba mais ↗</a></p>`:''}</div></article>`;
  }).join('');
}

function renderBirthdays(items, host, compact) {
  if (!host) return;
  if (!items || !items.length) { host.innerHTML='<div class="empty-state">Nenhum aniversário cadastrado para este mês.</div>'; return; }
  host.innerHTML=items.map(b=>{
    const monthLabel=new Date(2000,Number(b.mes)-1,1).toLocaleDateString('pt-BR',{month:'short'}).replace('.','').toUpperCase();
    return `<article class="birthday-chip ${b.hoje?'is-today':''}"><span class="birthday-date"><small>${monthLabel}</small><strong>${String(b.dia).padStart(2,'0')}</strong></span><div class="birthday-chip-copy"><span class="birthday-chip-label">${b.hoje?'É HOJE!':'ANIVERSÁRIO'}</span><strong>${esc(shortPersonName(b.nome))}</strong><small>${esc(b.equipe || 'Grupo 360')}</small></div><span class="birthday-chip-cake" aria-hidden="true">${b.hoje?'🎉':'🎂'}</span></article>`;
  }).join('');
}
function shortPersonName(name) {
  const parts=String(name||'').trim().split(/\s+/).filter(Boolean);
  if(parts.length<=2) return parts.join(' ');
  return parts.slice(0,2).join(' ');
}
function birthdayInitials(name) {
  return String(name||'360').split(/\s+/).filter(Boolean).slice(0,2).map(p=>p[0]).join('').toUpperCase();
}
function renderBirthdayCalendar(items) {
  const calendar=$('#birthdayCalendar'), monthTitle=$('#birthdayMonthTitle'), countLabel=$('#birthdayMonthCount'), people=$('#birthdayPeopleList'), subtitle=$('#birthdaySelectedSubtitle');
  if(!calendar||!monthTitle||!people) return;
  const month=Number(state.birthdayMonth)||new Date().getMonth()+1;
  const year=Number(state.birthdayYear)||new Date().getFullYear();
  const monthName=new Date(year,month-1,1).toLocaleDateString('pt-BR',{month:'long'});
  const monthBirthdays=(items||[]).filter(b=>Number(b.mes)===month).sort((a,b)=>Number(a.dia)-Number(b.dia)||String(a.nome).localeCompare(String(b.nome),'pt-BR'));
  monthTitle.textContent=monthName.charAt(0).toUpperCase()+monthName.slice(1)+' '+year;
  countLabel.textContent=`${monthBirthdays.length} ${monthBirthdays.length===1?'aniversariante':'aniversariantes'}`;
  const weekdayNames=['DOM','SEG','TER','QUA','QUI','SEX','SÁB'];
  const firstWeekday=new Date(year,month-1,1).getDay();
  const daysInMonth=new Date(year,month,0).getDate();
  const birthdaysByDay={};
  monthBirthdays.forEach(b=>{const day=Number(b.dia);(birthdaysByDay[day]||(birthdaysByDay[day]=[])).push(b);});
  const todayParts=String(state.birthdayReferenceDate||todayISO()).split('-').map(Number);
  const today=new Date(todayParts[0],todayParts[1]-1,todayParts[2],12);
  const isCurrentMonth=today.getFullYear()===year && today.getMonth()+1===month;
  let cells=weekdayNames.map(day=>`<div class="birthday-weekday">${day}</div>`).join('');
  for(let i=0;i<firstWeekday;i++) cells+='<div class="birthday-calendar-blank" aria-hidden="true"></div>';
  for(let day=1;day<=daysInMonth;day++) {
    const has=(birthdaysByDay[day]||[]).length>0;
    const isToday=isCurrentMonth&&today.getDate()===day;
    const selected=Number(state.birthdaySelectedDay)===day;
    cells+=`<button type="button" class="birthday-calendar-day ${has?'has-birthday':''} ${isToday?'is-today':''} ${selected?'is-selected':''}" data-birthday-day="${day}" aria-label="${day} de ${monthName}${has?`, ${birthdaysByDay[day].length} aniversariante(s)`:''}"><span>${day}</span>${has?`<i>${birthdaysByDay[day].length}</i>`:'<em></em>'}</button>`;
  }
  calendar.innerHTML=cells;
  const selected=Number(state.birthdaySelectedDay);
  const displayed=selected?monthBirthdays.filter(b=>Number(b.dia)===selected):monthBirthdays;
  const title=selected?`Aniversariantes do dia ${String(selected).padStart(2,'0')}/${String(month).padStart(2,'0')}`:'Aniversariantes deste mês';
  subtitle.textContent=selected?`${displayed.length} ${displayed.length===1?'pessoa faz aniversário':'pessoas fazem aniversário'} nesta data`:'Toque em um dia marcado para filtrar os aniversariantes.';
  const peopleTitle=$('#birthdayPeopleTitle');
  if(peopleTitle) peopleTitle.textContent=selected?`Aniversariantes em ${String(selected).padStart(2,'0')}/${String(month).padStart(2,'0')}`:'Aniversariantes deste mês';
  const clearButton=$('#clearBirthdayFilter');
  if(clearButton) clearButton.classList.toggle('hidden',!selected);
  if(!displayed.length) {
    people.innerHTML=selected?'<div class="empty-state">Ninguém faz aniversário nesta data. Escolha outro dia marcado no calendário.</div>':'<div class="empty-state">Não há aniversários cadastrados neste mês. As datas aparecem aqui quando forem preenchidas no cadastro do colaborador.</div>';
    return;
  }
  const todayDay=isCurrentMonth?today.getDate():-1;
  const next=month===today.getMonth()+1&&year===today.getFullYear()?monthBirthdays.find(b=>Number(b.dia)>=todayDay):null;
  people.innerHTML=displayed.map(b=>{
    const isToday=isCurrentMonth&&Number(b.dia)===today.getDate();
    const isNext=!!next&&next===b&&!isToday;
    const badge=isToday?'<span class="birthday-today">É HOJE! 🎉</span>':isNext?'<span class="birthday-upcoming">PRÓXIMO 🎂</span>':'';
    return `<article class="birthday-profile-card ${isToday?'birthday-profile-today':''}"><div class="birthday-profile-avatar">${esc(birthdayInitials(b.nome))}</div><div class="birthday-profile-info"><strong>${esc(b.nome)}</strong><small>${esc(b.equipe||'Grupo 360')}</small><span>🎂 ${String(b.dia).padStart(2,'0')}/${String(b.mes).padStart(2,'0')}</span></div>${badge}</article>`;
  }).join('');
}
function shiftBirthdayMonth(delta) {
  const date=new Date(state.birthdayYear,state.birthdayMonth-1+delta,1);
  state.birthdayMonth=date.getMonth()+1;
  state.birthdayYear=date.getFullYear();
  state.birthdaySelectedDay=null;
  renderBirthdayCalendar((state.initial&&state.initial.aniversariantes)||[]);
}
function renderMyBankHours(bank) {
  const section=$('#homeBankHoursSection');
  const value=$('#myBankHoursValue'), status=$('#myBankHoursStatus'), updated=$('#myBankHoursUpdated');
  section.classList.remove('is-positive','is-negative','is-zero','is-pending');
  if(!bank||!bank.encontrado) {
    section.classList.add('is-pending');
    value.textContent='—'; value.className='bank-hours-value';
    status.className='bank-hours-status-badge pending';
    status.textContent='AGUARDANDO ATUALIZAÇÃO';
    updated.textContent='Fonte: Velti · Aguardando relatório atualizado.';
    return;
  }
  const minutes=Number(bank.saldoMinutos)||0;
  const stateClass=minutes>0?'positive':minutes<0?'negative':'zero';
  section.classList.add(`is-${stateClass}`);
  value.textContent=bank.saldoFormatado||'00:00';
  value.className=`bank-hours-value ${stateClass}`;
  status.className=`bank-hours-status-badge ${stateClass}`;
  status.textContent=minutes>0?'✅ HORAS POSITIVAS':minutes<0?'⚠️ HORAS A COMPENSAR':'✓ SALDO ZERADO';
  updated.textContent=`Saldo do Velti com referência em ${formatDate(bank.dataReferencia)}${bank.atualizadoEm?' · atualizado no app em '+bank.atualizadoEm:''}.`;
}

async function renderProfile() {
  if (!state.user) return;
  if (state.profile) { renderProfileContent(); return; }
  $('#profileCard').innerHTML='<div class="loading-card">Carregando seus dados...</div>';
  if (!state.profilePromise) {
    state.profilePromise = apiPost({acao:'obterMeuPerfil',token:state.token});
  }
  try {
    const result=await state.profilePromise;
    if (!result || !result.sucesso || !result.perfil) throw new Error(result && result.erro || 'Não foi possível carregar seu perfil.');
    state.profile=result.perfil;
    state.user={...state.user,email:result.perfil.email||'',dataNascimento:result.perfil.dataNascimento||''};
    if (state.initial && state.initial.usuario) state.initial.usuario={...state.initial.usuario,email:state.user.email,dataNascimento:state.user.dataNascimento};
    updateMenuUser();
    applyAvatar($('#welcomeAvatar'),state.user.nome,state.profile.fotoDataUrl);
    renderProfileContent();
  } catch(err) {
    state.profilePromise=null;
    $('#profileCard').innerHTML=`<div class="empty-state">${esc(err.message||'Não foi possível carregar seus dados.')}<br><button class="btn btn-secondary profile-retry" type="button" id="retryProfileButton">Tentar novamente</button></div>`;
    const retry=$('#retryProfileButton'); if(retry) retry.addEventListener('click',()=>{state.profilePromise=null;renderProfile();});
  }
}

function renderProfileContent() {
  const u=state.user||{}, p=state.profile||{};
  const avatar=p.fotoDataUrl?`<img src="${p.fotoDataUrl}" alt="Foto de ${esc(u.nome)}">`:esc(currentUserInitials(u.nome));
  $('#profileCard').innerHTML=`
    <div class="profile-head">
      <div class="profile-avatar ${p.fotoDataUrl?'has-photo':''}">${avatar}</div>
      <div><h2>${esc(u.nome)}</h2><p>${esc(u.funcao||'Colaborador')} · ${esc(u.perfil==='ADMIN'?'Administração':'Grupo 360')}</p></div>
    </div>
    <div class="profile-grid">
      <div class="profile-field"><small>Código</small><strong>${esc(p.codigo||u.codigo)}</strong></div>
      <div class="profile-field"><small>Empresa</small><strong>${esc(p.empresa||u.empresa||'Não informada')}</strong></div>
      <div class="profile-field"><small>Equipe</small><strong>${esc(p.equipe||u.equipe||'Não vinculada')}</strong></div>
      <div class="profile-field"><small>Data de admissão</small><strong>${formatDate(p.dataAdmissao||u.dataAdmissao)}</strong></div>
      <div class="profile-field"><small>E-mail</small><strong>${esc(p.email||'Não informado')}</strong></div>
      <div class="profile-field"><small>Data de nascimento</small><strong>${formatDate(p.dataNascimento)}</strong></div>
      <div class="profile-field"><small>Telefone</small><strong>${esc(p.telefone?formatPhoneInput(p.telefone):'Não informado')}</strong></div>
      <div class="profile-field"><small>CPF</small><strong>${esc(p.cpf||'Não informado')}</strong></div>
      <div class="profile-field"><small>Tipo sanguíneo</small><strong>${esc(p.tipoSanguineo||'Não informado')}</strong></div>
    </div>`;
  const form=$('#profileEditForm');
  if(form) {
    form.querySelector('[name="dataNascimento"]').value=p.dataNascimento||'';
    form.querySelector('[name="email"]').value=p.email||'';
    form.querySelector('[name="telefone"]').value=formatPhoneInput(p.telefone||'');
    form.querySelector('[name="cpf"]').value=formatCpfInput(p.cpf||'');
    form.querySelector('[name="tipoSanguineo"]').value=p.tipoSanguineo||'';
  }
  state.selectedProfilePhoto=''; state.removeProfilePhoto=false;
  const photoInput=$('#profilePhotoInput'); if(photoInput) photoInput.value='';
  renderProfilePhotoPreview();
  applyAvatar($('#welcomeAvatar'),u.nome,p.fotoDataUrl);
  applyAvatar($('#menuAvatar'),u.nome,p.fotoDataUrl);
}

function formatCpfInput(value) {
  const d=String(value||'').replace(/\D/g,'').slice(0,11);
  return d.replace(/^(\d{3})(\d)/,'$1.$2').replace(/^(\d{3}\.\d{3})(\d)/,'$1.$2').replace(/^(\d{3}\.\d{3}\.\d{3})(\d{1,2})$/,'$1-$2');
}
function formatPhoneInput(value) {
  const d=String(value||'').replace(/\D/g,'').slice(0,13);
  if(d.length<=2)return d;
  if(d.length<=6)return `(${d.slice(0,2)}) ${d.slice(2)}`;
  if(d.length<=10)return `(${d.slice(0,2)}) ${d.slice(2,d.length-4)}-${d.slice(-4)}`;
  return `(${d.slice(0,2)}) ${d.slice(2,d.length-4)}-${d.slice(-4)}`;
}
function renderProfilePhotoPreview() {
  const el=$('#profilePhotoPreview'); if(!el)return;
  const photo=state.selectedProfilePhoto || (!state.removeProfilePhoto && state.profile && state.profile.fotoDataUrl) || '';
  if(photo) { el.innerHTML=`<img src="${photo}" alt="Prévia da foto do perfil">`; el.classList.add('has-photo'); }
  else { el.textContent=currentUserInitials(state.user && state.user.nome); el.classList.remove('has-photo'); }
}

async function compressProfilePhoto(file) {
  if(!file || !file.type || !file.type.startsWith('image/')) throw new Error('Selecione um arquivo de imagem.');
  if(file.size>8*1024*1024) throw new Error('A foto deve ter no máximo 8 MB antes da compressão.');
  const source=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(new Error('Não foi possível ler a imagem.'));reader.readAsDataURL(file);});
  const img=await new Promise((resolve,reject)=>{const image=new Image();image.onload=()=>resolve(image);image.onerror=()=>reject(new Error('A imagem não pôde ser aberta.'));image.src=source;});
  const side=Math.min(img.naturalWidth,img.naturalHeight),sx=(img.naturalWidth-side)/2,sy=(img.naturalHeight-side)/2;
  const canvas=document.createElement('canvas'); canvas.width=512; canvas.height=512;
  const ctx=canvas.getContext('2d'); ctx.fillStyle='#ffffff'; ctx.fillRect(0,0,512,512); ctx.drawImage(img,sx,sy,side,side,0,0,512,512);
  return canvas.toDataURL('image/jpeg',0.78);
}


async function loadSchedule(date) {
  const host=$('#scheduleList');
  host.innerHTML='<div class="loading-card">Carregando programação...</div>';
  try {
    const result=await apiGet('listarProgramacao',{token:state.token,data:date});
    if(!result.sucesso)throw new Error(result.erro||'Não foi possível consultar a programação.');
    let items=result.programacoes||[];
    if(state.scheduleScope==='mine')items=items.filter(p=>p.minhaEquipe);
    if(items.length)host.innerHTML=items.map(scheduleCardHtml).join('') + scheduleReminderHtml();
    else host.innerHTML='<div class="empty-state">Nenhuma programação encontrada para esta data e filtro.</div>';
  } catch(err) { host.innerHTML=`<div class="empty-state">${esc(err.message)}</div>`; }
}
async function markRead(type,id) {
  if(!id||!state.token)return;
  try { await apiPost({acao:'marcarLeitura',token:state.token,tipo,id}); } catch (_) {}
}

/************************ ADMINISTRAÇÃO ************************/
async function loadAdminData() {
  if(!state.user||state.user.perfil!=='ADMIN')return;
  const date=$('#adminScheduleDate').value||todayISO();
  try {
    const data=await apiGet('dadosAdmin',{token:state.token,data:date});
    if(!data.sucesso)throw new Error(data.erro||'Não foi possível carregar o painel.');
    state.admin=data;
    renderAdmin();
  } catch(err) { showToast(err.message); }
}
function renderAdmin() {
  const a=state.admin||{};
  $('#teamOptions').innerHTML=(a.equipes||[]).map(x=>`<option value="${esc(x.NOME)}"></option>`).join('');
  const peopleOptions=(a.usuarios||[]).filter(x=>x.perfil!=='ADMIN'&&x.ativo).map(x=>`<option value="${esc(x.codigo)}">${esc(x.nome)}</option>`).join('');
  $('#communicationPerson').innerHTML='<option value="">Selecione</option>'+peopleOptions;
  renderAdminSchedule(a.programacoes||[]);
  renderAdminCampaigns(a.campanhas||[]);
  renderAdminCommunications(a.comunicados||[]);
  renderAdminPeople(a.usuarios||[]);
  renderAdminFleet(a.equipes||[],a.veiculos||[]);
  renderAdminReads(a.leiturasDetalhadas||[],a.campanhas||[],a.comunicados||[]);
  renderAdminBankHours(a.bancoHoras||[],a.bancoHorasResumo||{});
  renderAdminPlantoes(a.plantonistas||[],a.escalaPlantoes||[]);
  const bankPeople=$('#bankPersonSelect');
  if(bankPeople) bankPeople.innerHTML='<option value="">Selecione</option>'+(a.usuarios||[]).filter(x=>x.ativo).map(x=>`<option value="${esc(x.codigo)}">${esc(x.nome)}</option>`).join('');
}

function renderAdminSchedule(programs) {
  const host=$('#adminCurrentSchedule');
  if(!programs.length)host.innerHTML='<div class="empty-state">Nenhuma equipe publicada para esta data.</div>';
  else host.innerHTML=programs.map(p=>`<div class="admin-record"><div><strong>${esc(p.EQUIPE)} · ${esc(p.VEICULO||'Sem veículo')}</strong><small>${esc(p.COLABORADORES)}<br>${(p.DESTINOS||[]).map(d=>esc(d.local)).join(' · ')}</small></div><div class="record-actions"><button data-edit-schedule="${esc(p.ID)}">Editar no formulário</button><button class="danger" data-delete-schedule="${esc(p.ID)}">Excluir</button></div></div>`).join('');
  const editor=$('#scheduleEditor'); editor.innerHTML='';
  if(programs.length) programs.forEach(p=>addScheduleEditorCard(p));
  else addScheduleEditorCard();
}
function addScheduleEditorCard(data={}) {
  const host=$('#scheduleEditor'), card=document.createElement('div');
  card.className='schedule-edit-card';
  card.dataset.scheduleId = data.ID || '';
  card.innerHTML=`<div class="schedule-edit-head"><strong>Equipe / programação</strong><button type="button" class="remove-team">Remover equipe</button></div>
    <input type="hidden" data-field="id" value="${esc(data.ID||'')}">
    <div class="schedule-edit-grid">
      <label>Equipe / grupo<input data-field="equipe" list="teamOptions" value="${esc(data.EQUIPE||'')}" placeholder="Ex.: Equipe 1 ou Grupo A" required><small class="field-hint">Use um identificador do grupo. Não coloque os nomes dos funcionários neste campo.</small></label>
      <label>Veículo<input data-field="veiculo" list="vehicleOptions" value="${esc(data.VEICULO||'')}" placeholder="Ex.: Mobi, Strada LRG ou EcoSport"></label>
      <label class="wide">Colaboradores (nomes ou apelidos)<input data-field="colaboradores" value="${esc(data.COLABORADORES||'')}" placeholder="Ex.: Betinho / Dudu ou Bigode / Fabio"><small class="field-hint">Informe os nomes ou apelidos cadastrados na planilha, separados por /.</small></label>
      <div class="wide destination-editor-wrap"><div class="destination-editor-title"><strong>Locais / tarefas e links do AUVO</strong><small>Cadastre um destino por linha. Cada tarefa pode ter um link próprio.</small></div><div class="destination-editor" data-destinations-editor></div><button type="button" class="btn btn-secondary add-destination">+ Adicionar local / tarefa</button></div>
      <label class="wide">Observações gerais<textarea data-field="observacoes" placeholder="Orientações para a equipe">${esc(data.OBSERVACOES||'')}</textarea></label>
    </div>`;
  const editor=card.querySelector('[data-destinations-editor]');
  const initial=Array.isArray(data.DESTINOS)?data.DESTINOS:[];
  if(initial.length) initial.forEach(d=>addDestinationEditorRow(editor,d));
  else addDestinationEditorRow(editor,{});
  card.querySelector('.add-destination').addEventListener('click',()=>addDestinationEditorRow(editor,{}));
  card.querySelector('.remove-team').addEventListener('click',()=>{card.remove(); if(!host.children.length)addScheduleEditorCard();});
  host.appendChild(card);
  return card;
}
function addDestinationEditorRow(host,destination={}) {
  const row=document.createElement('div');
  row.className='destination-edit-row';
  const local=typeof destination==='string'?destination:(destination.local||destination.LOCAL||'');
  const details=typeof destination==='string'?'':(destination.detalhes||destination.DETALHES||'');
  const url=typeof destination==='string'?'':(destination.auvoUrl||destination.AUVO_URL||destination.linkAuvo||destination.LINK_AUVO||'');
  row.innerHTML=`<div class="destination-edit-fields">
    <label>Local / tarefa<input data-dest-field="local" value="${esc(local)}" placeholder="Ex.: Lockeybox Immo" required></label>
    <label>Detalhe / atividade<input data-dest-field="detalhes" value="${esc(details)}" placeholder="Ex.: vistoria, OS 4718"></label>
    <label class="wide">Link desta tarefa no AUVO<input data-dest-field="auvoUrl" type="url" value="${esc(url)}" placeholder="Cole aqui o link específico desta tarefa"></label>
  </div><button type="button" class="remove-destination" aria-label="Remover local">✕</button>`;
  row.querySelector('.remove-destination').addEventListener('click',()=>row.remove());
  host.appendChild(row);
  return row;
}
function collectScheduleEditor() {
  return $$('.schedule-edit-card').map(card=>{
    const read=field=>card.querySelector(`[data-field="${field}"]`)?.value.trim()||'';
    const destinos=$$('.destination-edit-row',card).map(row=>{
      const readDest=field=>row.querySelector(`[data-dest-field="${field}"]`)?.value.trim()||'';
      return {local:readDest('local'),detalhes:readDest('detalhes'),auvoUrl:readDest('auvoUrl')};
    }).filter(d=>d.local);
    return {id:read('id'),equipe:read('equipe'),veiculo:read('veiculo'),colaboradores:read('colaboradores'),destinos,observacoes:read('observacoes')};
  }).filter(x=>x.equipe);
}

async function publishSchedule() {
  const date=$('#adminScheduleDate').value,items=collectScheduleEditor();
  if(!date){showToast('Selecione a data da programação.');return;}
  if(!items.length){showToast('Adicione pelo menos uma equipe.');return;}
  const invalid=items.find(x=>!x.destinos.length);
  if(invalid){showToast(`Inclua pelo menos um destino para ${invalid.equipe}.`);return;}
  const badLink=items.flatMap(x=>x.destinos.map(d=>({team:x.equipe,d}))).find(x=>x.d.auvoUrl && !/^https:\/\//i.test(x.d.auvoUrl));
  if(badLink){showToast(`O link AUVO de ${badLink.d.local} precisa começar com https://.`);return;}
  try {
    const result=await apiPost({acao:'salvarProgramacoesLote',token:state.token,data:date,itens:items});
    if(!result.sucesso)throw new Error(result.erro||'Falha ao publicar.');
    showToast(result.mensagem||'Programação publicada.'); await loadAdminData();
  } catch(err){showToast(err.message);}
}
function renderAdminCampaigns(items) {
  const host=$('#adminCampaignList');
  host.innerHTML=items.length?items.map(c=>`<div class="admin-record"><div><strong>${esc(c.TITULO)}</strong><small>${formatDate(c.DATA_INICIO)} até ${formatDate(c.DATA_FIM)} · Ordem ${c.ORDEM} · ${c.ATIVO==='SIM'?'Ativa':'Inativa'}</small></div><div class="record-actions"><button data-edit-campaign="${esc(c.ID)}">Editar</button><button class="danger" data-delete-campaign="${esc(c.ID)}">Excluir</button></div></div>`).join(''):'<div class="empty-state">Nenhuma campanha cadastrada.</div>';
}
function renderAdminCommunications(items) {
  const host=$('#adminCommunicationList');
  host.innerHTML=items.length?items.map(c=>`<div class="admin-record"><div><strong>${esc(c.TITULO)}</strong><small>${esc(c.CATEGORIA)} · ${esc(c.PUBLICO)} · ${formatDate(c.DATA_INICIO)} a ${formatDate(c.DATA_FIM)}</small></div><div class="record-actions"><button data-edit-communication="${esc(c.ID)}">Editar</button><button class="danger" data-delete-communication="${esc(c.ID)}">Excluir</button></div></div>`).join(''):'<div class="empty-state">Nenhum comunicado cadastrado.</div>';
}
function renderAdminPeople(items) {
  const host=$('#adminPeopleList');
  host.innerHTML=items.length?items.map(p=>`<div class="admin-record"><div><strong>${esc(p.nome)}</strong><small>${esc(p.empresa||'Empresa não informada')} · ${esc(p.codigo)} · ${esc(p.funcao||'Função não informada')} · ${esc(p.perfil)} · ${esc(p.aniversario?'Aniversário '+p.aniversario:'Aniversário não informado')} · ${esc(p.dataAdmissao?formatDate(p.dataAdmissao):'Admissão não informada')} · ${p.ativo?'Ativo':'Inativo'}</small></div><div class="record-actions"><button data-edit-person="${esc(p.id)}">Editar</button><button class="${p.ativo?'danger':''}" data-toggle-person="${esc(p.id)}" data-active="${p.ativo?'SIM':'NAO'}">${p.ativo?'Desativar':'Ativar'}</button></div></div>`).join(''):'<div class="empty-state">Nenhum colaborador cadastrado.</div>';
}

function renderAdminBankHours(items, summary) {
  $('#bankPositiveTotal').textContent=summary.horasPositivas||'+00:00';
  $('#bankDebtTotal').textContent=summary.horasDevidas||'00:00';
  $('#bankUpdatedCount').textContent=String(summary.colaboradoresComSaldo||0);
  $('#bankMissingCount').textContent=`${summary.semAtualizacao||0} sem saldo atualizado`;
  const host=$('#adminBankHourList');
  if(!items.length) { host.innerHTML='<div class="empty-state">Ainda não há saldos importados do Velti.</div>'; return; }
  host.innerHTML=items.map(x=>{
    const mins=Number(x.SALDO_MINUTOS)||0;
    const cls=mins>0?'positive':mins<0?'negative':'zero';
    const label=mins>0?'POSITIVO':mins<0?'HORAS DEVIDAS':'ZERADO';
    return `<div class="admin-record bank-hour-record"><div><strong>${esc(x.NOME)}</strong><small>Código ${esc(x.CODIGO_COLABORADOR)} · Referência ${formatDate(x.DATA_REFERENCIA)} · Atualizado ${esc(x.ATUALIZADO_EM||'—')}</small><span class="bank-hour-chip ${cls}">${esc(x.SALDO_FORMATADO)} · ${label}</span></div><div class="record-actions"><button data-edit-bank-hour="${esc(x.CODIGO_COLABORADOR)}">Editar</button><button class="danger" data-delete-bank-hour="${esc(x.CODIGO_COLABORADOR)}">Excluir</button></div></div>`;
  }).join('');
}

function parseBankHoursBulk(text) {
  const people=(state.admin&&state.admin.usuarios)||[];
  const lines=String(text||'').split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
  const out=[];
  lines.forEach(line=>{
    const delimiter=line.includes('\t')?'\t':line.includes(';')?';':line.includes('|')?'|':',';
    const cols=line.split(delimiter).map(x=>x.trim().replace(/^"|"$/g,''));
    if(!cols.length) return;
    if(cols.some(c=>/^(nome|funcionario|funcionário|colaborador|codigo|código|matricula|matrícula)$/i.test(c))) return;
    const timeIndexes=[];
    cols.forEach((c,i)=>{if(/^[+-]?\d{1,4}:\d{2}$/.test(c))timeIndexes.push(i);});
    if(!timeIndexes.length) return;
    const saldo=cols[timeIndexes[timeIndexes.length-1]]; // Último campo de hora = Saldo Atual no relatório sintético Velti.
    const candidates=cols.filter((c,i)=>c && !timeIndexes.includes(i));
    let identificador='';
    for(const c of candidates){
      const matched=people.find(p=>norm(p.codigo)===norm(c)||norm(p.nome)===norm(c));
      if(matched){identificador=matched.codigo;break;}
    }
    if(!identificador) identificador=candidates[0]||'';
    if(identificador) out.push({identificador,saldo});
  });
  return out;
}

function renderAdminPlantoes(plantonistas,escala) {
  const select=$('#plantaoPersonSelect'), rosterHost=$('#adminPlantaoRoster'), list=$('#adminPlantaoScheduleList');
  if(select) select.innerHTML='<option value="">Selecione o plantonista</option>'+plantonistas.map(p=>`<option value="${esc(p.CODIGO_COLABORADOR)}">${esc(p.NOME)} · ${esc(p.CODIGO_COLABORADOR)}</option>`).join('');
  if(rosterHost) rosterHost.innerHTML=plantonistas.length?plantonistas.map(p=>`<div class="admin-record"><div><strong>🛎️ ${esc(p.NOME)}</strong><small>${esc(p.CODIGO_COLABORADOR)} · ${esc(p.EQUIPE||'PLANTÃO 360')}</small></div><span class="plantao-admin-active">ATIVO</span></div>`).join(''):'<div class="empty-state">Nenhum plantonista ativo cadastrado. Execute a configuração inicial da escala.</div>';
  const filtered=(escala||[]).slice().sort((a,b)=>a.DATA.localeCompare(b.DATA));
  if(list) list.innerHTML=filtered.length?filtered.map(x=>`<div class="admin-record"><div><strong>${formatDate(x.DATA,{weekday:'short',day:'2-digit',month:'2-digit',year:'numeric'})} · ${esc(x.NOME)}</strong><small>${esc(x.CODIGO_COLABORADOR)}${x.OBSERVACOES?' · '+esc(x.OBSERVACOES):''}</small></div><div class="record-actions"><button class="danger" data-delete-plantao="${esc(x.ID)}">Excluir dia</button></div></div>`).join(''):'<div class="empty-state">Nenhum dia de escala cadastrado.</div>';
}

function renderAdminReads(reads,campaigns,communications) {
  const host=$('#adminReadList');
  const titles=new Map();
  campaigns.forEach(x=>titles.set(String(x.ID),x.TITULO));
  communications.forEach(x=>titles.set(String(x.ID),x.TITULO));
  if(!reads.length){host.innerHTML='<div class="empty-state">Ainda não há confirmações de leitura.</div>';return;}
  host.innerHTML=reads.map(r=>{
    const label=r.TIPO==='CAMPANHA'?'Campanha':'Comunicado';
    const title=titles.get(String(r.CONTEUDO_ID))||r.CONTEUDO_ID;
    return `<div class="admin-record"><div><strong>${esc(r.USUARIO_NOME||'Colaborador')}</strong><small>${label}: ${esc(title)}<br>Confirmado em ${esc(r.DATA_HORA||'')}</small></div></div>`;
  }).join('');
}

function renderAdminFleet(teams,vehicles) {
  const host=$('#adminFleetList');
  const t=teams.map(x=>`<div class="admin-record"><div><strong>👥 ${esc(x.NOME)}</strong><small>${esc(x.COLABORADORES||'Integrantes não informados')}</small></div></div>`).join('');
  const v=vehicles.map(x=>`<div class="admin-record"><div><strong>🚙 ${esc(x.NOME)}</strong><small>${esc(x.PLACA||'Placa não informada')} · ${esc(x.DESCRICAO||'')}</small></div></div>`).join('');
  host.innerHTML=(t+v)||'<div class="empty-state">Cadastre as equipes e os veículos da empresa.</div>';
  let list=document.getElementById('vehicleOptions');
  if(!list){list=document.createElement('datalist');list.id='vehicleOptions';document.body.appendChild(list);}
  list.innerHTML=vehicles.map(x=>`<option value="${esc(x.NOME)}"></option>`).join('');
}
function formData(form) { return Object.fromEntries(new FormData(form).entries()); }
function resetForm(form, dateFields=[]) { form.reset(); const id=form.querySelector('[name="id"]'); if(id)id.value=''; dateFields.forEach(n=>{const x=form.querySelector(`[name="${n}"]`);if(x)x.value=todayISO();}); }
async function submitAdminForm(action,item,after) {
  try { const result=await apiPost({acao:action,token:state.token,item}); if(!result.sucesso)throw new Error(result.erro||'Não foi possível salvar.'); showToast(result.mensagem||'Salvo com sucesso.'); if(after)after(); await loadAdminData(); }
  catch(err){showToast(err.message);}
}
function setAdminTab(name) {
  $$('.admin-tabs button').forEach(b=>b.classList.toggle('selected',b.dataset.adminTab===name));
  $$('.admin-panel').forEach(p=>p.classList.toggle('active',p.id===`admin-${name}`));
}
function fillForm(form, values) {
  Object.keys(values).forEach(key=>{const field=form.querySelector(`[name="${key}"]`);if(field)field.value=values[key]==null?'':values[key];});
}

/************************ EVENTOS ************************/
$('#loginForm').addEventListener('submit', async event => {
  event.preventDefault();
  if(!apiConfigured()){showToast('Antes de entrar, configure a URL do Apps Script em app.js.');return;}
  const data=formData(event.currentTarget),button=event.currentTarget.querySelector('button[type="submit"]');
  button.disabled=true;button.textContent='Entrando...';
  try {
    const result=await apiPost({acao:'login',nome:data.nome,senha:data.senha});
    if(!result.sucesso)throw new Error(result.erro||'Não foi possível entrar.');
    state.token=result.token;state.user=result.usuario;state.profile=null;state.profilePromise=null;state.selectedProfilePhoto='';state.removeProfilePhoto=false;sessionStorage.setItem('colab360_token',state.token);
    if(result.trocarSenha) showForcePasswordView(result.usuario);
    else await loadInitial();
  } catch(err){showToast(err.message);}
  finally{button.disabled=false;button.textContent='Entrar no aplicativo';}
});
$('#logoutButton').addEventListener('click',()=>logoutCurrentUser());
$('#forceLogoutButton').addEventListener('click',()=>logoutCurrentUser(true));
$('#menuButton').addEventListener('click',openSideMenu);
$('#closeMenuButton').addEventListener('click',closeSideMenu);
$('#menuBackdrop').addEventListener('click',closeSideMenu);
$('#welcomeAvatar').addEventListener('click',()=>goPage('profile'));
$('#menuRefreshButton').addEventListener('click',async()=>{closeSideMenu();await refreshAll();});
$('#menuLogoutButton').addEventListener('click',()=>logoutCurrentUser());
$$('[data-menu-page]').forEach(button=>button.addEventListener('click',()=>goPage(button.dataset.menuPage)));
document.addEventListener('keydown',event=>{if(event.key==='Escape')closeSideMenu();});
$('#firstAccessPasswordForm').addEventListener('submit',async event=>{
  event.preventDefault();
  const data=formData(event.currentTarget);
  if(String(data.novaSenha||'').length<8){showToast('A nova senha deve ter pelo menos 8 caracteres.');return;}
  if(data.novaSenha!==data.confirmarSenha){showToast('As senhas não conferem. Digite novamente.');return;}
  const button=event.currentTarget.querySelector('button[type="submit"]');
  button.disabled=true;button.textContent='Salvando senha...';
  try{
    const result=await apiPost({acao:'finalizarPrimeiroAcesso',token:state.token,novaSenha:data.novaSenha});
    if(!result || !result.sucesso)throw new Error(result && result.erro || 'Não foi possível salvar a nova senha.');
    state.user=result.usuario||state.user;
    showToast(result.mensagem||'Senha cadastrada.');
    await loadInitial();
  }catch(err){showToast(err.message,5000);}
  finally{button.disabled=false;button.textContent='Salvar senha e continuar';}
});
$('#refreshButton').addEventListener('click',refreshAll);
$$('[data-go]').forEach(button=>button.addEventListener('click',()=>goPage(button.dataset.go)));
$$('.bottom-nav [data-page]').forEach(button=>button.addEventListener('click',()=>goPage(button.dataset.page)));
$('#scheduleDate').value=todayISO();
$('#scheduleDate').addEventListener('change',()=>loadSchedule($('#scheduleDate').value));
$$('[data-scope]').forEach(button=>button.addEventListener('click',()=>{
  state.scheduleScope=button.dataset.scope;
  $$('[data-scope]').forEach(b=>b.classList.toggle('selected',b===button));
  loadSchedule($('#scheduleDate').value||todayISO());
}));

$('#page-birthdays').addEventListener('click',event=>{
  const monthButton=event.target.closest('[data-birthday-month]');
  if(monthButton){shiftBirthdayMonth(Number(monthButton.dataset.birthdayMonth));return;}
  const dayButton=event.target.closest('[data-birthday-day]');
  if(dayButton){const day=Number(dayButton.dataset.birthdayDay);state.birthdaySelectedDay=state.birthdaySelectedDay===day?null:day;renderBirthdayCalendar((state.initial&&state.initial.aniversariantes)||[]);}
});
$('#clearBirthdayFilter').addEventListener('click',()=>{state.birthdaySelectedDay=null;renderBirthdayCalendar((state.initial&&state.initial.aniversariantes)||[]);});
$('#page-plantonista').addEventListener('click',event=>{const monthBtn=event.target.closest('[data-plantao-month]');if(monthBtn){shiftPlantaoMonth(Number(monthBtn.dataset.plantaoMonth));return;}const dayBtn=event.target.closest('[data-plantao-date]');if(dayBtn){state.plantaoSelectedDate=dayBtn.dataset.plantaoDate;renderPlantonistaArea((state.initial&&state.initial.areaPlantonista)||{});}});

document.addEventListener('click',event=>{
  const auvo=event.target.closest('[data-auvo]');
  if(auvo){const url=auvo.dataset.auvo;if(/^https:\/\//i.test(url))window.open(url,'_blank','noopener');return;}
  const read=event.target.closest('[data-read]');
  if(read){markRead('COMUNICADO',read.dataset.read);read.textContent='✓ Lido';read.disabled=true;return;}
});

$('#adminScheduleDate').value=todayISO();
$('#adminScheduleDate').addEventListener('change',loadAdminData);
$('#addTeamSchedule').addEventListener('click',()=>addScheduleEditorCard());
$('#publishSchedule').addEventListener('click',publishSchedule);
$('#adminTabs').addEventListener('click',event=>{const b=event.target.closest('[data-admin-tab]');if(b)setAdminTab(b.dataset.adminTab);});
$('#communicationAudience').addEventListener('change',event=>{
  $('#communicationTeamField').classList.toggle('hidden',event.target.value!=='EQUIPE');
  $('#communicationPersonField').classList.toggle('hidden',event.target.value!=='INDIVIDUAL');
});

$('#campaignForm').addEventListener('submit',event=>{
  event.preventDefault();const form=event.currentTarget;submitAdminForm('salvarCampanha',formData(form),()=>resetForm(form,['dataInicio','dataFim']));
});
$('#communicationForm').addEventListener('submit',event=>{
  event.preventDefault();const form=event.currentTarget;submitAdminForm('salvarComunicado',formData(form),()=>{resetForm(form,['dataInicio','dataFim']);$('#communicationTeamField').classList.add('hidden');$('#communicationPersonField').classList.add('hidden');});
});
$('#personForm').addEventListener('submit',event=>{
  event.preventDefault();const form=event.currentTarget;submitAdminForm('salvarColaborador',formData(form),()=>resetForm(form));
});
$('#teamForm').addEventListener('submit',event=>{
  event.preventDefault();const form=event.currentTarget;submitAdminForm('salvarEquipe',formData(form),()=>resetForm(form));
});
$('#vehicleForm').addEventListener('submit',event=>{
  event.preventDefault();const form=event.currentTarget;submitAdminForm('salvarVeiculo',formData(form),()=>resetForm(form));
});
$('#plantaoScheduleForm').addEventListener('submit',async event=>{
  event.preventDefault();
  const form=event.currentTarget, data=formData(form), button=form.querySelector('button[type="submit"]');
  button.disabled=true; button.textContent='Salvando escala...';
  try {
    const result=await apiPost({acao:'salvarEscalaPlantoesLote',token:state.token,inicio:data.inicio,fim:data.fim,codigoColaborador:data.codigoColaborador,somenteDiasUteis:$('#plantaoWeekdaysOnly').checked,observacoes:data.observacoes});
    if(!result||!result.sucesso) throw new Error(result&&result.erro||'Não foi possível salvar a escala.');
    showToast(result.mensagem||'Escala atualizada.');
    form.reset(); $('#plantaoWeekdaysOnly').checked=true;
    $('#plantaoRangeStart').value=todayISO(); $('#plantaoRangeEnd').value=todayISO();
    await loadAdminData(); await refreshAll();
  } catch(err) { showToast(err.message,5500); }
  finally { button.disabled=false; button.textContent='Salvar período de plantão'; }
});
$('#adminPlantaoScheduleList').addEventListener('click',async event=>{
  const del=event.target.closest('[data-delete-plantao]');
  if(!del||!confirm('Excluir este dia da escala de plantão?')) return;
  try { const r=await apiPost({acao:'excluirEscalaPlantao',token:state.token,id:del.dataset.deletePlantao}); if(!r||!r.sucesso)throw new Error(r&&r.erro||'Falha ao excluir.'); showToast(r.mensagem||'Dia removido.'); await loadAdminData(); await refreshAll(); }
  catch(err){showToast(err.message);}
});
$('#plantaoRangeStart').value=todayISO();
$('#plantaoRangeEnd').value=todayISO();
$('#plantaoWeekdaysOnly').checked=true;

$('#bankHourForm').addEventListener('submit',async event=>{
  event.preventDefault();
  const form=event.currentTarget, item=formData(form);
  try {
    const result=await apiPost({acao:'salvarBancoHoras',token:state.token,item});
    if(!result.sucesso) throw new Error(result.erro||'Não foi possível salvar o saldo.');
    showToast(result.mensagem||'Saldo atualizado.');
    form.reset(); $('#bankReferenceDate').value=todayISO();
    await loadAdminData(); await refreshAll();
  } catch(err) { showToast(err.message); }
});
$('#importBankHoursButton').addEventListener('click',async()=>{
  const raw=$('#bankImportText').value.trim(),ref=$('#bankImportReferenceDate').value||todayISO();
  if(!raw){showToast('Cole as linhas do relatório Velti.');return;}
  const items=parseBankHoursBulk(raw);
  if(!items.length){showToast('Não encontrei linhas com colaborador e saldo no formato HH:MM.');return;}
  if(!confirm(`Importar ${items.length} saldo(s) identificados? A importação substituirá os saldos anteriores desses colaboradores.`))return;
  try{
    const result=await apiPost({acao:'importarBancoHorasLote',token:state.token,itens:items,dataReferencia:ref});
    if(!result.sucesso)throw new Error(result.erro||'Falha ao importar.');
    $('#bankImportText').value='';showToast(result.mensagem||'Saldos importados.');await loadAdminData();await refreshAll();
  }catch(err){showToast(err.message,6000);}
});
$('#bankReferenceDate').value=todayISO();
$('#bankImportReferenceDate').value=todayISO();
$('#adminBankHourList').addEventListener('click',async event=>{
  const edit=event.target.closest('[data-edit-bank-hour]');
  if(edit){
    const x=(state.admin.bancoHoras||[]).find(r=>r.CODIGO_COLABORADOR===edit.dataset.editBankHour);
    if(x){$('#bankPersonSelect').value=x.CODIGO_COLABORADOR;$('#bankHourForm [name="saldo"]').value=x.SALDO_FORMATADO;$('#bankReferenceDate').value=x.DATA_REFERENCIA||todayISO();$('#bankHourForm [name="observacoes"]').value=x.OBSERVACOES||'';setAdminTab('bankhours');$('#bankHourForm').scrollIntoView({behavior:'smooth'});}
    return;
  }
  const del=event.target.closest('[data-delete-bank-hour]');
  if(del&&confirm('Excluir o saldo deste colaborador?')){
    try{const r=await apiPost({acao:'excluirBancoHoras',token:state.token,codigo:del.dataset.deleteBankHour});if(!r.sucesso)throw new Error(r.erro||'Falha ao excluir.');showToast(r.mensagem||'Saldo excluído.');await loadAdminData();await refreshAll();}catch(err){showToast(err.message);}
  }
});
$('#personForm [name="dataNascimento"]');
$('#personForm [name="aniversario"]').addEventListener('input',event=>{const digits=event.target.value.replace(/\D/g,'').slice(0,4);event.target.value=digits.length>2?digits.slice(0,2)+'/'+digits.slice(2):digits;});
// Edição do perfil pessoal (os campos são gravados somente no cadastro do usuário autenticado).
$('#profilePhotoInput').addEventListener('change',async event=>{
  const file=event.target.files && event.target.files[0]; if(!file)return;
  try {
    state.selectedProfilePhoto=await compressProfilePhoto(file);
    state.removeProfilePhoto=false;
    renderProfilePhotoPreview();
    showToast('Foto selecionada. Salve seus dados para confirmar.');
  } catch(err) { event.target.value=''; showToast(err.message||'Não foi possível selecionar a foto.'); }
});
$('#removeProfilePhotoButton').addEventListener('click',()=>{
  state.selectedProfilePhoto=''; state.removeProfilePhoto=true;
  const input=$('#profilePhotoInput'); if(input) input.value='';
  renderProfilePhotoPreview();
});
$('#profileEditForm [name="cpf"]').addEventListener('input',event=>{event.target.value=formatCpfInput(event.target.value);});
$('#profileEditForm [name="telefone"]').addEventListener('input',event=>{event.target.value=formatPhoneInput(event.target.value);});
$('#profileEditForm').addEventListener('submit',async event=>{
  event.preventDefault();
  const form=event.currentTarget, data=formData(form), button=$('#saveProfileButton');
  button.disabled=true; button.textContent='Salvando dados...';
  try {
    const result=await apiPost({
      acao:'salvarMeuPerfil',token:state.token,
      dados:{dataNascimento:data.dataNascimento,email:data.email,telefone:data.telefone,cpf:data.cpf,tipoSanguineo:data.tipoSanguineo},
      fotoBase64:state.selectedProfilePhoto||'', removerFoto:state.removeProfilePhoto
    });
    if(!result || !result.sucesso || !result.perfil) throw new Error(result && result.erro || 'Não foi possível salvar seu perfil.');
    state.profile=result.perfil;
    state.user={...state.user,email:result.perfil.email||'',dataNascimento:result.perfil.dataNascimento||''};
    if(state.initial && state.initial.usuario) state.initial.usuario={...state.initial.usuario,email:state.user.email,dataNascimento:state.user.dataNascimento};
    state.selectedProfilePhoto=''; state.removeProfilePhoto=false;
    renderProfileContent(); updateMenuUser();
    showToast(result.mensagem||'Seus dados foram atualizados.');
  } catch(err) { showToast(err.message||'Não foi possível salvar seus dados.',5000); }
  finally { button.disabled=false; button.textContent='💾 Salvar meus dados'; }
});

$('#changePasswordForm').addEventListener('submit',async event=>{
  event.preventDefault();const d=formData(event.currentTarget);
  try{const r=await apiPost({acao:'atualizarSenha',token:state.token,senhaAtual:d.senhaAtual,novaSenha:d.novaSenha});if(!r.sucesso)throw new Error(r.erro||'Falha ao alterar senha.');showToast(r.mensagem||'Senha atualizada.');event.currentTarget.reset();}catch(err){showToast(err.message);}
});

$('#adminCurrentSchedule').addEventListener('click',async event=>{
  const edit=event.target.closest('[data-edit-schedule]');
  if(edit){const id=edit.dataset.editSchedule,p=(state.admin.programacoes||[]).find(x=>x.ID===id);if(p){const card=$(`#scheduleEditor [data-schedule-id=\"${CSS.escape(p.ID)}\"]`);if(card)card.scrollIntoView({behavior:'smooth',block:'center'});}return;}
  const del=event.target.closest('[data-delete-schedule]');
  if(del&&confirm('Excluir esta programação?')){try{const r=await apiPost({acao:'excluirProgramacao',token:state.token,id:del.dataset.deleteSchedule});if(!r.sucesso)throw new Error(r.erro||'Falha ao excluir.');showToast('Programação excluída.');loadAdminData();}catch(err){showToast(err.message);}}
});
$('#adminCampaignList').addEventListener('click',async event=>{
  const edit=event.target.closest('[data-edit-campaign]');
  if(edit){const c=state.admin.campanhas.find(x=>x.ID===edit.dataset.editCampaign);if(c){fillForm($('#campaignForm'),{id:c.ID,titulo:c.TITULO,texto:c.TEXTO,imagemUrl:c.IMAGEM_URL,linkUrl:c.LINK_URL,dataInicio:c.DATA_INICIO,dataFim:c.DATA_FIM,ordem:c.ORDEM});setAdminTab('campaigns');$('#campaignForm').scrollIntoView({behavior:'smooth'});}return;}
  const del=event.target.closest('[data-delete-campaign]');if(del&&confirm('Excluir esta campanha?')){try{const r=await apiPost({acao:'excluirCampanha',token:state.token,id:del.dataset.deleteCampaign});if(!r.sucesso)throw new Error(r.erro||'Falha ao excluir.');showToast('Campanha excluída.');loadAdminData();}catch(err){showToast(err.message);}}
});
$('#adminCommunicationList').addEventListener('click',async event=>{
  const edit=event.target.closest('[data-edit-communication]');
  if(edit){const c=state.admin.comunicados.find(x=>x.ID===edit.dataset.editCommunication);if(c){fillForm($('#communicationForm'),{id:c.ID,titulo:c.TITULO,texto:c.TEXTO,categoria:c.CATEGORIA,dataInicio:c.DATA_INICIO,dataFim:c.DATA_FIM,publico:c.PUBLICO,equipe:c.EQUIPE,destinatarioCodigo:c.DESTINATARIO_CODIGO});$('#communicationAudience').dispatchEvent(new Event('change'));setAdminTab('communications');$('#communicationForm').scrollIntoView({behavior:'smooth'});}return;}
  const del=event.target.closest('[data-delete-communication]');if(del&&confirm('Excluir este comunicado?')){try{const r=await apiPost({acao:'excluirComunicado',token:state.token,id:del.dataset.deleteCommunication});if(!r.sucesso)throw new Error(r.erro||'Falha ao excluir.');showToast('Comunicado excluído.');loadAdminData();}catch(err){showToast(err.message);}}
});
$('#adminPeopleList').addEventListener('click',async event=>{
  const edit=event.target.closest('[data-edit-person]');
  if(edit){const p=state.admin.usuarios.find(x=>x.id===edit.dataset.editPerson);if(p){fillForm($('#personForm'),{id:p.id,codigo:p.codigo,nome:p.nome,empresa:p.empresa,cpf:p.cpf,dataAdmissao:p.dataAdmissao,equipe:p.equipe,funcao:p.funcao,dataNascimento:p.dataNascimento,aniversario:p.aniversario,email:p.email,perfil:p.perfil,ativo:p.ativo?'SIM':'NAO'});setAdminTab('people');$('#personForm').scrollIntoView({behavior:'smooth'});}return;}
  const toggle=event.target.closest('[data-toggle-person]');if(toggle){const next=toggle.dataset.active==='SIM'?'NAO':'SIM';if(confirm(`${next==='SIM'?'Ativar':'Desativar'} este colaborador?`)){try{const r=await apiPost({acao:'alterarStatusColaborador',token:state.token,id:toggle.dataset.togglePerson,ativo:next});if(!r.sucesso)throw new Error(r.erro||'Falha ao atualizar status.');showToast(r.mensagem||'Status atualizado.');loadAdminData();}catch(err){showToast(err.message);}}}
});

// Datas padrão para os formulários de publicação.
resetForm($('#campaignForm'),['dataInicio','dataFim']);
resetForm($('#communicationForm'),['dataInicio','dataFim']);

// A tela de abertura aparece primeiro; depois dela, o app abre login ou restaura a sessão.
let splashFinished = false;
function finishSplashAndStart() {
  if (splashFinished) return;
  splashFinished = true;
  const splash = $('#splashView');
  splash.classList.add('splash-exit');
  setTimeout(() => {
    splash.classList.add('hidden');
    if (state.token) resumeSavedSession();
    else showLoginView();
  }, 480);
}
setTimeout(finishSplashAndStart, 5200);
if ('serviceWorker' in navigator && location.protocol === 'https:') {
  window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{}));
}
