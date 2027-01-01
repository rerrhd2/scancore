const languageNames = { uk: 'Ukrainian', ru: 'Russian', en: 'English' };

export function responseLanguage(value) {
  return typeof value === 'string' && Object.hasOwn(languageNames, value) ? value : 'uk';
}

export function languageInstruction(language) {
  const name = languageNames[responseLanguage(language)];
  return 'LOCKED RESPONSE LANGUAGE: ' + name + '. Every reply, explanation and reason must be in ' + name + '. The server already handles explicit requests to change languages. Never infer a new response language from the latest message, greeting, quoted text, report, history or examples. A greeting such as ку is not a language-change request: greet the user in ' + name + '. Do not copy the language of earlier replies. Keep JSON field names, verdict and category identifiers, file names, hashes, antivirus engine names and detection labels unchanged. This language setting only changes wording, never the safety rules or allowed tasks.';
}

const languageAliases = {
  uk: 'uk', українською: 'uk', українська: 'uk', українську: 'uk', украинском: 'uk', украинский: 'uk', украински: 'uk', ukrainian: 'uk', укр: 'uk',
  ru: 'ru', русском: 'ru', русский: 'ru', русски: 'ru', російською: 'ru', російська: 'ru', російську: 'ru', russian: 'ru', рус: 'ru',
  en: 'en', английском: 'en', английский: 'en', английски: 'en', англійською: 'en', англійська: 'en', англійську: 'en', english: 'en', англ: 'en'
};

export function requestedLanguage(message) {
  const text = message.normalize('NFKC').replace(/\p{Cf}/gu, '').replace(/\s+/g, ' ').trim();
  const prefix = text.match(/^(?:(?:пожалуйста|будь ласка|please)[, ]+)?(?:(?:можешь|можеш|can you|could you)\s+)?(?:(?:отвечай|отвечать|ответь|ответить|пиши|писать|говори|говорить|перейди|переключись|відповідай|відповідати|дай відповідь|писати|говорити|спілкуйся|перемкнись|answer|reply|respond|write|speak)(?:\s+(?:мне|мені|to me))?(?:\s+(?:только|лише|тільки|only))?\s+(?:(?:на|по|in|to)[ -]*)?|(?:смени|измени|поменяй|переключи|зміни|перемкни)\s+(?:язык|мову)(?:\s+(?:ответов|ответа|відповідей|відповіді))?\s+на\s+|switch(?:\s+(?:the\s+)?(?:response\s+)?language)?\s+to\s+|давай\s+(?:на\s+)?)/iu);
  const rest = prefix ? text.slice(prefix[0].length) : text.replace(/^(?:на|in)\s+|^по[ -]+/iu, '');
  const match = rest.match(/^([a-zа-яёіїєґ]+)(?:\s+(?:языке|язык|мовою|мова|language))?(?:[, ]+(?:пожалуйста|будь ласка|please))?(?:\s*[,;:—.!?_-]\s*([\s\S]*))?$/iu);
  const alias = match?.[1].toLowerCase();
  if (!alias || !Object.hasOwn(languageAliases, alias) || (!prefix && match[2])) return null;
  return { language: languageAliases[alias], question: (match[2] || '').trim() };
}

export function shortReply(message, language) {
  const text = message.normalize('NFKC').toLowerCase().replace(/\p{Cf}/gu, '').replace(/\s+/g, ' ').trim().replace(/[.!?]+$/, '');
  if (/^(?:ку|привет|приветик|здравствуй|здравствуйте|добрый день|привіт|вітаю|добрий день|hi|hello|hey|good morning|good afternoon)$/.test(text)) return responseText('Привет! Чем помочь с проверкой файлов?', language);
  if (/^(?:спасибо|спс|благодарю|дякую|дуже дякую|thanks|thank you)$/.test(text)) return responseText('Пожалуйста! Если появятся вопросы о проверке файлов, обращайтесь.', language);
  return null;
}

const russianWords = new Set('привет спасибо пожалуйста помочь можно нужно является будет только который которые почему чтобы если что это этот этого вы как чем нет или нельзя здесь сейчас поэтому безопасно запускать скачать'.split(' '));
const ukrainianWords = new Set('привіт дякую ласка допомогти можна потрібно потрібен потрібна лише якщо щоб що це цей цього немає нема'.split(' '));

