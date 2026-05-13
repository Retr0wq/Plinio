/* ============================================================
   PLINIO — Sistema de Monitoramento Hospitalar
   app.js — Lógica Principal
   ============================================================ */

'use strict';

/* ============================================================
   1. MOCK API — dados simulados (substituir por fetch() real)
   ============================================================ */

const API_BASE = 'http://localhost:8080'; // Spring Boot base URL

// Mock de hospitais — espelha HospitalResponseDTO
const mockHospitals = [
  { id: 1, name: 'Hospital das Clínicas',    addressName: 'Pinheiros',      totalBeds: 400, totalOccupiedBeds: 312, available: true,  lat: -23.5505, lng: -46.6770, type: 'Hospital' },
  { id: 2, name: 'Hospital Universitário USP', addressName: 'Butantã',      totalBeds: 280, totalOccupiedBeds: 180, available: true,  lat: -23.5629, lng: -46.7198, type: 'Hospital' },
  { id: 3, name: 'UPA Jaguaré',               addressName: 'Jaguaré',       totalBeds: 80,  totalOccupiedBeds: 79,  available: false, lat: -23.5430, lng: -46.7600, type: 'UPA'      },
  { id: 4, name: 'Hospital São Camilo',        addressName: 'Pompéia',       totalBeds: 350, totalOccupiedBeds: 220, available: true,  lat: -23.5333, lng: -46.6603, type: 'Hospital' },
  { id: 5, name: 'Hospital Leforte',           addressName: 'Morumbi',       totalBeds: 200, totalOccupiedBeds: 110, available: true,  lat: -23.6100, lng: -46.7180, type: 'Hospital' },
  { id: 6, name: 'UPA Rio Pequeno',            addressName: 'Rio Pequeno',   totalBeds: 60,  totalOccupiedBeds: 45,  available: true,  lat: -23.5700, lng: -46.7420, type: 'UPA'      },
];

// Grafo de adjacências dos bairros (máx 3 saltos)
const bairroGraph = {
  'Pinheiros':       ['Vila Madalena', 'Jardim Paulista', 'Itaim Bibi', 'Lapa'],
  'Vila Madalena':   ['Pinheiros', 'Perdizes', 'Lapa'],
  'Butantã':         ['Vila Sônia', 'Rio Pequeno', 'Jaguaré', 'Morumbi'],
  'Lapa':            ['Barra Funda', 'Pinheiros', 'Vila Madalena', 'Pompéia'],
  'Perdizes':        ['Pompéia', 'Barra Funda', 'Vila Madalena'],
  'Barra Funda':     ['Lapa', 'Perdizes', 'Pompéia'],
  'Jaguaré':         ['Butantã', 'Rio Pequeno', 'Vila Sônia'],
  'Vila Sônia':      ['Butantã', 'Morumbi', 'Jaguaré'],
  'Morumbi':         ['Vila Sônia', 'Butantã', 'Itaim Bibi'],
  'Rio Pequeno':     ['Butantã', 'Jaguaré', 'Vila Sônia'],
  'Pompéia':         ['Perdizes', 'Barra Funda', 'Lapa'],
  'Jardim Paulista': ['Pinheiros', 'Itaim Bibi'],
  'Itaim Bibi':      ['Jardim Paulista', 'Pinheiros', 'Morumbi'],
};

// Testes fixos do enunciado
const fixedTests = [
  { origin: 'Vila Madalena', expected: 'Hospital das Clínicas',       dist: 1 },
  { origin: 'Butantã',       expected: 'Hospital Universitário USP',   dist: 1 },
  { origin: 'Lapa',          expected: 'Hospital São Camilo',           dist: 2 },
  { origin: 'Perdizes',      expected: 'Hospital São Camilo',           dist: 2 },
  { origin: 'Rio Pequeno',   expected: 'UPA Rio Pequeno',               dist: 1 },
  { origin: 'Morumbi',       expected: 'Hospital Leforte',              dist: 1 },
  { origin: 'Jaguaré',       expected: 'UPA Jaguaré',                   dist: 1 },
  { origin: 'Pompéia',       expected: 'Hospital São Camilo',           dist: 1 },
];

/* ============================================================
   2. API CALLS — fetch() prontos para integração real
   ============================================================ */

