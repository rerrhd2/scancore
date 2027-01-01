import { detectFileType, fileCategories } from './file-types.js';
import { byId, element, label as uiLabel, postJson } from './ui.js';
import { t, getLanguage } from './i18n.js';

const launcher = byId('assistantLauncher');
const unread = byId('assistantUnread');
const panel = byId('assistantPanel');
const dragHandle = byId('assistantDragHandle');
const scrim = byId('assistantScrim');
const expandButton = byId('assistantExpand');
const expandIcon = byId('assistantExpandIcon');
const restoreIcon = byId('assistantRestoreIcon');
const fileName = byId('assistantFileName');
const fileStatus = byId('assistantFileStatus');
const fileOptions = byId('assistantFileOptions');
const category = byId('assistantCategory');
const customCategory = byId('assistantCustomCategory');
const categoryStatus = byId('assistantCategoryStatus');
const purposeStatus = byId('assistantFilePurpose');
const typeActions = byId('assistantTypeActions');
const thread = byId('assistantMessages');
const welcome = byId('assistantWelcome');
const welcomeText = byId('assistantWelcomeText');
const suggestions = byId('assistantSuggestions');
const notice = byId('assistantNotice');
const form = byId('assistantForm');
const input = byId('assistantInput');
const sendButton = byId('assistantSend');
const stopButton = byId('assistantStop');
const hint = byId('assistantHint');
const announcement = byId('assistantAnnouncement');
const labels = { safe: 'Низкий риск по отчёту', suspicious: 'Требует внимания', dangerous: 'Высокий риск по отчёту', insufficient_data: 'Недостаточно данных' };
const actions = { safe: 'Скачать можно, запускать — с осторожностью', suspicious: 'Запуск лучше отложить', dangerous: 'Не рекомендую скачивать и запускать', insufficient_data: 'Сначала дождитесь данных или уточните детекты' };
const analyzedCategories = ['malicious', 'suspicious', 'undetected', 'harmless'];
const layoutKey = 'scancore_assistant_layout_v1';
const inertElements = new Map();
let report = null;
let reportKey = '';
let history = [];
let evaluations = [];
let activeRequest = null;
let requestSerial = 0;
let fullscreen = false;
let launcherPosition = null;
let panelPosition = null;
let suppressLauncherClickUntil = 0;
let previousFocus = null;
let stickToBottom = true;
let categoryConfirmed = true;
let categorySource = 'auto';
let detectedType = null;
let typeQuestion = null;
let filePurpose = '';
let noticeState = { text: '', tone: 'info', retry: null };
let replyLanguage = getLanguage();

function currentFileName() {
  return report?.originalName || report?.name || '';
}

function validCategory(change) {
  return change && Object.hasOwn(fileCategories, change.id) && (change.description == null || (typeof change.description === 'string' && change.description.length <= 300)) && (change.id !== 'custom' || (typeof change.customCategory === 'string' && change.customCategory.trim().length > 0 && change.customCategory.length <= 100));
}

function applyCategory(change, source = 'user', confirmed = true) {
  category.value = change.id;
  customCategory.value = change.id === 'custom' ? change.customCategory.trim() : '';
  filePurpose = change.description?.trim() || '';
  categorySource = source;
  categoryConfirmed = confirmed;
  history = [];
  refresh();
}

function showTypeQuestion(text) {
  if (!typeQuestion?.article.isConnected) {
    typeQuestion = makeMessage('assistant', text);
    typeQuestion.label.textContent = t('ScanCore · тип файла');
    typeQuestion.label.dataset.i18n = 'ScanCore · тип файла';
  } else {
    typeQuestion.bubble.querySelector('p').textContent = text;
  }
  if (panel.hidden) unread.hidden = false;
  scrollToEnd();
}

function categoryName() {
  return category.value === 'custom' ? customCategory.value.trim() || t('неизвестный тип') : t(fileCategories[category.value]);
}

function typeQuestionText() {
  return t('Предполагаемый тип: «{type}». Подтвердите назначение или напишите, например: «Это установщик», «Это программа», «Это чит» либо «Тип: расширение браузера». Предположение не говорит о безопасности файла.', { type: categoryName() });
}

