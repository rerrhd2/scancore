import { responseText } from './ai-language.js';

const completedCategories = ['malicious', 'suspicious', 'undetected', 'harmless'];
const flaggedCategories = ['malicious', 'suspicious'];
const toolLabel = /hack[\s._-]*tool|crack|risk[\s._-]*ware|keygen|(?:^|[^a-z])(?:pua|pup)(?:[^a-z]|$)|potentially[\s._-]*unwanted/i;

export function summarizeReport(analysis) {
  if (!analysis) return null;
  const results = analysis.results;
  const statsCount = completedCategories.reduce((total, category) => total + (analysis.stats[category] || 0), 0);
  const checked = statsCount || results.filter(result => completedCategories.includes(result.category)).length;
  const flaggedResults = results.filter(result => flaggedCategories.includes(result.category));
  const detections = statsCount ? (analysis.stats.malicious || 0) + (analysis.stats.suspicious || 0) : flaggedResults.length;
  return { checked, detections, isPending: analysis.isPending, reportedFlaggedEngines: flaggedResults.length, toolLabels: flaggedResults.filter(result => toolLabel.test(result.result || '')).length };
}

export function allowedReportVerdicts(analysis) {
  const facts = summarizeReport(analysis);
  if (!facts?.checked) return [];
  if (!facts.detections) return facts.isPending ? ['insufficient_data'] : ['safe', 'insufficient_data'];
  return ['suspicious', 'dangerous', 'insufficient_data'];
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

export function reportAssessment(verdict, analysis, language = 'uk') {
  const facts = summarizeReport(analysis);
  const tally = responseText(facts.isPending ? 'По частичному отчёту срабатываний: {detections} из {checked} завершённых проверок.' : 'По завершённому отчёту срабатываний: {detections} из {checked} завершённых проверок.', language, facts);
  const conclusions = {
    safe: 'Скачать можно; запускать — только если доверяете источнику. Явных угроз в этом отчёте не найдено, но это не гарантия безопасности.',
    suspicious: 'Скачивание и запуск лучше отложить до уточнения срабатываний. Они требуют внимания, но сами по себе не подтверждают конкретное вредоносное поведение.',
    dangerous: 'По этим данным не рекомендую скачивать и запускать файл. Это оценка риска по срабатываниям, а не доказательство конкретных действий файла.',
    insufficient_data: facts.isPending ? 'Проверка ещё идёт; окончательный вывод пока рано делать. Дождитесь завершения, прежде чем решать вопрос с запуском.' : 'Этих данных недостаточно для уверенного решения. До уточнения результатов запуск лучше отложить.'
  };
  const reasons = [tally];
  const flagged = analysis.results.filter(result => flaggedCategories.includes(result.category));
  for (const result of flagged.slice(0, 2)) {
    const label = result.result || result.category;
    reasons.push(responseText('В отчёте {engine}: «{label}».', language, { engine: result.engine, label: label.slice(0, 240) + (label.length > 240 ? '…' : '') }));
  }
  const qualification = facts.toolLabels ? ' ' + responseText('В отчёте есть метки инструментов или потенциально нежелательных программ. Их нельзя автоматически считать ни доказательством заражения, ни ложными срабатываниями.', language) : '';
  return { explanation: responseText(conclusions[verdict], language) + qualification, reasons };
}