async function apiFetchHospitals() {
  // Pronto para integrar: GET /hospitals
  try {
    const res = await fetch(`${API_BASE}/hospitals`);
    if (!res.ok) throw new Error('Backend indisponível');
    return await res.json();
  } catch {
    // fallback mock
    return mockHospitals;
  }
}

async function apiFetchLotacao() {
  // GET /hospitals → calcula ocupação
  return apiFetchHospitals();
}

async function apiPostChamado(payload) {
  // POST /chamados — enviar chamado e receber hospital recomendado
  try {
    const res = await fetch(`${API_BASE}/chamados`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error('Backend indisponível');
    return await res.json();
  } catch {
    // Mock: algoritmo BFS local
    return mockBFS(payload.neighborhood);
  }
}

/* ============================================================
   3. ALGORITMO BFS LOCAL (mock do algoritmo Java)
   ============================================================ */

function mockBFS(origin) {
  if (!origin || !bairroGraph[origin]) return null;
  const visited = new Set();
  const queue = [{ bairro: origin, depth: 0 }];
  visited.add(origin);

  while (queue.length > 0) {
    const { bairro, depth } = queue.shift();
    if (depth > 3) break;

    // Verifica hospitais no bairro atual
    const hospital = mockHospitals.find(
      h => h.addressName === bairro && h.available &&
           (h.totalBeds - h.totalOccupiedBeds) > 0
    );
    if (hospital) {
      return {
        hospital,
        distance: depth,
        freeBeds: hospital.totalBeds - hospital.totalOccupiedBeds,
        occupancyPct: Math.round((hospital.totalOccupiedBeds / hospital.totalBeds) * 100),
      };
    }

    if (depth < 3 && bairroGraph[bairro]) {
      for (const neighbor of bairroGraph[bairro]) {
        if (!visited.has(neighbor)) {
          visited.add(neighbor);
          queue.push({ bairro: neighbor, depth: depth + 1 });
        }
      }
    }
  }
  return null;
}

/* ============================================================
   4. NAVEGAÇÃO SPA
   ============================================================ */

let currentPage = 'dashboard';

function navigateTo(page) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));

  const target = document.getElementById(`page-${page}`);
  if (target) target.classList.add('active');

  const nav = document.querySelector(`.nav-item[data-page="${page}"]`);
  if (nav) nav.classList.add('active');

  currentPage = page;
  closeSidebar();

  if (page === 'dashboard') initDashboardMap();
  if (page === 'chamados')  initChamadosMap();
  if (page === 'lotacao')   renderHospitalCards();
}

/* ============================================================
   5. MAPAS LEAFLET
   ============================================================ */

let mapDashboard = null;
let mapChamados  = null;
let selectedHospitalMarker = null;

const bairroCoords = {
  'Pinheiros':       [-23.5637, -46.6917],
  'Vila Madalena':   [-23.5554, -46.6892],
  'Butantã':         [-23.5629, -46.7198],
  'Lapa':            [-23.5253, -46.7076],
  'Perdizes':        [-23.5327, -46.6712],
  'Barra Funda':     [-23.5271, -46.6636],
  'Jaguaré':         [-23.5430, -46.7600],
  'Vila Sônia':      [-23.5900, -46.7300],
  'Morumbi':         [-23.6100, -46.7180],
  'Rio Pequeno':     [-23.5700, -46.7420],
  'Pompéia':         [-23.5333, -46.6603],
  'Jardim Paulista': [-23.5736, -46.6620],
  'Itaim Bibi':      [-23.5895, -46.6785],
};

function hospitalIcon(status) {
  const colors = { livre: '#16a34a', atencao: '#ca8a04', lotado: '#dc2626', default: '#1a6cf6' };
  const c = colors[status] || colors.default;
  return L.divIcon({
    className: '',
    html: `<div style="
      width:32px;height:32px;border-radius:50%;
      background:${c};color:#fff;
      display:flex;align-items:center;justify-content:center;
      font-size:14px;box-shadow:0 2px 8px rgba(0,0,0,.25);
      border:2px solid #fff;
    "><i class="fa-solid fa-hospital"></i></div>`,
    iconSize: [32, 32],
    iconAnchor: [16, 16],
    popupAnchor: [0, -18],
  });
}