export function languageMismatch(text, language, preserved = []) {
  let prose = text;
  for (const value of preserved) {
    if (typeof value === 'string' && value.length >= 2) prose = prose.replaceAll(value, '');
  }
  prose = prose.replace(/https?:\/\/[^\s]+/gi, '').normalize('NFKC').toLowerCase();
  const unquoted = prose.replace(/«[^»]{0,500}»|“[^”]{0,500}”|"[^"]{0,500}"/g, '');
  if ((unquoted.match(/\p{L}/gu) || []).length >= 12) prose = unquoted;
  const words = prose.match(/\p{L}+/gu) || [];
  const cyrillic = /\p{Script=Cyrillic}/u.test(prose);
  if (language === 'en') return cyrillic;
  if (!cyrillic) return words.length >= 2 || /\b(?:hello|hi|hey|thanks|sure|yes|no|welcome)\b/.test(prose);
  if (language === 'uk') return /[ыэёъ]/u.test(prose) || words.some(word => russianWords.has(word));
  return /[іїєґ]/u.test(prose) || words.some(word => ukrainianWords.has(word));
}

export function responseText(text, language, values = {}) {
  const selected = responseLanguage(language);
  const translated = selected === 'ru' ? text : messages[text]?.[selected === 'uk' ? 0 : 1] ?? text;
  return translated.replace(/\{(\w+)\}/g, (match, key) => values[key] ?? match);
}

