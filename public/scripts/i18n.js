const storageKey = 'scancore_language';
const locales = { uk: 'uk-UA', ru: 'ru-RU', en: 'en-US' };
let language = 'uk';

try {
  const saved = localStorage.getItem(storageKey);
  if (Object.hasOwn(locales, saved)) language = saved;
} catch {}

export function getLocale() {
  return locales[language];
}

export function getLanguage() {
  return language;
}

export function t(text, values = {}) {
  const translated = language === 'ru' ? text : messages[text]?.[language === 'uk' ? 0 : 1] ?? text;
  return translated.replace(/\{(\w+)\}/g, (match, key) => values[key] ?? match);
}

function translatePage() {
  document.documentElement.lang = language;
  const attributes = { i18n: null, i18nPlaceholder: 'placeholder', i18nTitle: 'title', i18nLabel: 'aria-label', i18nContent: 'content' };
  for (const [key, attribute] of Object.entries(attributes)) {
    const selector = 'data-' + key.replace(/[A-Z]/g, letter => '-' + letter.toLowerCase());
    for (const node of document.querySelectorAll('[' + selector + ']')) {
      node.dataset[key] ||= attribute ? node.getAttribute(attribute) : node.textContent;
      const text = t(node.dataset[key]);
      if (attribute) node.setAttribute(attribute, text);
      else node.textContent = text;
    }
  }
  document.getElementById('languageSelect').value = language;
}

function setLanguage(next) {
  if (!Object.hasOwn(locales, next)) return;
  language = next;
  try { localStorage.setItem(storageKey, language); } catch {}
  translatePage();
  document.dispatchEvent(new CustomEvent('scancore:language'));
}