function ambulanciaIcon() {
  return L.divIcon({
    className: '',
    html: `<div style="
      width:36px;height:36px;border-radius:50%;
      background:#1a6cf6;color:#fff;
      display:flex;align-items:center;justify-content:center;
      font-size:16px;box-shadow:0 2px 10px rgba(26,108,246,.5);
      border:3px solid #fff;animation:pulse-map 1.5s infinite;
    "><i class="fa-solid fa-truck-medical"></i></div>`,
    iconSize: [36, 36],
    iconAnchor: [18, 18],
    popupAnchor: [0, -20],
  });
}

function getHospitalStatus(h) {
  const pct = (h.totalOccupiedBeds / h.totalBeds) * 100;
  if (pct >= 90) return 'lotado';
  if (pct >= 70) return 'atencao';
  return 'livre';
}

function addHospitalMarkers(map) {
  mockHospitals.forEach(h => {
    const status = getHospitalStatus(h);
    const free = h.totalBeds - h.totalOccupiedBeds;
    const pct  = Math.round((h.totalOccupiedBeds / h.totalBeds) * 100);
    const statusLabel = { livre: '🟢 Livre', atencao: '🟡 Atenção', lotado: '🔴 Lotado' }[status];
    L.marker([h.lat, h.lng], { icon: hospitalIcon(status) })
      .addTo(map)
      .bindPopup(`
        <b>${h.name}</b><br>
        📍 ${h.addressName}<br>
        🛏 ${free} leitos livres de ${h.totalBeds}<br>
        📊 Ocupação: ${pct}%<br>
        ${statusLabel}
      `);
  });
}

function initDashboardMap() {
  if (mapDashboard) return;
  mapDashboard = L.map('map-dashboard').setView([-23.555, -46.700], 12);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '© OpenStreetMap contributors'
  }).addTo(mapDashboard);
  addHospitalMarkers(mapDashboard);
  // Marker de ambulância genérico
  L.marker([-23.555, -46.680], { icon: ambulanciaIcon() })
    .addTo(mapDashboard)
    .bindPopup('<b>Ambulância</b><br>🚑 Aguardando chamado');
}

function initChamadosMap() {
  if (mapChamados) return;
  mapChamados = L.map('map-chamados').setView([-23.555, -46.700], 12);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '© OpenStreetMap contributors'
  }).addTo(mapChamados);
  addHospitalMarkers(mapChamados);
}

function highlightHospitalOnMap(hospital) {
  if (!mapChamados) return;
  if (selectedHospitalMarker) mapChamados.removeLayer(selectedHospitalMarker);
  selectedHospitalMarker = L.marker([hospital.lat, hospital.lng], {
    icon: L.divIcon({
      className: '',
      html: `<div style="
        width:44px;height:44px;border-radius:50%;
        background:#16a34a;color:#fff;
        display:flex;align-items:center;justify-content:center;
        font-size:20px;box-shadow:0 4px 16px rgba(22,163,74,.5);
        border:3px solid #fff;
      "><i class="fa-solid fa-circle-check"></i></div>`,
      iconSize: [44, 44], iconAnchor: [22, 22], popupAnchor: [0, -24],
    })
  }).addTo(mapChamados)
    .bindPopup(`<b>✅ Recomendado</b><br>${hospital.name}`)
    .openPopup();
  mapChamados.setView([hospital.lat, hospital.lng], 14, { animate: true });
}

/* ============================================================
   6. DASHBOARD
   ============================================================ */

function updateStats() {
  const total = mockHospitals.length;
  const upas  = mockHospitals.filter(h => h.type === 'UPA').length;
  const leitos = mockHospitals.reduce((s, h) => s + (h.totalBeds - h.totalOccupiedBeds), 0);
  animateCounter('stat-hospitais', total - upas);
  animateCounter('stat-upas', upas);
  animateCounter('stat-leitos', leitos);
  showToast('Dados atualizados com sucesso', 'success');
}