function confirmedTypeText() {
  return t('Тип уточнён: «{type}». Его можно снова изменить через список или чат.', { type: categoryName() });
}

function snapshot() {
  if (!report) return null;
  return {
    type: 'file', name: currentFileName(),
    size: Number.isSafeInteger(report.size) && report.size > 0 ? report.size : null,
    hash: /^(?:[a-f0-9]{32}|[a-f0-9]{40}|[a-f0-9]{64})$/i.test(report.hash || '') ? report.hash : null,
    stats: { ...(report.stats || {}) },
    results: Object.entries(report.results || {}).map(([engine, info]) => ({ engine, category: info.category, result: info.result || null })),
    isPending: Boolean(report.isPending), date: report.date || null
  };
}

function analyzedCount(data) {
  if (!data) return 0;
  const count = analyzedCategories.reduce((total, name) => total + (Number(data.stats[name]) || 0), 0);
  return count || data.results.filter(result => analyzedCategories.includes(result.category)).length;
}

function signature(data) {
  if (!data) return '';
  const { date, ...stable } = data;
  stable.results = [...stable.results].sort((first, second) => first.engine.localeCompare(second.engine));
  stable.stats = Object.fromEntries(Object.entries(stable.stats).sort(([first], [second]) => first.localeCompare(second)));
  return JSON.stringify({ ...stable, fileCategory: category.value, customCategory: customCategory.value.trim(), filePurpose, categoryConfirmed });
}

function scrollToEnd(force = false) {
  if (force || stickToBottom) thread.scrollTop = thread.scrollHeight;
}

function setNotice(text = '', tone = 'info', retry = null) {
  noticeState = { text, tone, retry };
  notice.replaceChildren();
  notice.hidden = !text;
  notice.dataset.tone = tone;
  if (!text) return;
  notice.appendChild(document.createTextNode(t(text)));
  if (retry) {
    const button = uiLabel('button', '', 'Повторить');
    button.type = 'button';
    button.addEventListener('click', () => sendMessage(retry.text, retry.node));
    notice.appendChild(button);
  }
}

function refresh() {
  const data = snapshot();
  const count = analyzedCount(data);
  const busy = Boolean(activeRequest && activeRequest.kind !== 'classification');
  const needsCategory = Boolean(report && category.value === 'custom' && !customCategory.value.trim());
  fileName.textContent = currentFileName() || t(report ? 'Отчёт о файле' : 'Файл пока не выбран');
  fileName.title = fileName.textContent;
  fileStatus.textContent = !report ? t('Вопросы о ScanCore и безопасности файлов')
    : !count ? t('Пока нет результатов — вердикт ещё недоступен')
      : report.isPending ? t('Анализ идёт · готово проверок: {count}', { count }) : t('Проверка завершена · {count} проверок', { count });

  fileOptions.hidden = !report;
  customCategory.hidden = !report || category.value !== 'custom';
  category.disabled = busy;
  customCategory.disabled = busy;
  categoryStatus.hidden = !report;
  const origin = categorySource === 'model' ? t('Предположение ИИ по имени') : categorySource === 'user' ? t('Выбрано вами')
    : categorySource === 'filename' ? t('Предположение по имени') : detectedType?.source === 'signature' ? t('Определено по заголовку')
      : detectedType?.extension ? t('Автоопределение: .{extension}', { extension: detectedType.extension }) : t('Тип нужно уточнить');
  categoryStatus.textContent = origin + ' → ' + categoryName() + '. ' + t(categoryConfirmed ? 'Можно изменить в чате.' : 'Подтвердите или уточните в чате.');
  purposeStatus.hidden = !report || !filePurpose;
  purposeStatus.textContent = filePurpose ? t('Со слов пользователя: {purpose}', { purpose: filePurpose }) : '';

  purposeStatus.title = purposeStatus.textContent;
  typeActions.hidden = !report || categoryConfirmed;
  for (const button of typeActions.querySelectorAll('button')) button.disabled = busy;
  sendButton.disabled = busy || !input.value.trim();
  stopButton.hidden = !activeRequest;
  form.setAttribute('aria-busy', String(Boolean(activeRequest)));
  hint.textContent = t(busy ? 'Nemotron готовит ответ…' : activeRequest?.kind === 'classification' ? 'Уточняю тип .exe. Вы уже можете написать сообщение.' : needsCategory ? 'Укажите категорию или напишите её в чат' : 'Enter — отправить · Shift+Enter — новая строка');
  welcomeText.textContent = t(report ? 'Тип файла определяется автоматически. Можно уточнить его сообщением «Это установщик», спросить о скачивании или разобрать результаты проверки.' : 'Помогу с ScanCore, проверкой файлов и результатами антивирусов. Программы и скрипты не пишу.');
  const prompts = report ? ['Можно скачивать?', 'Объясни детекты', 'Что делать дальше?'] : ['Как проверить файл?', 'Что значат детекты?', 'Что значит 0 детектов?'];
  [...suggestions.querySelectorAll('button')].forEach((button, index) => {
    button.textContent = t(prompts[index]);
    button.disabled = busy || needsCategory;
  });
  const currentSignature = signature(data);
  for (const evaluation of evaluations) {
    const stale = evaluation.signature !== currentSignature;
    const stage = t(evaluation.pending ? 'Предварительно' : 'По завершённой проверке');
    evaluation.node.textContent = stage + ' · ' + t('{count} проверок', { count: evaluation.count }) + (stale ? ' · ' + t('данные или категория изменились, оценка относится к прежнему контексту') : '');
    evaluation.node.dataset.stale = String(stale);
  }
}

