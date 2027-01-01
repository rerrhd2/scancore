import { fileExtension, inspectUpload, uploadAccept } from './file-types.js';
import { byId, element, label, scanRequest, postJson } from './ui.js';
import { t, getLocale } from './i18n.js';

const tabs = document.querySelectorAll('.tab');
const filePanel = byId('filePanel');
const inputPanel = byId('inputPanel');
const fileInput = byId('fileInput');
const targetInput = byId('targetInput');
const scanBtn = byId('scanBtn');
const status = byId('status');
const headerSearch = byId('headerSearch');
const panelTitle = byId('inputPanelTitle');
const panelDesc = byId('inputPanelDescription');
const panelIcon = byId('inputPanelIcon');
const accountBtn = byId('accountBtn');
const accountDropdown = byId('accountDropdown');
const historyList = byId('historyList');
const clearHistoryBtn = byId('clearHistoryBtn');
const brandHome = byId('brandHome');
const scannerView = byId('scannerView');
const reportView = byId('reportView');
const backToScanBtn = byId('backToScanBtn');
const copyLinkBtn = byId('copyLinkBtn');
const scanModal = byId('scanModal');
const modalTitle = byId('modalTitle');
const modalTarget = byId('modalTarget');
const progressFill = byId('progressFill');
const modalStatus = byId('modalStatus');
const modalPercent = byId('modalPercent');
const scoreRing = byId('scoreRing');
const scoreNum = byId('scoreNum');
const scoreTotal = byId('scoreTotal');
const communityScore = byId('communityScore');
const summaryBanner = byId('summaryBanner');
const summarySpinner = byId('summarySpinner');
const summaryText = byId('summaryText');
const bannerProgress = byId('bannerProgress');
const vtExternalLink = byId('vtExternalLink');
const reportHash = byId('reportHash');
const reportName = byId('reportName');
const reportTags = byId('reportTags');
const reportSize = byId('reportSize');
const reportDate = byId('reportDate');
const reportTypeBadge = byId('reportTypeBadge');
const vendorsCount = byId('vendorsCount');
const vendorsGrid = byId('vendorsGrid');
const detailsList = byId('detailsList');
const reportTabs = document.querySelectorAll('.report-tab');
const detectionPanel = byId('detectionPanel');
const detailsPanel = byId('detailsPanel');

const COOKIE_NAME = 'scancore_history';
let mode = 'file';
let currentFile = null;
let currentFileDetection = null;
let pollToken = 0;
let fileSelectionToken = 0;
let lastReport = null;

fileInput.accept = uploadAccept;

function setStatus(text, color = '#72d6ff') {
  status.style.color = color;
  status.dataset.message = text;
  status.textContent = t(text);
}

function showModal(title, target, percent, text) {
  scanModal.hidden = false;
  modalTitle.dataset.message = title;
  modalTitle.textContent = t(title);
  modalTarget.textContent = target;
  progressFill.style.width = percent + '%';
  modalStatus.dataset.message = text;
  modalStatus.textContent = t(text);
  modalPercent.textContent = Math.round(percent) + '%';
}

function hideModal() {
  scanModal.hidden = true;
}

function getReportPath(type, id) {
  const safeId = encodeURIComponent(id || '');
  if (type === 'url') return '/gui/url/' + safeId;
  if (type === 'domain') return '/gui/domain/' + safeId;
  if (type === 'ip_address' || type === 'ip-address') return '/gui/ip-address/' + safeId;
  return '/gui/file/' + safeId;
}

function showScanner(updateUrl = true) {
  pollToken++;
  fileSelectionToken++;
  lastReport = null;
  document.dispatchEvent(new CustomEvent('scancore:reset'));
  hideModal();
  setStatus('');
  reportView.hidden = true;
  scannerView.hidden = false;
  if (updateUrl && location.pathname !== '/') {
    history.pushState({}, '', '/');
  }
}

function closeMenu() {
  accountDropdown.hidden = true;
  accountBtn.setAttribute('aria-expanded', 'false');
}