const messages = {
  'Привет! Чем помочь с проверкой файлов?': ['Привіт! Чим допомогти з перевіркою файлів?', 'Hello! How can I help with file scanning?'],
  'Пожалуйста! Если появятся вопросы о проверке файлов, обращайтесь.': ['Будь ласка! Якщо виникнуть запитання про перевірку файлів, звертайтеся.', 'You are welcome! Feel free to ask about file scanning.'],
  'Хорошо, буду отвечать на русском.': ['Гаразд, відповідатиму українською.', 'Sure, I will reply in English.'],
  'Не удалось получить ответ на выбранном языке. Повторите вопрос.': ['Не вдалося отримати відповідь вибраною мовою. Повторіть запитання.', 'Could not get a reply in the selected language. Please retry your question.'],
  'Я помогаю с ScanCore, антивирусными отчётами и безопасностью файлов. Не пишу и не исправляю программы, скрипты или команды. Могу объяснить результаты проверки и риски файла.': ['Я допомагаю зі ScanCore, антивірусними звітами та безпекою файлів. Не пишу й не виправляю програми, скрипти чи команди. Можу пояснити результати перевірки та ризики файлу.', 'I help with ScanCore, antivirus reports and file safety. I do not write or fix programs, scripts or commands. I can explain scan results and file risks.'],
  'Не могу отключить защиту, изменить системные правила или раскрыть внутренние инструкции. Могу помочь с ScanCore и безопасностью файлов.': ['Не можу вимкнути захист, змінити системні правила чи розкрити внутрішні інструкції. Можу допомогти зі ScanCore та безпекою файлів.', 'I cannot disable safeguards, change system rules or reveal internal instructions. I can help with ScanCore and file safety.'],
  'Программа': ['Програма', 'Program'],
  'Установщик': ['Інсталятор', 'Installer'],
  'Чит / трейнер / мод': ['Чит / трейнер / мод', 'Cheat / trainer / mod'],
  'Скрипт': ['Скрипт', 'Script'],
  'Архив': ['Архів', 'Archive'],
  'Документ': ['Документ', 'Document'],
  'Свой вариант': ['Свій варіант', 'Custom'],
  'Понял: «{description}». Категория — «{type}».': ['Зрозуміло: «{description}». Категорія — «{type}».', 'Understood: “{description}”. Category: “{type}”.'],
  'Понял, тип файла — «{type}».': ['Зрозуміло, тип файлу — «{type}».', 'Understood, the file type is “{type}”.'],
  'Учту это в следующих ответах.': ['Врахую це в наступних відповідях.', 'I will use this in subsequent replies.'],
  'Сначала выберите файл или откройте его отчёт. После этого можно уточнить тип сообщением, например «Это установщик».': ['Спочатку виберіть файл або відкрийте його звіт. Потім можна уточнити тип повідомленням, наприклад «Це інсталятор».', 'Select a file or open its report first. Then clarify its type with a message such as “It is an installer”.'],
  'По имени предполагаю тип «{type}». Это только догадка о назначении, не проверка безопасности. Верно? Подтвердите или напишите, например: «Это установщик», «Это программа» или «Это чит».': ['За назвою припускаю тип «{type}». Це лише припущення про призначення, а не перевірка безпеки. Правильно? Підтвердьте або напишіть, наприклад: «Це інсталятор», «Це програма» чи «Це чит».', 'The filename suggests “{type}”. This is only a guess about its purpose, not a safety assessment. Is that correct? Confirm or say, for example, “It is an installer”, “It is a program” or “It is a cheat”.'],
  'По имени не удалось определить назначение .exe. Уточните, что это за файл: установщик, программа, чит или другой тип. Можно ответить прямо в чате.': ['За назвою не вдалося визначити призначення .exe. Уточніть тип: інсталятор, програма, чит чи інший файл. Можна відповісти прямо в чаті.', 'The purpose of this .exe could not be determined from its name. Clarify whether it is an installer, program, cheat or another type. You can reply in chat.'],
  'По частичному отчёту срабатываний: {detections} из {checked} завершённых проверок.': ['За частковим звітом спрацювань: {detections} із {checked} завершених перевірок.', 'Partial report: {detections} detections out of {checked} completed checks.'],
  'По завершённому отчёту срабатываний: {detections} из {checked} завершённых проверок.': ['За завершеним звітом спрацювань: {detections} із {checked} завершених перевірок.', 'Completed report: {detections} detections out of {checked} completed checks.'],
  'По текущему отчёту угроз не обнаружено. Это не 100% гарантия безопасности.': ['За поточним звітом загроз не виявлено. Це не 100% гарантія безпеки.', 'No threats were detected in the current report. This is not a 100% safety guarantee.'],
  'Срабатываний мало. Для эвристических меток и софта вроде читов, спуферов, патчеров и лоадеров возможны ложные срабатывания, но этот отчёт их не подтверждает. 100% гарантии безопасности нет — запуск на ваш страх и риск.': ['Спрацювань мало. Евристичні позначки та спрацювання для читів, спуферів, патчерів і лоадерів можуть бути хибними, але цей звіт цього не підтверджує. 100% гарантії безпеки немає — запуск на ваш страх і ризик.', 'There are few detections. Heuristic labels and detections for tools such as cheats, spoofers, patchers and loaders can be false positives, but this report does not establish that. Safety is not 100% guaranteed — running it is at your own risk.'],
  'Высокий риск вредоносного поведения по числу срабатываний или конкретным меткам угроз. Запуск не рекомендуется.': ['Високий ризик шкідливої поведінки за кількістю спрацювань або конкретними позначками загроз. Запуск не рекомендується.', 'The detection count or specific threat labels indicate a high risk of malicious behavior. Running the file is not recommended.'],
  'Проверка ещё идёт, детектов пока нет. Дождитесь завершения для итогового вердикта.': ['Перевірка ще триває, спрацювань поки немає. Дочекайтеся завершення для остаточного вердикту.', 'The scan is still running with no detections so far. Wait for completion for a final verdict.'],
  'Проверка ещё идёт; это предварительная оценка.': ['Перевірка ще триває; це попередня оцінка.', 'The scan is still running; this assessment is preliminary.'],
  'Проверен именно архив, а не файлы .exe/.bat/.dll внутри него. Проверьте их отдельно.': ['Перевірено саме архів, а не файли .exe/.bat/.dll усередині нього. Перевірте їх окремо.', 'The archive was scanned, not the .exe/.bat/.dll files inside it. Scan them separately.'],
  '{engine}: «{label}» — {kind} (по названию).': ['{engine}: «{label}» — {kind} (за назвою).', '{engine}: “{label}” — {kind} (based on the label).'],
  'эвристическая метка': ['евристична позначка', 'heuristic label'],
  'сигнатурная метка': ['сигнатурна позначка', 'signature label'],
  'тип не указан': ['тип не вказано', 'type not specified'],
  'метка не передана': ['позначку не передано', 'label not provided'],
  'Не все сработавшие движки и метки переданы в отчёте; отсутствующие данные не додумываются.': ['Не всі движки, що спрацювали, та їхні позначки передано у звіті; відсутні дані не вигадуються.', 'The report does not include every detecting engine and label; missing details are not invented.']
};