function makeMessage(role, text = '') {
  welcome.hidden = true;
  const article = element('article', 'assistant-message');
  article.dataset.role = role;
  const roleLabel = uiLabel('span', 'assistant-message-label', role === 'user' ? 'Вы' : 'NVIDIA · Nemotron');
  const bubble = element('div', 'assistant-bubble');
  if (text) bubble.append(element('p', 'assistant-message-text', text));
  article.append(roleLabel, bubble);
  thread.append(article);
  scrollToEnd(role === 'user');
  return { article, bubble, label: roleLabel };
}

function makeThinking() {
  const message = makeMessage('assistant');
  const dots = element('div', 'assistant-thinking');
  dots.setAttribute('aria-label', t('Помощник готовит ответ'));
  dots.dataset.i18nLabel = 'Помощник готовит ответ';
  for (let index = 0; index < 3; index++) dots.append(element('span'));
  message.bubble.append(dots);
  scrollToEnd();
  return message.article;
}

function addReply(payload, data) {
  const message = makeMessage('assistant', payload.reply);
  let note;
  if (payload.refusal || payload.categoryChange) {
    const key = payload.refusal ? 'ScanCore · правила помощника' : 'ScanCore · тип файла';
    message.label.dataset.i18n = key;
    message.label.textContent = t(key);
  }
  if (payload.verdict) {
    const verdict = element('div', 'assistant-verdict');
    verdict.dataset.verdict = payload.verdict;
    verdict.append(uiLabel('span', 'assistant-verdict-badge', labels[payload.verdict]), uiLabel('p', 'assistant-verdict-title', actions[payload.verdict]));
    message.bubble.prepend(verdict);
    note = element('span', 'assistant-snapshot-note');
    evaluations.push({ node: note, pending: data.isPending, count: analyzedCount(data), signature: signature(data) });
  }
  if (payload.reasons.length) {
    const list = element('ul', 'assistant-reasons');
    for (const reason of payload.reasons) list.append(element('li', '', reason));
    message.bubble.append(list);
  }
  if (note) message.bubble.append(note);
  const tools = element('div', 'assistant-message-tools');
  const copy = uiLabel('button', 'assistant-copy', 'Копировать');
  copy.type = 'button';
  copy.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(payload.reply + (payload.reasons.length ? '\n\n' + payload.reasons.join('\n') : ''));
      copy.dataset.i18n = 'Скопировано';
      copy.textContent = t('Скопировано');
      setTimeout(() => { copy.dataset.i18n = 'Копировать'; copy.textContent = t('Копировать'); }, 1800);
    } catch { setNotice('Не удалось скопировать автоматически. Можно выделить текст ответа вручную.'); }
  });
  tools.append(copy);
  message.article.append(tools);
  if (panel.hidden) unread.hidden = false;
  scrollToEnd();
}