function readHistory() {
  try {
    const saved = localStorage.getItem(COOKIE_NAME);
    if (saved !== null) return parseHistory(saved);
  } catch {}
  const match = document.cookie.split('; ').find((row) => row.startsWith(COOKIE_NAME + '='));
  if (!match) return [];
  try {
    return parseHistory(decodeURIComponent(match.slice(COOKIE_NAME.length + 1)));
  } catch {
    return [];
  }
}

function writeHistory(items) {
  const trimmed = items.slice(0, 12);
  try {
    localStorage.setItem(COOKIE_NAME, JSON.stringify(trimmed));
    document.cookie = COOKIE_NAME + '=; max-age=0; path=/; SameSite=Lax';
  } catch {
    setStatus('Не удалось сохранить историю в браузере', '#ffae70');
  }
  renderHistory();
}

function saveToHistory(entry) {
  const items = readHistory().filter((item) => item.id !== entry.id);
  items.unshift(entry);
  writeHistory(items);
}

function renderHistory() {
  historyList.replaceChildren();
  const items = readHistory();
  if (!items.length) {
    historyList.append(label('div', 'dropdown-empty', 'Пока нет проверок'));
    return;
  }
  for (const item of items) {
    const button = element('button', 'dropdown-item');
    const name = element('span', 'history-name', item.name);
    name.title = item.name;
    button.type = 'button';
    const state = item.malicious > 0 ? 'danger' : item.total > 0 ? 'clean' : 'empty';
    const text = item.total > 0 ? item.malicious + '/' + item.total : t('Нет данных');
    button.append(name, element('span', 'history-badge ' + state, text));
    button.addEventListener('click', () => { closeMenu(); openSavedItem(item); });
    historyList.append(button);
  }
}

function formatBytes(bytes) {
  if (!bytes || Number.isNaN(bytes)) return '—';
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(2) + ' KB';
  return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
}