function animateCounter(id, target) {
  const el = document.getElementById(id);
  if (!el) return;
  const start = parseInt(el.textContent) || 0;
  const duration = 600;
  const step = (target - start) / (duration / 16);
  let current = start;
  const timer = setInterval(() => {
    current += step;
    if ((step > 0 && current >= target) || (step < 0 && current <= target)) {
      current = target;
      clearInterval(timer);
    }
    el.textContent = Math.round(current);
  }, 16);
}

/* ============================================================
   7. TESTES FIXOS
   ============================================================ */

function renderTests() {
  const tbody = document.getElementById('testsTableBody');
  if (!tbody) return;
  tbody.innerHTML = fixedTests.map((t, i) => {
    const result = mockBFS(t.origin);
    const ok = result && result.hospital.name === t.expected;
    return `
      <tr class="test-row" style="animation-delay:${i * 60}ms">
        <td class="mono">${String(i+1).padStart(2,'0')}</td>
        <td><i class="fa-solid fa-map-pin" style="color:var(--blue);margin-right:6px;font-size:11px;"></i>${t.origin}</td>
        <td><b>${t.expected}</b></td>
        <td class="mono">${t.dist} bairro${t.dist > 1 ? 's' : ''}</td>
        <td>${result ? result.freeBeds + ' livres' : '—'}</td>
        <td>
          <span class="status-pill ${ok ? 'ok' : 'fail'}">
            <i class="fa-solid ${ok ? 'fa-circle-check' : 'fa-circle-xmark'}"></i>
            ${ok ? 'OK' : 'FALHOU'}
          </span>
        </td>
      </tr>`;
  }).join('');
}

function runTests() {
  const tbody = document.getElementById('testsTableBody');
  if (!tbody) return;
  tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;padding:20px;color:var(--text-3)"><i class="fa-solid fa-spinner fa-spin"></i> Executando testes...</td></tr>`;
  setTimeout(() => {
    renderTests();
    showToast('Testes concluídos com sucesso!', 'success');
  }, 900);
}

/* ============================================================
   8. CHART DE OCUPAÇÃO
   ============================================================ */

function initOccupancyChart() {
  const ctx = document.getElementById('occupancyChart');
  if (!ctx) return;
  const labels = mockHospitals.map(h => h.name.replace('Hospital ', '').replace('UPA ', ''));
  const data   = mockHospitals.map(h => Math.round((h.totalOccupiedBeds / h.totalBeds) * 100));
  const colors = data.map(d => d >= 90 ? '#dc2626' : d >= 70 ? '#ca8a04' : '#16a34a');

  new Chart(ctx, {
    type: 'bar',
    data: {
      labels,
      datasets: [{ data, backgroundColor: colors, borderRadius: 4, borderSkipped: false }],
    },
    options: {
      responsive: true,
      plugins: { legend: { display: false } },
      scales: {
        y: { max: 100, ticks: { callback: v => v + '%', font: { size: 10 } }, grid: { color: '#e2e8f0' } },
        x: { ticks: { font: { size: 9 }, maxRotation: 35 }, grid: { display: false } },
      },
    },
  });
}

/* ============================================================
   9. CHAMADOS — FORMULÁRIO
   ============================================================ */

let selectedSeverity = '';
let lastResult = null;

function selectSeverity(btn) {
  document.querySelectorAll('.severity-btn').forEach(b => b.classList.remove('selected'));
  btn.classList.add('selected');
  selectedSeverity = btn.dataset.value;
  document.getElementById('severity').value = selectedSeverity;
}

function clearForm() {
  ['patientName', 'neighborhood', 'occurrenceType', 'observations', 'severity'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = '';
  });
  document.querySelectorAll('.severity-btn').forEach(b => b.classList.remove('selected'));
  selectedSeverity = '';
  document.getElementById('resultCard').classList.add('hidden');
  document.getElementById('loadingCard').classList.add('hidden');
  lastResult = null;
}