function boundedHistory() {
  const selected = [];
  let length = 0;
  for (let index = history.length - 1; index >= 0 && selected.length < 12; index -= 1) {
    const item = history[index];
    if (length + item.content.length > 10000) break;
    selected.unshift(item);
    length += item.content.length;
  }
  if (selected[0]?.role === 'assistant') selected.shift();
  return selected;
}

function cancelRequest(text = '') {
  if (!activeRequest) return;
  const cancelled = activeRequest;
  requestSerial += 1;
  clearTimeout(cancelled.timeout);
  cancelled.controller.abort();
  cancelled.thinking?.remove();
  if (cancelled.node) { cancelled.node.label.dataset.i18n = 'Вы · запрос остановлен'; cancelled.node.label.textContent = t('Вы · запрос остановлен'); }
  activeRequest = null;
  if (text) setNotice(text, 'info', cancelled.node ? { text: cancelled.text, node: cancelled.node } : null);
  refresh();
}

function clearConversation(text = '') {
  cancelRequest();
  replyLanguage = getLanguage();
  history = [];
  evaluations = [];
  typeQuestion = null;
  thread.replaceChildren(welcome);
  welcome.hidden = false;
  input.value = '';
  input.style.height = '';
  unread.hidden = true;
  stickToBottom = true;
  setNotice(text);
  refresh();
}

function chatData(data = snapshot()) {
  return { language: replyLanguage, category: report ? category.value : 'application', customCategory: customCategory.value.trim(), categoryConfirmed, filePurpose: report ? filePurpose : '', context: '', analysis: data };
}

function beginRequest(kind, details = {}) {
  const controller = new AbortController();
  const serial = ++requestSerial;
  const timeout = setTimeout(() => controller.abort(), 60000);
  activeRequest = { kind, controller, serial, timeout, ...details };
  refresh();
  return activeRequest;
}

function finishRequest(request) {
  clearTimeout(request.timeout);
  if (request.serial === requestSerial) { activeRequest = null; refresh(); }
}

async function sendMessage(text, reuse = null) {
  text = text.trim();
  if (!text) return;
  if (text.length > 2000) { setNotice('Сократите сообщение до 2000 символов.', 'error'); return; }
  if (activeRequest?.kind === 'classification') cancelRequest();
  if (activeRequest) return;
  const data = snapshot();
  const previousMessages = boundedHistory();
  const node = reuse?.article.isConnected ? reuse : makeMessage('user', text);
  node.label.dataset.i18n = 'Вы';
  node.label.textContent = t('Вы');
  if (input.value.trim() === text) { input.value = ''; input.style.height = ''; }
  setNotice();
  const thinking = makeThinking();
  const request = beginRequest('chat', { thinking, text, node });
  const { controller, serial } = request;
  try {
    const payload = await postJson('/api/chat', { ...chatData(data), message: text, history: previousMessages }, controller.signal);
    if (serial !== requestSerial) return;
    if (!payload || typeof payload !== 'object') throw new Error('Сервер вернул пустой ответ. Попробуйте ещё раз.');

    if (typeof payload.reply !== 'string' || !payload.reply.trim() || payload.reply.length > 4000 || !Array.isArray(payload.reasons) || payload.reasons.length > 5 || payload.reasons.some(reason => typeof reason !== 'string' || reason.length > 400)) throw new Error('Модель вернула некорректный ответ. Попробуйте ещё раз.');
    if (payload.verdict !== null && !Object.hasOwn(labels, payload.verdict)) throw new Error('Модель не вернула корректную оценку. Попробуйте ещё раз.');
    if (payload.verdict && (!analyzedCount(data) || (data.isPending && payload.verdict === 'safe'))) throw new Error('Для такой оценки ещё нет данных. Дождитесь результатов антивирусной проверки.');
    if (payload.languageChange != null) {
      if (!['uk', 'ru', 'en'].includes(payload.languageChange)) throw new Error('Модель вернула некорректный ответ. Попробуйте ещё раз.');
      replyLanguage = payload.languageChange;
    }
    if (payload.categoryChange != null) {
      if (!report || !validCategory(payload.categoryChange) || payload.verdict !== null || payload.refusal) throw new Error('Не удалось применить новую категорию файла. Выберите её вручную.');
      applyCategory(payload.categoryChange);
      if (typeQuestion) showTypeQuestion(confirmedTypeText());
    }
    thinking.remove();
    addReply(payload, data);
    if (payload.refusal) {
      history = [];
    } else {
      history.push({ role: 'user', content: text }, { role: 'assistant', content: (payload.reply + (payload.reasons.length ? '\n' + payload.reasons.join('\n') : '')).slice(0, 4000) });
      history = history.slice(-12);
    }
  } catch (error) {
    if (serial !== requestSerial) return;
    thinking.remove();
    node.label.dataset.i18n = 'Вы · ответ не получен';
    node.label.textContent = t('Вы · ответ не получен');
    setNotice(error.name === 'AbortError' ? 'Время ожидания истекло. Можно повторить вопрос.' : error.message || 'Проверьте соединение и попробуйте снова.', 'error', { text, node });
  } finally {
    finishRequest(request);
  }
}