function formatDate(unix) {
  if (!unix) return t('Нет данных');
  return new Date(unix * 1000).toLocaleString(getLocale(), {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

function renderPendingVendors(note) {
  const banner = element('div', 'waiting-empty');
  banner.append(element('span', 'summary-spinner'), element('span', '', t(note)));
  vendorsGrid.append(banner);
  for (let index = 0; index < 12; index++) {
    const row = element('div', 'vendor-row');
    row.append(element('span', 'waiting-bar name'), element('span', 'waiting-bar status'));
    vendorsGrid.append(row);
  }
}

function analyzedCategories(type) {
  return type === 'file' ? ['malicious', 'suspicious', 'undetected'] : ['malicious', 'suspicious', 'undetected', 'harmless'];
}

function getAnalyzedTotal(stats, results, type) {
  const categories = analyzedCategories(type);
  const total = categories.reduce((sum, category) => sum + (stats[category] || 0), 0);
  return total || Object.values(results || {}).filter(info => categories.includes(info.category)).length;
}

function vendorRow(name, info) {
  const states = {
    malicious: ['danger', '⚠ ', 'Malicious'],
    suspicious: ['suspicious', '! ', 'Suspicious'],
    undetected: ['clean', '✓ ', 'Undetected'],
    harmless: ['clean', '✓ ', 'Clean'],
    'type-unsupported': ['muted', '', 'Unable to process file type'],
    timeout: ['muted', '', 'Timeout'],
    'confirmed-timeout': ['muted', '', 'Timeout'],
    failure: ['muted', '', '—']
  };
  const [state, prefix, fallback] = states[info.category] || ['muted', '', '—'];
  const result = ['malicious', 'suspicious'].includes(info.category) || !states[info.category] ? info.result : null;
  const row = element('div', 'vendor-row');
  row.append(element('span', 'vendor-name', name), element('span', 'vendor-status ' + state, prefix + (result || t(fallback))));
  return row;
}

function formatReportType(report) {
  const tag = String(report.typeLabel || report.type || 'file').trim().toLowerCase();
  const labels = { peexe: 'EXE', pedll: 'DLL', javascript: 'JS', vbscript: 'VBS', powershell: 'PS1', python: 'PY', text: 'TXT', gzip: 'GZ', bzip2: 'BZ2', '7zip': '7Z', macho: 'MACH-O' };
  if (Object.hasOwn(labels, tag)) return labels[tag];
  if (report.type && report.type !== 'file') return { url: 'URL', domain: 'DOMAIN', ip_address: 'IP', 'ip-address': 'IP' }[report.type] || 'FILE';
  if (tag !== 'file' && /^[a-z0-9]{1,5}$/.test(tag)) return tag.toUpperCase();
  const extension = fileExtension(report.originalName || report.name);
  return extension && extension.length <= 6 ? extension.toUpperCase() : 'FILE';
}

function renderReport(report, updateUrl = true) {
  lastReport = report;
  const {
    name,
    hash,
    stats,
    results,
    size,
    date,
    tags,
    vtUrl,
    reputation,
    isPending,
    pendingText
  } = report;

  const entries = Object.entries(results || {}).sort((a, b) => {
    const rank = { malicious: 0, suspicious: 1, undetected: 2, harmless: 3, 'type-unsupported': 5, timeout: 6, 'confirmed-timeout': 6, failure: 7 };
    const ra = rank[a[1].category] ?? 4;
    const rb = rank[b[1].category] ?? 4;
    if (ra !== rb) return ra - rb;
    return a[0].localeCompare(b[0]);
  });

  const malicious = stats.malicious || 0;
  const suspicious = stats.suspicious || 0;
  const flagged = malicious + suspicious;
  const analyzedEntries = entries.filter(([, info]) => analyzedCategories(report.type).includes(info.category));
  const total = getAnalyzedTotal(stats, results, report.type);
  const deg = total > 0 ? Math.min(360, (flagged / total) * 360) : 0;

  scoreNum.textContent = flagged;
  scoreTotal.textContent = total > 0 ? '/ ' + total : (isPending ? '/ ...' : '/ 0');
  communityScore.textContent = reputation ?? 0;

  summaryBanner.classList.remove('danger', 'pending', 'reveal', 'empty');
  scoreRing.classList.remove('pending');

  if (isPending) {
    scoreNum.style.color = '#9cb8ff';
    scoreRing.style.background = '';
    scoreRing.classList.add('pending');
    summaryBanner.hidden = true;
    summarySpinner.hidden = true;
    bannerProgress.hidden = true;
  } else {
    summaryBanner.hidden = false;
    void summaryBanner.offsetWidth;
    summaryBanner.classList.add('reveal');
    summarySpinner.hidden = true;
    bannerProgress.hidden = true;

    if (flagged > 0) {
      scoreNum.style.color = '#ff6b7b';
      scoreRing.style.background = 'conic-gradient(#ff6b7b ' + deg + 'deg, #2a2f47 0deg)';
      summaryBanner.classList.add('danger');
      summaryText.textContent = t('{flagged} из {total} антивирусов отметили объект как подозрительный или вредоносный', { flagged, total });
    } else if (total === 0) {
      scoreNum.style.color = '#a5b0c4';
      scoreRing.style.background = '#344050';
      summaryBanner.classList.add('empty');
      summaryText.textContent = t('Нет результатов проверки. Нельзя оценить этот объект.');
    } else {
      scoreNum.style.color = '#26c485';
      scoreRing.style.background = 'conic-gradient(#26c485 360deg, #26c485 360deg)';
      summaryText.textContent = t('Ни один антивирус не отметил этот объект как вредоносный');
    }
  }

  vtExternalLink.href = vtUrl || 'https://www.virustotal.com';
  reportHash.textContent = hash || t('Подготовка хэша...');
  reportName.textContent = name || '—';
  reportSize.textContent = formatBytes(size);
  reportDate.textContent = isPending ? t('В процессе...') : formatDate(date);
  const displayType = formatReportType(report);
  reportTypeBadge.textContent = displayType;
  reportTypeBadge.title = report.typeDescription || displayType;
  reportTypeBadge.style.fontSize = displayType.length > 4 ? '11px' : '';

  reportTags.innerHTML = '';
  (tags || []).slice(0, 6).forEach((tag) => {
    const chip = document.createElement('span');
    chip.className = 'tag-chip';
    chip.textContent = tag;
    reportTags.appendChild(chip);
  });

  vendorsCount.textContent = isPending
    ? (analyzedEntries.length ? t('{count} готово · сканирование...', { count: analyzedEntries.length }) : t('Ожидание...'))
    : t('{count} проверок', { count: total });
  vendorsGrid.innerHTML = '';

  if (isPending && !entries.length) {
    renderPendingVendors('Антивирусы начали проверку, результаты появятся здесь автоматически...');
  } else {
    for (const [vendor, info] of entries) vendorsGrid.append(vendorRow(vendor, info));
  }


  const detailItems = [
    ['Имя / цель', name || '—'],
    ['SHA-256 / ID', hash || '—'],
    ['Тип', displayType],
    ['Размер', formatBytes(size)],
    ['Статус', t(isPending ? 'Анализ выполняется' : 'Завершено')],
    ['Malicious', String(malicious)],
    ['Suspicious', String(suspicious)],
    ['Undetected', String(stats.undetected || 0)],
    ['Harmless', String(stats.harmless || 0)],
    ['Дата проверки', isPending ? t('В процессе...') : formatDate(date)]
  ];

  detailsList.replaceChildren();
  for (const [key, value] of detailItems) {
    const row = element('div', 'detail-row');
    row.append(label('span', 'detail-key', key), element('span', 'detail-val', value));
    detailsList.append(row);
  }


  if (updateUrl && hash) {
    const reportPath = getReportPath(report.type, hash);
    if (location.pathname !== reportPath) {
      history.pushState({ type: report.type, id: hash }, '', reportPath);
    }
  }

  scannerView.hidden = true;
  reportView.hidden = false;
  document.dispatchEvent(new CustomEvent('scancore:report', { detail: report }));
}

function normalizeObject(obj, fallbackName) {
  const attrs = obj.attributes || {};
  const id = obj.id || '';
  const type = obj.type || 'file';
  const stats = attrs.last_analysis_stats || {};
  const results = attrs.last_analysis_results || {};
  const name = attrs.meaningful_name || attrs.url || fallbackName || id;
  const vtUrl = 'https://www.virustotal.com' + getReportPath(type, attrs.sha256 || id);


  return {
    id,
    type,
    name,
    hash: attrs.sha256 || id,
    stats,
    results,
    size: attrs.size || 0,
    date: attrs.last_analysis_date || null,
    tags: attrs.tags || [],
    typeLabel: attrs.type_tag || type,
    typeDescription: attrs.type_description || '',
    reputation: attrs.reputation || 0,
    vtUrl,
    isPending: false
  };
}

function rememberReport(report, kind, name = report.name) {
  saveToHistory({
    id: report.hash || report.id,
    kind,
    type: report.type,
    name,
    malicious: (report.stats.malicious || 0) + (report.stats.suspicious || 0),
    total: getAnalyzedTotal(report.stats, report.results, report.type),
    date: report.date
  });
}

async function pollAnalysis(analysisId, targetName, targetType, initialSize = 0, initialHash = '', token = ++pollToken, fileDetection = null) {
  if (targetType === 'url' && !initialHash) initialHash = getUrlId(targetName);
  hideModal();
  const base = {
    id: initialHash || analysisId, type: targetType, name: targetName, fileDetection,
    hash: initialHash, stats: {}, results: {}, size: initialSize, date: null, tags: [],
    typeLabel: targetType === 'url' ? 'URL' : 'FILE', reputation: 0,
    vtUrl: initialHash ? 'https://www.virustotal.com' + getReportPath(targetType, initialHash) : 'https://www.virustotal.com',
    isPending: true, pendingText: 'В очереди VirusTotal... Ожидание ответа антивирусов'
  };
  renderReport(base, Boolean(initialHash));

  for (let attempt = 0; attempt < 60; attempt++) {
    if (token !== pollToken) return;
    const json = await scanRequest('analysis', { id: analysisId });
    if (token !== pollToken) return;
    const attrs = json.data?.attributes || {};
    const hash = targetType === 'file' ? json.meta?.file_info?.sha256 || initialHash : initialHash;
    const results = attrs.results || {};
    const done = Object.values(results).filter(info => analyzedCategories(targetType).includes(info.category)).length;
    let report = {
      ...base, id: hash || analysisId, hash: hash || analysisId,
      stats: attrs.stats || {}, results, size: json.meta?.file_info?.size || initialSize,
      date: attrs.date || Math.floor(Date.now() / 1000), isPending: attrs.status !== 'completed',
      vtUrl: hash ? 'https://www.virustotal.com' + getReportPath(targetType, hash) : base.vtUrl,
      pendingText: attrs.status === 'queued' ? 'Файл в очереди... Ожидание ответа антивирусов'
        : done ? t('Анализ выполняется... Проверено движков: {count}', { count: done }) : 'Анализ выполняется... Ожидание ответа антивирусов'
    };
    if (attrs.status === 'completed') {
      if (targetType === 'file' && hash) {
        try {
          const saved = await scanRequest('file-report', { hash });
          if (saved.data) report = normalizeObject(saved.data, targetName);
        } catch {}
      }
      if (token !== pollToken) return;
      if (targetType === 'file') Object.assign(report, { originalName: targetName, fileDetection });
      renderReport(report, Boolean(hash));
      rememberReport(report, targetType === 'url' ? 'url-report' : hash ? 'file-report' : 'analysis', targetName);
      return;
    }
    renderReport(report, Boolean(hash));
    await new Promise(resolve => setTimeout(resolve, 1500));
  }
  throw new Error('Превышено время ожидания анализа');
}

async function openSavedItem(item, updateUrl = true) {
  const token = ++pollToken;
  try {
    showModal('Загрузка отчёта', item.name, 45, 'Запрос данных с сервера...');
    const kind = item.type === 'file' && /^[a-f0-9]{32,64}$/i.test(item.id) ? 'file-report' : item.kind;
    if (!['file-report', 'url-report', 'domain-report', 'ip-report', 'search'].includes(kind)) {
      await pollAnalysis(item.id, item.name, item.type || 'file', 0, '', token);
      return;
    }
    const key = kind === 'file-report' ? 'hash' : kind === 'search' ? 'query' : 'id';
    const json = await scanRequest(kind, { [key]: item.id });
    if (token !== pollToken) return;
    const data = kind === 'search' ? json.data?.[0] : json.data;
    if (!data) throw new Error('Отчёт не найден');
    hideModal();
    renderReport(normalizeObject(data, item.name), updateUrl);
  } catch (error) {
    if (token !== pollToken) return;
    showScanner(false);
    setStatus(error.message || 'Не удалось открыть отчёт', '#ffae70');
  }
}

async function getFileSha256(file) {
  const buffer = await file.arrayBuffer();
  const hashBuffer = await crypto.subtle.digest('SHA-256', buffer);
  return Array.from(new Uint8Array(hashBuffer))
    .map(byte => byte.toString(16).padStart(2, '0'))
    .join('');
}

async function setFile(file) {
  if (!file || !scanModal.hidden) return;
  const selection = ++fileSelectionToken;
  currentFile = null;
  currentFileDetection = null;
  setStatus('Определяю тип файла…');
  try {
    const inspection = await inspectUpload(file);
    if (selection !== fileSelectionToken) return;
    if (inspection.error) { setStatus(inspection.error, '#ffae70'); return; }
    currentFile = file;
    currentFileDetection = inspection.detection;
    setStatus('');
    startScan();
  } catch {
    if (selection === fileSelectionToken) setStatus('Не удалось прочитать файл. Выберите его ещё раз.', '#ffae70');
  }
}

async function scanFile(file, fileDetection, token) {
  const hash = await getFileSha256(file);
  if (token !== pollToken) return;
  showModal('Проверка в базе', file.name, 30, 'Поиск готового отчёта...');
  let saved;
  try { saved = await scanRequest('file-report', { hash }); }
  catch (error) { if (error.status !== 404) throw error; }
  if (token !== pollToken) return;
  if (saved) {
    if (!saved.data) throw new Error('Сервер вернул пустой отчёт');
    const report = { ...normalizeObject(saved.data, file.name), originalName: file.name, fileDetection };
    rememberReport(report, 'file-report', file.name);
    hideModal();
    renderReport(report);
    return;
  }
  showModal('Отправка на проверку', file.name, 45, 'Загрузка файла на сервер...');
  const form = new FormData();
  form.append('file', file);
  const json = await scanRequest('file', {}, { method: 'POST', body: form });
  if (token !== pollToken) return;
  await pollAnalysis(json.data.id, file.name, 'file', file.size, hash, token, fileDetection);
}

async function startScan() {
  if (!scanModal.hidden) return;
  const value = targetInput.value.trim();
  if (mode === 'file' && !currentFile) {
    setStatus('Добавьте файл для проверки', '#ffae70');
    return;
  }
  if (mode !== 'file' && !value) {
    setStatus(mode === 'url' ? 'Введите URL, домен или IP-адрес для проверки' : 'Введите хэш файла или поисковый запрос', '#ffae70');
    return;
  }
  const scanMode = mode;
  const token = ++pollToken;
  const target = scanMode === 'file' ? currentFile.name : value;
  setStatus('');
  showModal('Отправка на проверку', target, 25, 'Загрузка данных на сервер...');
  try {
    if (scanMode === 'file') {
      await scanFile(currentFile, currentFileDetection, token);
    } else if (scanMode === 'url') {
      const url = getScanUrl(value);
      const json = await postJson('/api/scan?mode=url', { query: url });
      if (token !== pollToken) return;
      await pollAnalysis(json.data.id, url, 'url', 0, '', token);
    } else {
      showModal('Поиск отчёта', value, 60, 'Получение данных из VirusTotal...');
      const json = await scanRequest('search', { query: value });
      if (token !== pollToken) return;
      if (!Array.isArray(json.data) || !json.data.length) throw new Error('По этому запросу ничего не найдено');
      const report = normalizeObject(json.data[0], value);
      rememberReport(report, report.type === 'file' ? 'file-report' : 'search');
      hideModal();
      renderReport(report);
    }
  } catch (error) {
    if (token !== pollToken) return;
    showScanner();
    setStatus(error.message || 'Не удалось связаться с сервером', '#ffae70');
  }
}

fileInput.addEventListener('change', () => {
  const file = fileInput.files[0];
  fileInput.value = '';
  setFile(file);
});

filePanel.addEventListener('dragover', (e) => {
  e.preventDefault();
  filePanel.classList.add('dragover');
});

filePanel.addEventListener('dragleave', () => {
  filePanel.classList.remove('dragover');
});

filePanel.addEventListener('drop', (e) => {
  e.preventDefault();
  filePanel.classList.remove('dragover');
  setFile(e.dataTransfer.files[0]);
});

function updateScanMode() {
  filePanel.hidden = mode !== 'file';
  inputPanel.hidden = mode === 'file';
  if (mode === 'file') return;
  const settings = mode === 'url'
    ? ['Проверка ссылки', 'Вставьте URL, домен или IP-адрес для анализа', 'Введите URL, домен или IP-адрес', 'link']
    : ['Поиск отчёта', 'Введите хэш файла или поисковый запрос', 'Введите хэш файла или поисковый запрос', 'search'];
  const [title, description, placeholder, icon] = settings;
  panelTitle.textContent = t(title);
  panelDesc.textContent = t(description);
  targetInput.placeholder = t(placeholder);
  panelIcon.src = '/assets/icons/' + icon + '.svg';
}

for (const tab of tabs) {
  tab.addEventListener('click', () => {
    for (const button of tabs) {
      const selected = button === tab;
      button.classList.toggle('active', selected);
      button.setAttribute('aria-selected', String(selected));
    }
    mode = tab.dataset.mode;
    fileSelectionToken++;
    setStatus('');
    updateScanMode();
    if (mode !== 'file') targetInput.focus();
  });
}

reportTabs.forEach((tab) => {
  tab.addEventListener('click', () => {
    reportTabs.forEach((t) => t.classList.remove('active'));
    tab.classList.add('active');
    const isDetection = tab.dataset.rtab === 'detection';
    detectionPanel.hidden = !isDetection;
    detailsPanel.hidden = isDetection;
  });
});

scanBtn.addEventListener('click', startScan);

targetInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') startScan();
});

headerSearch.addEventListener('keydown', (e) => {
  const query = headerSearch.value.trim();
  if (e.key !== 'Enter' || !query) return;
  showScanner();
  document.querySelector('[data-mode="search"]').click();
  targetInput.value = query;
  startScan();
});

brandHome.addEventListener('click', (e) => {
  e.preventDefault();
  showScanner();
});

backToScanBtn.addEventListener('click', () => showScanner());

clearHistoryBtn.addEventListener('click', () => {
  writeHistory([]);
});

accountBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  const isOpen = !accountDropdown.hidden;
  accountDropdown.hidden = isOpen;
  accountBtn.setAttribute('aria-expanded', String(!isOpen));
});