async function searchHospital() {
  const name   = document.getElementById('patientName').value.trim();
  const bairro = document.getElementById('neighborhood').value;
  const type   = document.getElementById('occurrenceType').value;

  if (!name)   return showToast('Informe o nome do paciente', 'warning');
  if (!bairro) return showToast('Selecione o bairro da ocorrência', 'warning');
  if (!selectedSeverity) return showToast('Selecione a gravidade', 'warning');
  if (!type)   return showToast('Selecione o tipo de ocorrência', 'warning');

  // Mostrar loading
  document.getElementById('resultCard').classList.add('hidden');
  document.getElementById('loadingCard').classList.remove('hidden');

  // Marcar progresso
  document.querySelectorAll('.progress-step').forEach((s, i) => {
    s.classList.toggle('active', i === 1);
    s.classList.toggle('done', i === 0);
  });

  const payload = {
    patientName: name,
    neighborhood: bairro,
    severity: selectedSeverity,
    occurrenceType: type,
    observations: document.getElementById('observations').value,
  };

  // Simular latência da API
  await new Promise(r => setTimeout(r, 1800));

  const result = await apiPostChamado(payload);
  document.getElementById('loadingCard').classList.add('hidden');

  if (!result) {
    showToast('Nenhum hospital disponível em até 3 bairros!', 'error');
    return;
  }

  lastResult = result;
  showResultCard(result);
  highlightHospitalOnMap(result.hospital);

  // Progresso: passo 3
  document.querySelectorAll('.progress-step').forEach((s, i) => {
    s.classList.toggle('active', i === 2);
    s.classList.toggle('done', i < 2);
  });

  showToast(`Hospital recomendado: ${result.hospital.name}`, 'success');
}

function showResultCard(result) {
  const h   = result.hospital;
  const pct = result.occupancyPct;

  document.getElementById('resultHospitalName').textContent = h.name;
  document.getElementById('resultBairro').textContent       = h.addressName;
  document.getElementById('resultDistancia').textContent    = `${result.distance} bairro${result.distance !== 1 ? 's' : ''} de distância`;
  document.getElementById('resultLeitos').textContent       = `${result.freeBeds} leitos disponíveis`;
  document.getElementById('resultOccupancyPct').textContent = pct + '%';

  const bar = document.getElementById('resultOccupancyBar');
  bar.style.width = '0%';
  bar.className = 'occ-fill ' + (pct >= 90 ? 'fill-red' : pct >= 70 ? 'fill-yellow' : 'fill-green');
  requestAnimationFrame(() => { bar.style.width = pct + '%'; });

  document.getElementById('resultCard').classList.remove('hidden');
}

function openGoogleMaps() {
  if (!lastResult) return;
  const h = lastResult.hospital;
  // Quando o backend retornar lat/lng reais:
  const url = `https://www.google.com/maps/dir/?api=1&destination=${h.lat},${h.lng}`;
  window.open(url, '_blank');
}

/* ============================================================
   10. LOTAÇÃO — CARDS
   ============================================================ */

let allHospitals = [...mockHospitals];

function renderHospitalCards() {
  const grid   = document.getElementById('hospitalGrid');
  const search = (document.getElementById('hospitalSearch')?.value || '').toLowerCase();
  const bairro = document.getElementById('bairroFilter')?.value || '';

  const filtered = allHospitals.filter(h => {
    const nameMatch   = h.name.toLowerCase().includes(search);
    const bairroMatch = !bairro || h.addressName === bairro;
    return nameMatch && bairroMatch;
  });

  let livre = 0, atencao = 0, lotado = 0;

  grid.innerHTML = filtered.map(h => {
    const free   = h.totalBeds - h.totalOccupiedBeds;
    const pct    = Math.round((h.totalOccupiedBeds / h.totalBeds) * 100);
    const status = getHospitalStatus(h);
    if (status === 'livre')   livre++;
    else if (status === 'atencao') atencao++;
    else lotado++;

    const fillClass = { livre: 'fill-green', atencao: 'fill-yellow', lotado: 'fill-red' }[status];
    const statusLabel = { livre: 'Livre', atencao: 'Atenção', lotado: 'Lotado' }[status];
    const badgeCls    = { livre: 'livre', atencao: 'atencao', lotado: 'lotado' }[status];

    return `
      <div class="hospital-card status-${status}">
        <div class="hc-header">
          <div>
            <div class="hc-name">${h.name}</div>
            <div class="hc-bairro"><i class="fa-solid fa-map-pin" style="font-size:10px;color:var(--blue)"></i> ${h.addressName}</div>
          </div>
          <span class="hc-type">${h.type}</span>
        </div>
        <div class="hc-stats">
          <div class="hc-stat">
            <div class="hc-stat-val">${h.totalBeds}</div>
            <div class="hc-stat-lbl">Total</div>
          </div>
          <div class="hc-stat">
            <div class="hc-stat-val" style="color:var(--red)">${h.totalOccupiedBeds}</div>
            <div class="hc-stat-lbl">Ocupados</div>
          </div>
          <div class="hc-stat">
            <div class="hc-stat-val" style="color:var(--green)">${free}</div>
            <div class="hc-stat-lbl">Livres</div>
          </div>
        </div>
        <div class="hc-bar-wrap">
          <div class="hc-bar-header">
            <span>Ocupação</span><span>${pct}%</span>
          </div>
          <div class="hc-bar">
            <div class="hc-bar-fill ${fillClass}" style="width:${pct}%"></div>
          </div>
        </div>
        <span class="hc-status-badge ${badgeCls}">
          <i class="fa-solid fa-circle" style="font-size:8px"></i> ${statusLabel}
        </span>
      </div>`;
  }).join('');

  // Atualiza resumo (conta todos, não só filtrados)
  const allStats = allHospitals.reduce((acc, h) => {
    acc[getHospitalStatus(h)]++;
    return acc;
  }, { livre: 0, atencao: 0, lotado: 0 });
  document.getElementById('countLivre')  && (document.getElementById('countLivre').textContent  = allStats.livre);
  document.getElementById('countAtencao')&& (document.getElementById('countAtencao').textContent = allStats.atencao);
  document.getElementById('countLotado') && (document.getElementById('countLotado').textContent  = allStats.lotado);
}