async function requestClassification() {
  if (!report || detectedType?.extension !== 'exe' || categoryConfirmed || activeRequest) return;
  const request = beginRequest('classification');
  const { controller, serial } = request;
  try {
    const payload = await postJson('/api/chat', { ...chatData(), intent: 'classify', history: [], categoryConfirmed: false }, controller.signal);
    if (serial !== requestSerial || categoryConfirmed) return;
    if (payload.refusal || typeof payload.reply !== 'string' || payload.reply.length > 4000 || !Object.hasOwn(payload, 'categorySuggestion')) throw new Error();

    if (payload.categorySuggestion != null) {
      if (!validCategory(payload.categorySuggestion) || payload.categorySuggestion.id === 'custom') throw new Error();
      applyCategory(payload.categorySuggestion, 'model', false);
    }
    showTypeQuestion(payload.categorySuggestion ? typeQuestionText() : t('По имени не удалось определить назначение .exe. Уточните тип файла в чате.'));
  } catch {
    if (serial === requestSerial && !categoryConfirmed) showTypeQuestion(t('Не удалось получить уточнение ИИ.') + ' ' + typeQuestionText());
  } finally {
    finishRequest(request);
  }
}

function viewport() {
  const view = window.visualViewport;
  return { left: view?.offsetLeft || 0, top: view?.offsetTop || 0, width: view?.width || innerWidth, height: view?.height || innerHeight };
}

function place(element, left, top) {
  const view = viewport();
  const bounds = element.getBoundingClientRect();
  element.style.left = Math.max(view.left + 12, Math.min(left, view.left + view.width - bounds.width - 12)) + 'px';
  element.style.top = Math.max(view.top + 12, Math.min(top, view.top + view.height - bounds.height - 12)) + 'px';
  element.style.right = 'auto';
  element.style.bottom = 'auto';
}

function relativePosition(element) {
  const view = viewport();
  const bounds = element.getBoundingClientRect();
  return { x: Math.max(0, Math.min(1, (bounds.left - view.left - 12) / Math.max(1, view.width - bounds.width - 24))), y: Math.max(0, Math.min(1, (bounds.top - view.top - 12) / Math.max(1, view.height - bounds.height - 24))) };
}

function restorePosition(element, position) {
  const view = viewport();
  const bounds = element.getBoundingClientRect();
  place(element, view.left + 12 + position.x * Math.max(0, view.width - bounds.width - 24), view.top + 12 + position.y * Math.max(0, view.height - bounds.height - 24));
}

function saveLayout() {
  try { localStorage.setItem(layoutKey, JSON.stringify({ launcher: launcherPosition, panel: panelPosition })); } catch {}
}

function positionPanel() {
  if (panel.hidden || fullscreen) return;
  if (panelPosition) { restorePosition(panel, panelPosition); return; }
  const anchor = launcher.getBoundingClientRect();
  const bounds = panel.getBoundingClientRect();
  const view = viewport();
  const above = anchor.top - bounds.height - 14;
  place(panel, anchor.right - bounds.width, above >= view.top + 12 ? above : anchor.bottom + 14);
}

