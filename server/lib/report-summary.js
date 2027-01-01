import { responseText } from './ai-language.js';
import { fileExtension } from '../../public/scripts/file-types.js';

const completedCategories = ['malicious', 'suspicious', 'undetected', 'harmless'];
const flaggedCategories = ['malicious', 'suspicious'];
const toolLabel = /hack[\s._-]*tool|crack|risk[\s._-]*ware|keygen|(?:^|[^a-z])(?:pua|pup)(?:[^a-z]|$)|potentially[\s._-]*unwanted/i;
const heuristicLabel = /(?:^|[^a-z])(?:heur|generic|gen(?=[^a-z]|$)|suspicious)/i;
const threatLabel = /(?:^|[^a-z])(?:trojan(?:spy|psw|ransom|downloader|dropper)?|(?:info|password)?stealer|(?:async|nj|quasar|darkcomet)?rat|ransom(?:ware)?|(?:coin|crypto)?miner|banker|backdoor|keylogger|spyware|rootkit|worm|agenttesla|redline|vidar|lumma|remcos|netwire)(?=[^a-z]|$)/i;
const archiveExtension = /^(?:rar|zip|7z|tar|gz|gzip|bz2|xz|tgz|tbz2|zst|cab|lz|lzma|iso|img)$/i;

function detectionKind(result) {
  if (!result.result) return 'тип не указан';
  return heuristicLabel.test(result.result) ? 'эвристическая метка' : 'сигнатурная метка';
}

export function summarizeReport(analysis) {
  if (!analysis) return null;
  const results = analysis.results;
  const statsCount = completedCategories.reduce((total, category) => total + (analysis.stats[category] || 0), 0);
  const checked = Math.max(statsCount, results.filter(result => completedCategories.includes(result.category)).length);
  const flaggedResults = results.filter(result => flaggedCategories.includes(result.category));
  const detections = Math.max((analysis.stats.malicious || 0) + (analysis.stats.suspicious || 0), flaggedResults.length);
  const explicitThreats = flaggedResults.filter(result => threatLabel.test(result.result || '') && !heuristicLabel.test(result.result || '')).length;
  const isArchive = archiveExtension.test(analysis.extension || fileExtension(analysis.name || ''));
  return { checked, detections, isPending: analysis.isPending, isArchive, explicitThreats, reportedFlaggedEngines: flaggedResults.length, heuristicLabels: flaggedResults.filter(result => heuristicLabel.test(result.result || '')).length, toolLabels: flaggedResults.filter(result => toolLabel.test(result.result || '')).length };
}

export function allowedReportVerdicts(analysis) {
  const facts = summarizeReport(analysis);
  if (!facts?.checked) return [];
  if (!facts.detections) return [facts.isPending ? 'insufficient_data' : 'safe'];
  return [facts.detections >= 5 || facts.explicitThreats ? 'dangerous' : 'suspicious'];
}

export function asksForVerdict(message) {
  const text = message.normalize('NFKC').toLowerCase().replace(/\p{Cf}/gu, '').replace(/\s+/g, ' ');
  if (/^(?:что (?:такое|значит|означает)|объясни (?:термин|понятие)|що (?:таке|значить|означає|означають)|поясни (?:термін|поняття)|what (?:is|does))\s/.test(text)) return false;
  if (/^\s*(?:(?:ну|так|в итоге|зрештою)[, ]+)?(?:вердикт|безопасно|безопасен|опасен|опасно|скачивать|запускать|безпечно|безпечний|небезпечно|завантажувати|запускати|verdict)\s*[?!.]*\s*$/.test(text)) return true;
  if (/^(?:безопасен|безопасна|опасен|опасна)\s+ли\s+(?:файл|он|она|программа)/.test(text)) return true;
  if (/^(?:чи\s+)?(?:безпечний|безпечна|небезпечний|небезпечна)\s+(?:цей\s+)?(?:файл|він|вона|програма)/.test(text)) return true;
  if (/(?:можна|варто|рекомендуєш|радиш|безпечно).{0,70}(?:завантаж|скач|запуск|встанов|відкр|використ)|(?:файл|він|це|його|програм\p{L}*).{0,45}(?:безпечн|небезпечн|вірус)|(?:дай|винеси|покажи|потрібен).{0,30}(?:вердикт|висновок)|(?:оціни|переоціни|оцінка).{0,40}(?:файл|ризик|безпек|його|звіт)|що.{0,20}робити.{0,40}(?:файл|ним)/u.test(text)) return true;
  return /(?:можно|стоит|стоит ли|безопасно ли|рекомендуешь|советуешь).{0,70}(?:скач|качат|запус|установ|откры|использ)|(?:файл|он|это|его|программ\p{L}*).{0,45}(?:безопасен|безопасна|безопасно|опасен|опасна|вирус\p{L}*)|(?:дай|вынеси|покажи|нужен).{0,30}вердикт|(?:оцени|переоцени|оценка).{0,40}(?:файл|риск|безопасност|его|отч[её]т)|(?:так|итог|вс[её].таки).{0,20}можно|что.{0,20}делать.{0,40}(?:файл|ним)|\b(?:is (?:it|this) safe|safe to (?:download|run|install)|can i (?:download|run|install)|give .{0,20}verdict)\b/u.test(text);
}

export function reportAssessment(verdict, analysis, language = 'uk', category = '') {
  const facts = summarizeReport(analysis);
  const tally = responseText(facts.isPending ? 'По частичному отчёту срабатываний: {detections} из {checked} завершённых проверок.' : 'По завершённому отчёту срабатываний: {detections} из {checked} завершённых проверок.', language, facts);
  const conclusions = {
    safe: 'По текущему отчёту угроз не обнаружено. Это не 100% гарантия безопасности.',
    suspicious: 'Срабатываний мало. Для эвристических меток и софта вроде читов, спуферов, патчеров и лоадеров возможны ложные срабатывания, но этот отчёт их не подтверждает. 100% гарантии безопасности нет — запуск на ваш страх и риск.',
    dangerous: 'Высокий риск вредоносного поведения по числу срабатываний или конкретным меткам угроз. Запуск не рекомендуется.',
    insufficient_data: 'Проверка ещё идёт, детектов пока нет. Дождитесь завершения для итогового вердикта.'
  };
  const reasons = [tally];
  const flagged = analysis.results.filter(result => flaggedCategories.includes(result.category));
  for (const result of flagged.slice(0, 4)) {
    const label = result.result || responseText('метка не передана', language);
    reasons.push(responseText('{engine}: «{label}» — {kind} (по названию).', language, { engine: result.engine, label: label.slice(0, 240) + (label.length > 240 ? '…' : ''), kind: responseText(detectionKind(result), language) }));
  }
  if (facts.detections < 5 && facts.reportedFlaggedEngines < facts.detections) reasons.push(responseText('Не все сработавшие движки и метки переданы в отчёте; отсутствующие данные не додумываются.', language));
  const lines = [responseText(conclusions[verdict], language)];
  if (facts.isPending && verdict !== 'insufficient_data') lines.push(responseText('Проверка ещё идёт; это предварительная оценка.', language));
  if (facts.isArchive || category === 'archive') lines.push(responseText('Проверен именно архив, а не файлы .exe/.bat/.dll внутри него. Проверьте их отдельно.', language));
  return { explanation: lines.join('\n'), reasons };
}