const messages = {
  'Профиль': ['Профіль', 'Profile'],
  'Язык': ['Мова', 'Language'],
  'Язык интерфейса': ['Мова інтерфейсу', 'Interface language'],
  'История сканирования': ['Історія перевірок', 'Scan history'],
  'Очистить историю': ['Очистити історію', 'Clear history'],
  'Открыть VirusTotal': ['Відкрити VirusTotal', 'Open VirusTotal'],
  'Пока нет проверок': ['Перевірок ще немає', 'No scans yet'],
  'Нет данных': ['Немає даних', 'No data'],
  'Найти отчёт по хэшу': ['Знайти звіт за хешем', 'Find a report by hash'],
  'Поиск по хэшу файла': ['Пошук за хешем файлу', 'Search by file hash'],
  'Проверка файлов, ссылок и хэшей': ['Перевірка файлів, посилань і хешів', 'Scan files, links and hashes'],
  'Проверка файлов, ссылок и хэшей на основе данных VirusTotal.': ['Перевірка файлів, посилань і хешів за даними VirusTotal.', 'Scan files, links and hashes using VirusTotal data.'],
  'ScanCore — проверка файлов и ссылок': ['ScanCore — перевірка файлів і посилань', 'ScanCore — file and link scanner'],
  'Сканер угроз': ['Сканер загроз', 'Threat scanner'],
  'Тип проверки': ['Тип перевірки', 'Scan type'],
  'Файл': ['Файл', 'File'],
  'Поиск': ['Пошук', 'Search'],
  'Перетащите файл сюда': ['Перетягніть файл сюди', 'Drop a file here'],
  'или выберите его на устройстве': ['або виберіть його на пристрої', 'or select it on your device'],
  'Выбрать файл': ['Вибрати файл', 'Choose file'],
  'Программы, скрипты, архивы и документы до 32 МБ. Без фото, видео и аудио.': ['Програми, скрипти, архіви й документи до 32 МБ. Без фото, відео й аудіо.', 'Programs, scripts, archives and documents up to 32 MB. No images, video or audio.'],
  'Проверка ссылки': ['Перевірка посилання', 'Scan a link'],
  'Вставьте URL, домен или IP-адрес для анализа': ['Вставте URL, домен або IP-адресу для аналізу', 'Enter a URL, domain or IP address to scan'],
  'Введите URL, домен или IP-адрес': ['Введіть URL, домен або IP-адресу', 'Enter a URL, domain or IP address'],
  'Введите URL, домен или IP-адрес для проверки': ['Введіть URL, домен або IP-адресу для перевірки', 'Enter a URL, domain or IP address to scan'],
  'Введите хэш файла или поисковый запрос': ['Введіть хеш файлу або пошуковий запит', 'Enter a file hash or search query'],
  'Проверить': ['Перевірити', 'Scan'],
  'Репутация': ['Репутація', 'Reputation'],
  'Файл не отмечен как вредоносный': ['Файл не позначено як шкідливий', 'File is not flagged as malicious'],
  'Копировать ссылку': ['Копіювати посилання', 'Copy link'],
  'Новый скан': ['Нова перевірка', 'New scan'],
  'Размер': ['Розмір', 'Size'],
  'Последняя проверка': ['Остання перевірка', 'Last scan'],
  'Результаты': ['Результати', 'Results'],
  'Подробности': ['Подробиці', 'Details'],
  'Результаты антивирусов': ['Результати антивірусів', 'Antivirus results'],
  '{flagged} из {total} антивирусов отметили объект как подозрительный или вредоносный': ['{flagged} із {total} антивірусів позначили об’єкт як підозрілий або шкідливий', '{flagged} of {total} antivirus engines flagged this item as suspicious or malicious'],
  'Нет результатов проверки. Нельзя оценить этот объект.': ['Немає результатів перевірки. Оцінити цей об’єкт неможливо.', 'No scan results. This item cannot be assessed.'],
  'Ни один антивирус не отметил этот объект как вредоносный': ['Жоден антивірус не позначив цей об’єкт як шкідливий', 'No antivirus engine flagged this item as malicious'],
  'Подготовка хэша...': ['Підготовка хешу…', 'Preparing hash…'],
  'В процессе...': ['Триває…', 'In progress…'],
  '{count} готово · сканирование...': ['{count} готово · перевірка триває…', '{count} complete · scanning…'],
  'Ожидание...': ['Очікування…', 'Waiting…'],
  '{count} проверок': ['{count} перевірок', '{count} checks'],
  'Антивирусы начали проверку, результаты появятся здесь автоматически...': ['Антивіруси почали перевірку, результати з’являться тут автоматично…', 'Antivirus engines are scanning. Results will appear here automatically…'],
  'Имя / цель': ['Назва / ціль', 'Name / target'],
  'Тип': ['Тип', 'Type'],
  'Статус': ['Статус', 'Status'],
  'Анализ выполняется': ['Аналіз триває', 'Analysis in progress'],
  'Завершено': ['Завершено', 'Completed'],
  'Дата проверки': ['Дата перевірки', 'Scan date'],
  'Malicious': ['Шкідливий', 'Malicious'],
  'Suspicious': ['Підозрілий', 'Suspicious'],
  'Undetected': ['Не виявлено', 'Undetected'],
  'Harmless': ['Без загроз', 'Harmless'],
  'Clean': ['Без загроз', 'Clean'],
  'Unable to process file type': ['Тип файлу не підтримується', 'Unable to process file type'],
  'Timeout': ['Час очікування вичерпано', 'Timeout'],
  'В очереди VirusTotal... Ожидание ответа антивирусов': ['У черзі VirusTotal… Очікування відповіді антивірусів', 'Queued by VirusTotal… Waiting for antivirus engines'],
  'Файл в очереди... Ожидание ответа антивирусов': ['Файл у черзі… Очікування відповіді антивірусів', 'File queued… Waiting for antivirus engines'],
  'Анализ выполняется... Проверено движков: {count}': ['Аналіз триває… Перевірено рушіїв: {count}', 'Analysis in progress… Engines checked: {count}'],
  'Анализ выполняется... Ожидание ответа антивирусов': ['Аналіз триває… Очікування відповіді антивірусів', 'Analysis in progress… Waiting for antivirus engines'],
  'Загрузка отчёта': ['Завантаження звіту', 'Loading report'],
  'Запрос данных с сервера...': ['Запит даних із сервера…', 'Requesting data from server…'],
  'Отчёт не найден': ['Звіт не знайдено', 'Report not found'],
  'Определяю тип файла…': ['Визначаю тип файлу…', 'Detecting file type…'],
  'Добавьте файл для проверки': ['Додайте файл для перевірки', 'Add a file to scan'],
  'Отправка на проверку': ['Надсилання на перевірку', 'Submitting for analysis'],
  'Загрузка данных на сервер...': ['Завантаження даних на сервер…', 'Uploading data…'],
  'Проверка в базе': ['Перевірка в базі', 'Checking the database'],
  'Поиск готового отчёта...': ['Пошук готового звіту…', 'Looking for an existing report…'],
  'Загрузка файла на сервер...': ['Завантаження файлу на сервер…', 'Uploading file…'],
  'Поиск отчёта': ['Пошук звіту', 'Find a report'],
  'Получение данных из VirusTotal...': ['Отримання даних із VirusTotal…', 'Getting VirusTotal data…'],
  'По этому запросу ничего не найдено': ['За цим запитом нічого не знайдено', 'No results found for this query'],
  'Не удалось сохранить историю в браузере': ['Не вдалося зберегти історію в браузері', 'Could not save history in your browser'],
  'Превышено время ожидания анализа': ['Час очікування аналізу вичерпано', 'Analysis timed out'],
  'Не удалось открыть отчёт': ['Не вдалося відкрити звіт', 'Could not open report'],
  'Не удалось прочитать файл. Выберите его ещё раз.': ['Не вдалося прочитати файл. Виберіть його ще раз.', 'Could not read the file. Select it again.'],
  'Сервер вернул пустой отчёт': ['Сервер повернув порожній звіт', 'The server returned an empty report'],
  'Не удалось проверить файл в базе': ['Не вдалося перевірити файл у базі', 'Could not check the database'],
  'Ошибка загрузки файла': ['Помилка завантаження файлу', 'File upload failed'],
  'Ошибка проверки URL': ['Помилка перевірки URL', 'URL scan failed'],
  'Ошибка получения анализа': ['Помилка отримання аналізу', 'Could not get analysis results'],
  'Ошибка поиска': ['Помилка пошуку', 'Search failed'],
  'Не удалось связаться с сервером': ['Не вдалося зв’язатися із сервером', 'Could not connect to the server'],
  'Введите корректный HTTP или HTTPS адрес': ['Введіть коректну HTTP- або HTTPS-адресу', 'Enter a valid HTTP or HTTPS address'],
  'Выберите один файл для проверки.': ['Виберіть один файл для перевірки.', 'Select one file to scan.'],
  'Файл больше 32 МБ. Загрузите файл поменьше.': ['Файл більший за 32 МБ. Виберіть менший файл.', 'File exceeds 32 MB. Choose a smaller file.'],
  'Файл больше 32 МБ.': ['Файл більший за 32 МБ.', 'File exceeds 32 MB.'],
  'Изображения, видео и аудио не принимаются. Выберите программу, установщик, скрипт, архив или документ.': ['Зображення, відео й аудіо не приймаються. Виберіть програму, інсталятор, скрипт, архів або документ.', 'Images, video and audio are not accepted. Choose a program, installer, script, archive or document.'],
  'Открыть помощника NVIDIA': ['Відкрити помічника NVIDIA', 'Open NVIDIA assistant'],
  'Свернуть помощника NVIDIA': ['Згорнути помічника NVIDIA', 'Minimize NVIDIA assistant'],
  'Помощник NVIDIA. Кружок можно перетаскивать.': ['Помічник NVIDIA. Кнопку можна перетягувати.', 'NVIDIA assistant. Drag the button to move it.'],
  'Помощник NVIDIA. Перетащите кружок или используйте Alt + стрелки': ['Помічник NVIDIA. Перетягніть кнопку або натискайте Alt + стрілки', 'NVIDIA assistant. Drag the button or use Alt + arrow keys'],
  'Перетащите заголовок, чтобы переместить чат': ['Перетягніть заголовок, щоб перемістити чат', 'Drag the header to move the chat'],
  'Перетащите заголовок или используйте Alt + стрелки': ['Перетягніть заголовок або натискайте Alt + стрілки', 'Drag the header or use Alt + arrow keys'],
  'Помощник ScanCore': ['Помічник ScanCore', 'ScanCore assistant'],
  'Начать новый диалог': ['Почати нову розмову', 'Start a new conversation'],
  'Новый диалог': ['Нова розмова', 'New conversation'],
  'Развернуть чат на весь экран': ['Розгорнути чат на весь екран', 'Expand chat to full screen'],
  'Вернуть компактный чат': ['Повернути компактний чат', 'Restore compact chat'],
  'На весь экран': ['На весь екран', 'Full screen'],
  'Компактный режим': ['Компактний режим', 'Compact mode'],
  'Закрыть чат': ['Закрити чат', 'Close chat'],
  'Закрыть': ['Закрити', 'Close'],
  'Файл пока не выбран': ['Файл ще не вибрано', 'No file selected'],
  'Могу объяснить проверку и ответить на вопросы': ['Можу пояснити перевірку й відповісти на запитання', 'I can explain the scan and answer questions'],
  'Категория': ['Категорія', 'Category'],
  'Чит / трейнер / мод': ['Чит / трейнер / мод', 'Cheat / trainer / mod'],
  'Программа': ['Програма', 'Program'],
  'Установщик': ['Інсталятор', 'Installer'],
  'Скрипт': ['Скрипт', 'Script'],
  'Архив': ['Архів', 'Archive'],
  'Документ': ['Документ', 'Document'],
  'Свой вариант': ['Свій варіант', 'Other'],
  'Ваша категория файла': ['Ваша категорія файлу', 'Your file category'],
  'Например, расширение браузера': ['Наприклад, розширення браузера', 'For example, a browser extension'],
  'Уточнить тип файла': ['Уточнити тип файлу', 'Confirm file type'],
  'Чит / мод': ['Чит / мод', 'Cheat / mod'],
  'Диалог с помощником': ['Розмова з помічником', 'Assistant conversation'],
  'Разберёмся вместе': ['Розберімося разом', 'Let’s figure it out'],
  'Помогу с ScanCore, проверкой файлов и результатами антивирусов. Программы и скрипты не пишу.': ['Допоможу зі ScanCore, перевіркою файлів і результатами антивірусів. Програми та скрипти не пишу.', 'I can help with ScanCore, file scans and antivirus results. I do not write programs or scripts.'],
  'Тип файла определяется автоматически. Можно уточнить его сообщением «Это установщик», спросить о скачивании или разобрать результаты проверки.': ['Тип файлу визначається автоматично. Можна уточнити його в чаті, запитати про завантаження або розібрати результати перевірки.', 'The file type is detected automatically. Clarify it in chat, ask about downloading or discuss the scan results.'],
  'Быстрые вопросы': ['Швидкі запитання', 'Quick questions'],
  'Как проверить файл?': ['Як перевірити файл?', 'How do I scan a file?'],
  'Что значат детекты?': ['Що означають спрацювання?', 'What do detections mean?'],
  'Что значит 0 детектов?': ['Що означає 0 спрацювань?', 'What do zero detections mean?'],
  'Можно скачивать?': ['Можна завантажувати?', 'Can I download it?'],
  'Объясни детекты': ['Поясни спрацювання', 'Explain detections'],
  'Что делать дальше?': ['Що робити далі?', 'What should I do next?'],
  'Ваш вопрос помощнику': ['Ваше запитання помічнику', 'Your question for the assistant'],
  'Задайте вопрос…': ['Поставте запитання…', 'Ask a question…'],
  'Отправить сообщение': ['Надіслати повідомлення', 'Send message'],
  'Отправить': ['Надіслати', 'Send'],
  'Enter — отправить · Shift+Enter — новая строка': ['Enter — надіслати · Shift+Enter — новий рядок', 'Enter to send · Shift+Enter for a new line'],
  'Остановить': ['Зупинити', 'Stop'],
  'В NVIDIA передаются сообщения и данные отчёта, не сам файл. ИИ не гарантирует безопасность.': ['До NVIDIA передаються повідомлення та дані звіту, а не сам файл. ШІ не гарантує безпеку.', 'Messages and report data are sent to NVIDIA, not the file itself. AI does not guarantee safety.'],
  'Загрузка и проверка': ['Завантаження та перевірка', 'Upload and scan'],
  'Отправка на сервер...': ['Надсилання на сервер…', 'Sending to server…'],
  'Низкий риск по отчёту': ['Низький ризик за звітом', 'Low risk based on report'],
  'Требует внимания': ['Потребує уваги', 'Needs attention'],
  'Высокий риск по отчёту': ['Високий ризик за звітом', 'High risk based on report'],
  'Недостаточно данных': ['Недостатньо даних', 'Not enough data'],
  'Скачать можно, запускать — с осторожностью': ['Завантажувати можна, запускати — обережно', 'Downloading is reasonable; run with caution'],
  'Запуск лучше отложить': ['Запуск краще відкласти', 'Postpone running this file'],
  'Не рекомендую скачивать и запускать': ['Не рекомендую завантажувати й запускати', 'Downloading and running are not recommended'],
  'Сначала дождитесь данных или уточните детекты': ['Спершу дочекайтеся даних або уточніть спрацювання', 'Wait for results or clarify the detections first'],
  'ScanCore · тип файла': ['ScanCore · тип файлу', 'ScanCore · file type'],
  'ScanCore · правила помощника': ['ScanCore · правила помічника', 'ScanCore · assistant rules'],
  'неизвестный тип': ['невідомий тип', 'unknown type'],
  'Неизвестный тип': ['Невідомий тип', 'Unknown type'],
  'Предполагаемый тип: «{type}». Подтвердите назначение или напишите, например: «Это установщик», «Это программа», «Это чит» либо «Тип: расширение браузера». Предположение не говорит о безопасности файла.': ['Припускаю тип «{type}». Підтвердьте призначення або уточніть його в чаті. Це припущення не підтверджує безпечність файлу.', 'Suggested type: “{type}”. Confirm its purpose or clarify it in chat. This suggestion does not establish file safety.'],
  'Повторить': ['Повторити', 'Retry'],
  'Отчёт о файле': ['Звіт про файл', 'File report'],
  'Вопросы о ScanCore и безопасности файлов': ['Запитання про ScanCore та безпеку файлів', 'Questions about ScanCore and file safety'],
  'Пока нет результатов — вердикт ещё недоступен': ['Результатів ще немає — висновок поки недоступний', 'No results yet — verdict unavailable'],
  'Анализ идёт · готово проверок: {count}': ['Аналіз триває · готових перевірок: {count}', 'Analysis running · checks complete: {count}'],
  'Проверка завершена · {count} проверок': ['Перевірку завершено · {count} перевірок', 'Scan complete · {count} checks'],
  'Не указан': ['Не вказано', 'Not specified'],
  'Предположение ИИ по имени': ['Припущення ШІ за назвою', 'AI suggestion from filename'],
  'Выбрано вами': ['Вибрано вами', 'Your selection'],
  'Предположение по имени': ['Припущення за назвою', 'Suggestion from filename'],
  'Определено по заголовку': ['Визначено за заголовком', 'Detected from file header'],
  'Автоопределение: .{extension}': ['Автовизначення: .{extension}', 'Detected from .{extension}'],
  'Тип нужно уточнить': ['Тип потрібно уточнити', 'Please clarify the type'],
  'Можно изменить в чате.': ['Можна змінити в чаті.', 'You can change it in chat.'],
  'Подтвердите или уточните в чате.': ['Підтвердьте або уточніть у чаті.', 'Confirm or clarify in chat.'],
  'Со слов пользователя: {purpose}': ['Зі слів користувача: {purpose}', 'User description: {purpose}'],
  'Nemotron готовит ответ…': ['Nemotron готує відповідь…', 'Nemotron is preparing a reply…'],
  'Уточняю тип .exe. Вы уже можете написать сообщение.': ['Уточнюю тип .exe. Ви вже можете написати повідомлення.', 'Checking the .exe type. You can already send a message.'],
  'Укажите категорию или напишите её в чат': ['Укажіть категорію або напишіть її в чаті', 'Choose a category or describe it in chat'],
  'данные или категория изменились, оценка относится к прежнему контексту': ['дані або категорія змінилися; оцінка стосується попереднього контексту', 'data or category changed; this assessment uses earlier context'],
  'Вы': ['Ви', 'You'],
  'Помощник готовит ответ': ['Помічник готує відповідь', 'Assistant is preparing a reply'],
  'Предварительно': ['Попередньо', 'Preliminary'],
  'По завершённой проверке': ['За завершеною перевіркою', 'Based on completed scan'],
  'Копировать': ['Копіювати', 'Copy'],
  'Скопировано': ['Скопійовано', 'Copied'],
  'Скопируйте ссылку:': ['Скопіюйте посилання:', 'Copy this link:'],
  'Не удалось скопировать автоматически. Можно выделить текст ответа вручную.': ['Не вдалося скопіювати автоматично. Можна виділити текст відповіді вручну.', 'Could not copy automatically. You can select the reply text manually.'],
  'Вы · запрос остановлен': ['Ви · запит зупинено', 'You · request stopped'],
  'Вы · ответ не получен': ['Ви · відповіді немає', 'You · no reply received'],
  'Сократите сообщение до 2000 символов.': ['Скоротіть повідомлення до 2000 символів.', 'Keep your message within 2,000 characters.'],
  'Сервер вернул некорректный ответ. Попробуйте ещё раз.': ['Сервер повернув некоректну відповідь. Спробуйте ще раз.', 'The server returned an invalid response. Try again.'],
  'Сервер вернул пустой ответ. Попробуйте ещё раз.': ['Сервер повернув порожню відповідь. Спробуйте ще раз.', 'The server returned an empty response. Try again.'],
  'Не удалось получить ответ. Попробуйте позже.': ['Не вдалося отримати відповідь. Спробуйте пізніше.', 'Could not get a reply. Try again later.'],
  'Модель вернула некорректный ответ. Попробуйте ещё раз.': ['Модель повернула некоректну відповідь. Спробуйте ще раз.', 'The model returned an invalid reply. Try again.'],
  'Модель не вернула корректную оценку. Попробуйте ещё раз.': ['Модель не повернула коректну оцінку. Спробуйте ще раз.', 'The model did not return a valid assessment. Try again.'],
  'Для такой оценки ещё нет данных. Дождитесь результатов антивирусной проверки.': ['Для такої оцінки ще немає даних. Дочекайтеся результатів антивірусної перевірки.', 'There is not enough data for this assessment. Wait for antivirus results.'],
  'Не удалось применить новую категорию файла. Выберите её вручную.': ['Не вдалося застосувати нову категорію файлу. Виберіть її вручну.', 'Could not apply the new file category. Select it manually.'],
  'Тип уточнён: «{type}». Его можно снова изменить через список или чат.': ['Тип уточнено: «{type}». Його можна знову змінити у списку або чаті.', 'Type confirmed: “{type}”. You can change it in the list or chat.'],
  'Время ожидания истекло. Можно повторить вопрос.': ['Час очікування вичерпано. Можна повторити запитання.', 'The request timed out. You can retry your question.'],
  'Проверьте соединение и попробуйте снова.': ['Перевірте з’єднання та спробуйте ще раз.', 'Check your connection and try again.'],
  'Не удалось получить уточнение ИИ.': ['Не вдалося отримати уточнення ШІ.', 'Could not get an AI type suggestion.'],
  'По имени не удалось определить назначение .exe. Уточните тип файла в чате.': ['За назвою не вдалося визначити призначення .exe. Уточніть тип файлу в чаті.', 'Could not determine the .exe purpose from its name. Clarify the file type in chat.'],
  'Начат новый диалог.': ['Розпочато нову розмову.', 'New conversation started.'],
  'Уточнение остановлено. Тип можно выбрать вручную или написать в чате.': ['Уточнення зупинено. Тип можна вибрати вручну або вказати в чаті.', 'Type lookup stopped. Select the type manually or describe it in chat.'],
  'Запрос остановлен. Можно повторить вопрос.': ['Запит зупинено. Можна повторити запитання.', 'Request stopped. You can retry your question.'],
  'Язык изменён. Повторите вопрос, чтобы получить ответ на выбранном языке.': ['Мову змінено. Повторіть запитання, щоб отримати відповідь вибраною мовою.', 'Language changed. Retry your question to receive a reply in the selected language.'],
  'Не удалось получить ответ на выбранном языке. Повторите вопрос.': ['Не вдалося отримати відповідь вибраною мовою. Повторіть запитання.', 'Could not get a reply in the selected language. Please retry your question.'],
  'Можно ли скачивать и запускать этот файл? Дай понятный вердикт по текущему отчёту.': ['Чи можна завантажувати й запускати цей файл? Дай зрозумілий висновок за поточним звітом.', 'Can I download and run this file? Give me a clear verdict based on the current report.'],
  'Объясни результаты антивирусов в отчёте. Что здесь важно и есть ли реальные признаки угрозы?': ['Поясни результати антивірусів у звіті. Що тут важливо та чи є реальні ознаки загрози?', 'Explain the antivirus results in the report. What matters here, and are there actual signs of a threat?'],
  'Что мне делать дальше с этим файлом, учитывая текущие результаты?': ['Що мені робити далі з цим файлом з огляду на поточні результати?', 'What should I do next with this file given the current results?'],
  'Как проверить файл в ScanCore?': ['Як перевірити файл у ScanCore?', 'How do I scan a file in ScanCore?'],
  'Что значат детекты антивирусов и как читать отчёт?': ['Що означають спрацювання антивірусів і як читати звіт?', 'What do antivirus detections mean, and how do I read the report?'],
  'Если у файла 0 детектов, можно ли его безопасно запускать?': ['Якщо у файлу 0 спрацювань, чи можна його безпечно запускати?', 'If a file has 0 detections, is it safe to run?'],
  'Это установщик': ['Це інсталятор', 'It is an installer'],
  'Это программа': ['Це програма', 'It is a program'],
  'Это чит': ['Це чит', 'It is a cheat'],
  'Категория изменена. Следующий вопрос будет оцениваться с новым контекстом.': ['Категорію змінено. Наступне запитання врахує новий контекст.', 'Category changed. Your next question will use the new context.'],
  'Открыт не файловый отчёт. Можно задать общие вопросы.': ['Відкрито звіт не про файл. Можна поставити загальні запитання.', 'This is not a file report. You can ask general safety questions.'],
  'Открыт другой файл. Для него начат отдельный диалог.': ['Відкрито інший файл. Для нього розпочато окрему розмову.', 'A different file is open. A separate conversation has been started.'],
  'ИИ ещё не подключён: администратору нужно настроить серверный API-ключ.': ['ШІ ще не підключено: адміністратор має налаштувати серверний API-ключ.', 'AI is not configured. An administrator must set the server API key.'],
  'Провайдер ИИ отклонил серверный API-ключ. Обратитесь к администратору.': ['Провайдер ШІ відхилив серверний API-ключ. Зверніться до адміністратора.', 'The AI provider rejected the server API key. Contact the administrator.'],
  'Исчерпан лимит или баланс сервиса ИИ. Попробуйте позже.': ['Вичерпано ліміт або баланс сервісу ШІ. Спробуйте пізніше.', 'The AI quota or balance is exhausted. Try again later.'],
  'Слишком много запросов. Подождите минуту и попробуйте снова.': ['Забагато запитів. Зачекайте хвилину та спробуйте ще раз.', 'Too many requests. Wait a minute and try again.'],
  'Сервис ИИ занят. Попробуйте через минуту.': ['Сервіс ШІ зайнятий. Спробуйте за хвилину.', 'The AI service is busy. Try again in a minute.'],
  'ИИ не успел ответить. Попробуйте ещё раз.': ['ШІ не встиг відповісти. Спробуйте ще раз.', 'The AI did not respond in time. Try again.'],
  'Не удалось связаться с сервисом ИИ. Попробуйте позже.': ['Не вдалося зв’язатися із сервісом ШІ. Спробуйте пізніше.', 'Could not connect to the AI service. Try again later.'],
  'Сервис ИИ не смог обработать запрос. Попробуйте позже.': ['Сервіс ШІ не зміг обробити запит. Спробуйте пізніше.', 'The AI service could not process the request. Try again later.']
};

translatePage();
document.getElementById('languageSelect').addEventListener('change', event => setLanguage(event.target.value));
window.addEventListener('storage', event => {
  if (event.key === storageKey) setLanguage(event.newValue || 'uk');
});