function updateViewport() {
  const view = viewport();
  panel.classList.toggle('is-short', view.height < 560);
  panel.style.setProperty('--assistant-height', Math.max(180, Math.min(700, view.height - (view.width <= 480 ? 24 : 112))) + 'px');
  panel.style.setProperty('--assistant-viewport-width', view.width + 'px');
  panel.style.setProperty('--assistant-viewport-height', view.height + 'px');
  panel.style.setProperty('--assistant-viewport-left', view.left + 'px');
  panel.style.setProperty('--assistant-viewport-top', view.top + 'px');
  if (launcherPosition) restorePosition(launcher, launcherPosition);
  else {
    const bounds = launcher.getBoundingClientRect();
    place(launcher, view.left + view.width - bounds.width - 24, view.top + view.height - bounds.height - 24);
  }
  positionPanel();
}

function setFullscreen(value) {
  fullscreen = value;
  panel.classList.toggle('is-fullscreen', value);
  document.body.classList.toggle('assistant-fullscreen', value);
  scrim.hidden = !value;
  expandIcon.toggleAttribute('hidden', value);
  restoreIcon.toggleAttribute('hidden', !value);
  expandButton.setAttribute('aria-pressed', String(value));
  expandButton.setAttribute('aria-label', t(value ? 'Вернуть компактный чат' : 'Развернуть чат на весь экран'));
  expandButton.title = t(value ? 'Компактный режим' : 'На весь экран');
  panel.setAttribute('aria-modal', String(value));
  if (value) {
    for (const element of document.body.children) {
      if (element === panel || element === scrim || element.tagName === 'SCRIPT') continue;
      inertElements.set(element, element.inert);
      element.inert = true;
    }
  } else {
    for (const [element, wasInert] of inertElements) element.inert = wasInert;
    inertElements.clear();
  }
  updateViewport();
  scrollToEnd();
}

function openPanel() {
  previousFocus = document.activeElement;
  panel.hidden = false;
  launcher.setAttribute('aria-expanded', 'true');
  launcher.setAttribute('aria-label', t('Свернуть помощника NVIDIA'));
  unread.hidden = true;
  refresh();
  updateViewport();
  scrollToEnd(true);
  input.focus({ preventScroll: true });
}

function closePanel() {
  if (fullscreen) setFullscreen(false);
  panel.hidden = true;
  launcher.setAttribute('aria-expanded', 'false');
  launcher.setAttribute('aria-label', t('Открыть помощника NVIDIA'));
  const target = previousFocus?.isConnected && !previousFocus.closest('[inert]') ? previousFocus : launcher;
  target.focus({ preventScroll: true });
}

function bindDrag(handle, target, isLauncher) {
  let drag = null;
  handle.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0 || (!isLauncher && (fullscreen || event.target.closest('button, input, textarea, select, a')))) return;
    const bounds = target.getBoundingClientRect();
    drag = { pointerId: event.pointerId, startX: event.clientX, startY: event.clientY, left: bounds.left, top: bounds.top, moved: false };
    handle.setPointerCapture(event.pointerId);
  });
  handle.addEventListener('pointermove', event => {
    if (!drag || event.pointerId !== drag.pointerId) return;
    const deltaX = event.clientX - drag.startX;
    const deltaY = event.clientY - drag.startY;
    if (!drag.moved && Math.hypot(deltaX, deltaY) < 6) return;
    drag.moved = true;
    handle.dataset.dragging = 'true';
    event.preventDefault();
    place(target, drag.left + deltaX, drag.top + deltaY);
  });
  const finish = event => {
    if (!drag || event.pointerId !== drag.pointerId) return;
    const moved = drag.moved;
    drag = null;
    delete handle.dataset.dragging;
    if (handle.hasPointerCapture(event.pointerId)) handle.releasePointerCapture(event.pointerId);
    if (!moved) return;
    if (isLauncher) {
      suppressLauncherClickUntil = performance.now() + 400;
      launcherPosition = relativePosition(launcher);
      positionPanel();
    } else panelPosition = relativePosition(panel);
    saveLayout();
  };
  handle.addEventListener('pointerup', finish);
  handle.addEventListener('pointercancel', finish);
  handle.addEventListener('lostpointercapture', finish);
  handle.addEventListener('keydown', event => {
    if (!event.altKey || event.target !== handle || (!isLauncher && fullscreen)) return;
    const directions = { ArrowLeft: [-16, 0], ArrowRight: [16, 0], ArrowUp: [0, -16], ArrowDown: [0, 16] };
    const direction = directions[event.key];
    if (!direction) return;
    event.preventDefault();
    const bounds = target.getBoundingClientRect();
    place(target, bounds.left + direction[0], bounds.top + direction[1]);
    if (isLauncher) { launcherPosition = relativePosition(launcher); positionPanel(); }
    else panelPosition = relativePosition(panel);
    saveLayout();
  });
}