document.addEventListener('click', (e) => {
  if (!e.target.closest('.account-menu')) closeMenu();
});

window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    closeMenu();
    return;
  }

  if ((e.ctrlKey || e.metaKey) && e.code === 'KeyK') {
    e.preventDefault();
    if (headerSearch.offsetParent !== null) {
      headerSearch.focus();
      headerSearch.select();
    } else {
      showScanner();
      document.querySelector('[data-mode="search"]').click();
    }
  }
});

copyLinkBtn.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(location.href);
    copyLinkBtn.textContent = t('Скопировано');
    setTimeout(() => { copyLinkBtn.textContent = t('Копировать ссылку'); }, 1500);
  } catch {
    prompt(t('Скопируйте ссылку:'), location.href);
  }
});

function handleRoute() {
  const match = location.pathname.match(/^\/gui\/(file|url|domain|ip-address)\/(.+)$/);
  if (!match) {
    showScanner(false);
    return;
  }

  const routeType = match[1];
  const id = decodeURIComponent(match[2]);
  const kinds = { file: 'file-report', url: 'url-report', domain: 'domain-report', 'ip-address': 'ip-report' };
  openSavedItem({ id, type: routeType === 'ip-address' ? 'ip_address' : routeType, kind: kinds[routeType], name: id }, false);
}


window.addEventListener('popstate', handleRoute);

renderHistory();
handleRoute();
document.addEventListener('scancore:language', () => {
  renderHistory();
  updateScanMode();
  status.textContent = t(status.dataset.message || '');
  modalTitle.textContent = t(modalTitle.dataset.message || 'Загрузка и проверка');
  modalStatus.textContent = t(modalStatus.dataset.message || 'Отправка на сервер...');
  if (lastReport && !reportView.hidden) renderReport(lastReport, false);
});

function getUrlId(value) {
  const bytes = new TextEncoder().encode(value);
  return btoa(Array.from(bytes, byte => String.fromCharCode(byte)).join(''))
    .replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}

function parseHistory(value) {
  try {
    const items = JSON.parse(value);
    if (!Array.isArray(items)) return [];
    return items.filter(item => item && typeof item.id === 'string' && typeof item.name === 'string').slice(0, 12);
  } catch { return []; }
}

function getScanUrl(value) {
  try {
    const url = new URL(value.includes('://') ? value : 'https://' + value);
    if ((url.protocol === 'http:' || url.protocol === 'https:') && !url.username && !url.password) return url.href;
  } catch {}
  throw new Error('Введите корректный HTTP или HTTPS адрес');
}