function filterHospitals() {
  renderHospitalCards();
}

/* ============================================================
   11. ATUALIZAÇÃO EM TEMPO REAL (fake setInterval)
   ============================================================ */

let countdownVal = 30;

function startRealTimeUpdate() {
  setInterval(() => {
    // Flutuação aleatória nos leitos ocupados
    allHospitals = allHospitals.map(h => {
      const delta = Math.floor(Math.random() * 7) - 3;
      const novo  = Math.min(h.totalBeds, Math.max(0, h.totalOccupiedBeds + delta));
      return { ...h, totalOccupiedBeds: novo, available: novo < h.totalBeds };
    });

    if (currentPage === 'lotacao') renderHospitalCards();
    countdownVal = 30;
  }, 30000);

  // Countdown
  setInterval(() => {
    countdownVal = Math.max(0, countdownVal - 1);
    const el = document.getElementById('countdown');
    if (el) el.textContent = countdownVal;
  }, 1000);
}

/* ============================================================
   12. TOASTS
   ============================================================ */

function showToast(msg, type = 'default') {
  const container = document.getElementById('toastContainer');
  const icons = { success: 'fa-circle-check', warning: 'fa-triangle-exclamation', error: 'fa-circle-xmark', default: 'fa-info-circle' };
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.innerHTML = `<i class="fa-solid ${icons[type] || icons.default}"></i> ${msg}`;
  container.appendChild(toast);
  setTimeout(() => {
    toast.classList.add('fade-out');
    setTimeout(() => toast.remove(), 260);
  }, 3200);
}

/* ============================================================
   13. SIDEBAR MOBILE
   ============================================================ */

function closeSidebar() {
  document.getElementById('sidebar')?.classList.remove('open');
  document.getElementById('sidebarOverlay')?.classList.remove('active');
}

/* ============================================================
   14. BOOTSTRAP / INIT
   ============================================================ */

document.addEventListener('DOMContentLoaded', () => {

  // Navegação via sidebar
  document.querySelectorAll('.nav-item').forEach(item => {
    item.addEventListener('click', e => {
      e.preventDefault();
      navigateTo(item.dataset.page);
    });
  });

  // Mobile menu toggle
  document.getElementById('menuToggle')?.addEventListener('click', () => {
    document.getElementById('sidebar').classList.toggle('open');
    document.getElementById('sidebarOverlay').classList.toggle('active');
  });

  // Inicializa página inicial
  initDashboardMap();
  renderTests();
  initOccupancyChart();
  updateStats();
  startRealTimeUpdate();

  // Welcome toast
  setTimeout(() => showToast('PLINIO iniciado — sistema operacional', 'success'), 600);
});