launcher.addEventListener('click', () => {
  if (performance.now() < suppressLauncherClickUntil) return;
  if (panel.hidden) openPanel();
  else closePanel();
});
byId('assistantClose').addEventListener('click', closePanel);
scrim.addEventListener('click', closePanel);
expandButton.addEventListener('click', () => setFullscreen(!fullscreen));
byId('assistantNewChat').addEventListener('click', () => {
  clearConversation();
  if (report && !categoryConfirmed) showTypeQuestion(typeQuestionText());
  announcement.textContent = t('Начат новый диалог.');
  input.focus({ preventScroll: true });
});
stopButton.addEventListener('click', () => cancelRequest(activeRequest?.kind === 'classification' ? 'Уточнение остановлено. Тип можно выбрать вручную или написать в чате.' : 'Запрос остановлен. Можно повторить вопрос.'));
form.addEventListener('submit', event => { event.preventDefault(); sendMessage(input.value); });
input.addEventListener('input', () => {
  input.style.height = 'auto';
  input.style.height = Math.min(110, input.scrollHeight) + 'px';
  refresh();
});
input.addEventListener('keydown', event => {
  if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) { event.preventDefault(); sendMessage(input.value); }
});
thread.addEventListener('scroll', () => { stickToBottom = thread.scrollHeight - thread.scrollTop - thread.clientHeight < 80; });
suggestions.addEventListener('click', event => {
  const button = event.target.closest('button[data-question]');
  if (!button) return;
  const questions = report ? { start: 'Можно ли скачивать и запускать этот файл? Дай понятный вердикт по текущему отчёту.', detections: 'Объясни результаты антивирусов в отчёте. Что здесь важно и есть ли реальные признаки угрозы?', next: 'Что мне делать дальше с этим файлом, учитывая текущие результаты?' } : { start: 'Как проверить файл в ScanCore?', detections: 'Что значат детекты антивирусов и как читать отчёт?', next: 'Если у файла 0 детектов, можно ли его безопасно запускать?' };
  sendMessage(t(questions[button.dataset.question]));
});
const categoryChanged = () => {
  cancelRequest();
  categorySource = 'user';
  categoryConfirmed = category.value !== 'custom' || Boolean(customCategory.value.trim());
  filePurpose = category.value === 'custom' ? customCategory.value.trim() : '';
  history = [];
  setNotice('Категория изменена. Следующий вопрос будет оцениваться с новым контекстом.');
  if (categoryConfirmed && typeQuestion) showTypeQuestion(confirmedTypeText());
  refresh();
};
category.addEventListener('change', categoryChanged);
customCategory.addEventListener('input', refresh);
customCategory.addEventListener('change', categoryChanged);
typeActions.addEventListener('click', event => {
  const button = event.target.closest('button[data-category]');
  if (!button || !report) return;
  const confirmations = { installer: 'Это установщик', application: 'Это программа', cheat: 'Это чит' };
  sendMessage(t(confirmations[button.dataset.category]));
});
document.addEventListener('scancore:report', event => {
  const next = event.detail;
  if (next.type !== 'file') {
    if (report) { report = null; reportKey = ''; detectedType = null; categoryConfirmed = true; filePurpose = ''; clearConversation('Открыт не файловый отчёт. Можно задать общие вопросы.'); }
    refresh();
    return;
  }
  const nextKey = next.type + ':' + (next.hash || next.id || next.name);
  const continuingScan = report?.isPending && (next.originalName || next.name) === currentFileName() && (!report.size || !next.size || report.size === next.size);
  if (nextKey !== reportKey && !continuingScan) {
    const hadConversation = history.length > 0 || Boolean(activeRequest);
    report = next;
    reportKey = nextKey;
    detectedType = next.fileDetection || detectFileType(currentFileName());
    category.value = detectedType.category || 'custom';
    customCategory.value = category.value === 'custom' ? 'Неизвестный тип' : '';
    categorySource = detectedType.source === 'filename' ? 'filename' : 'auto';
    filePurpose = '';
    categoryConfirmed = !detectedType.requiresConfirmation && !detectedType.blocked;
    clearConversation(hadConversation ? 'Открыт другой файл. Для него начат отдельный диалог.' : '');
    if (!categoryConfirmed) {
      showTypeQuestion(typeQuestionText());
      requestClassification();
    }
  }
  report = next;
  reportKey = nextKey;
  refresh();
});
document.addEventListener('scancore:reset', () => {
  if (!report) return;
  report = null;
  reportKey = '';
  detectedType = null;
  categoryConfirmed = true;
  filePurpose = '';
  clearConversation();
  refresh();
});
document.addEventListener('keydown', event => {
  if (panel.hidden) return;
  if (event.key === 'Escape' && (fullscreen || panel.contains(event.target) || event.target === launcher)) {
    event.preventDefault();
    if (fullscreen) setFullscreen(false);
    else closePanel();
  }
  if (fullscreen && event.key === 'Tab') {
    const focusable = [...panel.querySelectorAll('button:not(:disabled), input:not(:disabled), textarea:not(:disabled), select:not(:disabled), [tabindex="0"]')].filter(element => element.getClientRects().length > 0);
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && (document.activeElement === first || !panel.contains(document.activeElement))) { event.preventDefault(); last?.focus(); }
    else if (!event.shiftKey && (document.activeElement === last || !panel.contains(document.activeElement))) { event.preventDefault(); first?.focus(); }
  }
});
dragHandle.tabIndex = 0;
dragHandle.title = t('Перетащите заголовок или используйте Alt + стрелки');
launcher.title = t('Помощник NVIDIA. Перетащите кружок или используйте Alt + стрелки');
bindDrag(launcher, launcher, true);
bindDrag(dragHandle, panel, false);
try {
  const saved = JSON.parse(localStorage.getItem(layoutKey) || 'null');
  const valid = position => position && Number.isFinite(position.x) && Number.isFinite(position.y) && position.x >= 0 && position.x <= 1 && position.y >= 0 && position.y <= 1;
  if (valid(saved?.launcher)) launcherPosition = saved.launcher;
  if (valid(saved?.panel)) panelPosition = saved.panel;
} catch {}
window.addEventListener('resize', updateViewport);
window.visualViewport?.addEventListener('resize', updateViewport);
window.visualViewport?.addEventListener('scroll', updateViewport);
document.addEventListener('scancore:language', () => {
  replyLanguage = getLanguage();
  if (activeRequest?.kind === 'chat') cancelRequest('Язык изменён. Повторите вопрос, чтобы получить ответ на выбранном языке.');
  refresh();
  setNotice(noticeState.text, noticeState.tone, noticeState.retry);
  launcher.setAttribute('aria-label', t(panel.hidden ? 'Открыть помощника NVIDIA' : 'Свернуть помощника NVIDIA'));
  launcher.title = t('Помощник NVIDIA. Перетащите кружок или используйте Alt + стрелки');
  dragHandle.title = t('Перетащите заголовок или используйте Alt + стрелки');
  expandButton.setAttribute('aria-label', t(fullscreen ? 'Вернуть компактный чат' : 'Развернуть чат на весь экран'));
  expandButton.title = t(fullscreen ? 'Компактный режим' : 'На весь экран');
  if (typeQuestion) showTypeQuestion(categoryConfirmed ? confirmedTypeText() : typeQuestionText());
});
refresh();
requestAnimationFrame(updateViewport);
