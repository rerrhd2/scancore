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
  'Скачать можно; запускать — только если доверяете источнику. Явных угроз в этом отчёте не найдено, но это не гарантия безопасности.': ['Завантажувати можна; запускати — лише якщо довіряєте джерелу. Явних загроз у цьому звіті не виявлено, але це не гарантія безпеки.', 'You can download it; only run it if you trust the source. This report found no clear threats, but that is not a safety guarantee.'],
  'Скачивание и запуск лучше отложить до уточнения срабатываний. Они требуют внимания, но сами по себе не подтверждают конкретное вредоносное поведение.': ['Завантаження й запуск краще відкласти до уточнення спрацювань. Вони потребують уваги, але самі собою не підтверджують конкретної шкідливої поведінки.', 'Postpone downloading and running it until the detections are clarified. They warrant attention, but do not by themselves confirm specific malicious behavior.'],
  'По этим данным не рекомендую скачивать и запускать файл. Это оценка риска по срабатываниям, а не доказательство конкретных действий файла.': ['За цими даними не рекомендую завантажувати й запускати файл. Це оцінка ризику за спрацюваннями, а не доказ конкретних дій файлу.', 'Based on these results, I do not recommend downloading or running the file. This is a risk assessment based on detections, not proof of specific file behavior.'],
  'Проверка ещё идёт; окончательный вывод пока рано делать. Дождитесь завершения, прежде чем решать вопрос с запуском.': ['Перевірка ще триває; остаточний висновок робити зарано. Дочекайтеся завершення, перш ніж вирішувати, чи запускати файл.', 'The scan is still running; it is too early for a final conclusion. Wait for it to finish before deciding whether to run the file.'],
  'Этих данных недостаточно для уверенного решения. До уточнения результатов запуск лучше отложить.': ['Цих даних недостатньо для впевненого рішення. До уточнення результатів запуск краще відкласти.', 'There is not enough data for a confident decision. Postpone running the file until the results are clarified.'],
  'В отчёте {engine}: «{label}».': ['У звіті {engine}: «{label}».', 'Reported by {engine}: “{label}”.'],
  'В отчёте есть метки инструментов или потенциально нежелательных программ. Их нельзя автоматически считать ни доказательством заражения, ни ложными срабатываниями.': ['У звіті є позначки інструментів або потенційно небажаних програм. Їх не можна автоматично вважати ані доказом зараження, ані хибними спрацюваннями.', 'The report includes tool or potentially unwanted program labels. These cannot automatically be treated as proof of infection or as false positives.']
};
