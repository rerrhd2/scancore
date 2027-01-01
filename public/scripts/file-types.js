export const MAX_FILE_BYTES = 32 * 1024 * 1024;

export const fileCategories = Object.freeze({
  cheat: 'Чит / трейнер / мод',
  application: 'Программа',
  installer: 'Установщик',
  script: 'Скрипт',
  archive: 'Архив',
  document: 'Документ',
  custom: 'Свой вариант'
});

const scriptExtensions = new Set('bat cmd ps1 psm1 psd1 py pyw pyc pyo js mjs cjs ts vbs vbe wsf wsh hta sh bash zsh fish lua rb pl php ahk au3 reg inf c cpp h hpp cs java go rs'.split(' '));
const archiveExtensions = new Set('zip rar 7z tar gz gzip bz2 xz tgz tbz2 zst cab lz lzma iso img'.split(' '));
const installerExtensions = new Set('msi msp msix msixbundle appx appxbundle pkg deb rpm'.split(' '));
const applicationExtensions = new Set('exe com scr dll sys drv ocx cpl apk aab jar war dmg appimage elf bin'.split(' '));
const documentExtensions = new Set('pdf doc docx docm xls xlsx xlsm ppt pptx pptm rtf odt ods odp txt csv log json xml yaml yml ini cfg toml'.split(' '));
const mediaExtensions = new Set('jpg jpeg jpe jfif png apng gif bmp dib webp svg svgz ico cur tif tiff avif heic heif jxl jp2 j2k psd raw cr2 nef dng arw eps ai mp4 m4v mkv webm mov qt avi wmv asf flv f4v mpeg mpg mpe m2v mts m2ts vob ogv 3gp 3g2 swf mp3 wav wave flac ogg oga opus aac m4a m4b wma aiff aif ape alac amr mid midi mka aifc caf au snd ra ram dsf dff'.split(' '));

export const uploadAccept = [...new Set([...scriptExtensions, ...archiveExtensions, ...installerExtensions, ...applicationExtensions, ...documentExtensions])].filter(extension => !mediaExtensions.has(extension)).map(extension => '.' + extension).join(',');

export function fileExtension(name = '') {
  return String(name).normalize('NFKC').replace(/\p{Cf}/gu, '').replace(/[.\s]+$/, '').match(/\.([a-z0-9]{1,16})$/i)?.[1]?.toLowerCase() || '';
}

function mediaSignature(header) {
  const starts = (...bytes) => bytes.every((value, index) => header[index] === value);
  const ascii = (offset, length) => String.fromCharCode(...header.subarray(offset, offset + length));
  if (starts(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a) || starts(0xff, 0xd8, 0xff) || /^GIF8[79]a$/.test(ascii(0, 6))) return true;
  if (ascii(0, 2) === 'BM' || starts(0x49, 0x49, 0x2a, 0) || starts(0x4d, 0x4d, 0, 0x2a) || starts(0, 0, 1, 0)) return true;
  if (ascii(0, 4) === 'RIFF' && ['WEBP', 'WAVE', 'AVI '].includes(ascii(8, 4))) return true;
  if (['OggS', 'fLaC', 'MThd', '8BPS'].includes(ascii(0, 4)) || ascii(0, 3) === 'ID3' || ascii(0, 3) === 'FLV') return true;
  if (header.length >= 12 && ascii(4, 4) === 'ftyp') return true;
  if (starts(0x1a, 0x45, 0xdf, 0xa3) || starts(0x30, 0x26, 0xb2, 0x75, 0x8e, 0x66, 0xcf, 0x11)) return true;
  if (header[0] === 0xff && (header[1] & 0xe0) === 0xe0) return true;
  if (header[0] === 0x47 && header[188] === 0x47 && header[376] === 0x47) return true;
  if (ascii(0, 4) === 'FORM' && ['AIFF', 'AIFC'].includes(ascii(8, 4))) return true;
  const text = new TextDecoder().decode(header);
  return /^\s*(?:<\?xml[\s\S]*?\?>\s*)?(?:<!--[\s\S]*?-->\s*)*<svg(?:\s|>)/i.test(text);
}

export function detectFileType(name = '', mime = '', header = new Uint8Array()) {
  const extension = fileExtension(name);
  const media = mediaExtensions.has(extension) || /^(?:image|audio|video)\//i.test(mime) || /^(?:application\/ogg|application\/x-shockwave-flash)(?:;|$)/i.test(mime) || mediaSignature(header);
  if (media) return { blocked: true, extension, category: null, source: 'media', requiresConfirmation: false };
  const detected = category => ({ blocked: false, extension, category, source: 'extension', requiresConfirmation: false });
  if (scriptExtensions.has(extension)) return detected('script');
  if (archiveExtensions.has(extension)) return detected('archive');
  if (installerExtensions.has(extension)) return detected('installer');
  if (documentExtensions.has(extension)) return detected('document');
  if (extension === 'exe') {
    const basename = String(name).split(/[\\/]/).pop().normalize('NFKC').toLowerCase();
    const category = /setup|install|unins|установ|инстал|инсталл|обновлен|updater/.test(basename) ? 'installer'
      : /cheat|trainer|aimbot|wallhack|unlocker|чит|трейнер|(?:^|[\s_.-])mod(?:[\s_.-]|\d|$)/.test(basename) ? 'cheat' : 'application';
    return { ...detected(category), source: category === 'application' ? 'extension' : 'filename', requiresConfirmation: true };
  }
  if (applicationExtensions.has(extension)) return detected('application');
  if (/^#!/.test(new TextDecoder().decode(header))) return { ...detected('script'), source: 'signature' };
  if (header[0] === 0x50 && header[1] === 0x4b && [3, 5, 7].includes(header[2])) return { ...detected('archive'), source: 'signature' };
  if (header[0] === 0x4d && header[1] === 0x5a) return { ...detected('application'), source: 'signature', requiresConfirmation: true };
  return { blocked: false, extension, category: 'custom', source: 'unknown', requiresConfirmation: true };
}

export async function inspectUpload(file) {
  if (!file || typeof file.name !== 'string' || typeof file.slice !== 'function') return { error: 'Выберите один файл для проверки.', status: 400 };
  if (file.size > MAX_FILE_BYTES) return { error: 'Файл больше 32 МБ. Загрузите файл поменьше.', status: 413 };
  const header = new Uint8Array(await file.slice(0, 4096).arrayBuffer());
  const detection = detectFileType(file.name, file.type || '', header);
  if (detection.blocked) return { error: 'Изображения, видео и аудио не принимаются. Выберите программу, установщик, скрипт, архив или документ.', status: 415 };
  return { detection };
}

const categoryAliases = [
  ['installer', /^(?:установщик|инсталлятор|инсталлер|установка|інсталятор|інсталер|встановлювач|installer|setup)(?:\s+(?:программы|програми|софта|приложения|чита|трейнера|игры|гри))?$/u],
  ['cheat', /^(?:чит|читы|трейнер|мод|модификация|cheat|trainer|mod)(?:\s+для\s+.{1,50})?$/u],
  ['application', /^(?:программа|програма|приложение|утилита|утиліта|софт|исполняемый файл|виконуваний файл|application|app|program)$/u],
  ['script', /^(?:скрипт|сценарий|батник|бат файл|batch|script|bat|cmd|powershell|python)(?:\s+(?:файл|скрипт))?$/u],
  ['archive', /^(?:архив|архів|archive|zip|rar|7z)$/u],
  ['document', /^(?:документ|текстовый файл|текстовий файл|таблица|таблиця|document|pdf)$/u]
];

export function parseCategoryMessage(message, current = null) {
  const text = message.normalize('NFKC').toLowerCase().replace(/\p{Cf}/gu, '').replace(/[«»"']/g, '').replace(/\s+/g, ' ').trim().replace(/[.!]+$/, '');
  const confirmation = text.replace(/,/g, ' ').replace(/\s+/g, ' ').trim();
  if (current && !current.confirmed && /^(?:да|так|ага|авжеж|верно|правильно|всё верно|все верно|усе правильно|все правильно|подтверждаю|підтверджую|да верно|да правильно|так правильно|yes|correct|confirm)$/.test(confirmation) && current.id !== 'custom') return { id: current.id, customCategory: '', description: current.description || '' };
  if (text.includes('?')) return null;
  const cleaned = text.replace(/^(?:(?:нет|ні|да|так|ну)[, ]+|на самом деле\s+|насправді\s+)/, '').replace(/^я (?:имею|имел) в виду[, ]+/, '');
  const prefix = cleaned.match(/^(?:(?:это|це|данный файл это|цей файл це|файл это|файл це)\s+|(?:it is|its|this is)\s+(?:(?:a|an)\s+)?|(?:(?:тип|категория|категорія)(?:\s+(?:файла|файлу))?\s*[:—-]\s*)|(?:(?:поменяй|измени|смени|укажи|поставь|выбери|установи|зміни|вкажи|постав|обери|встанови)\s+(?:тип|категорию|категорію)(?:\s+(?:файла|файлу))?\s+(?:на\s+)?))/u);
  const value = (prefix ? cleaned.slice(prefix[0].length) : cleaned).trim();
  if (value.length > 300 || /(?:^|\s)(?:не|неужели|может|почему|зачем|можно|можна|стоит|варто|если|якщо|вердикт|оцени|оціни|проверь|перевір|скачивать|завантажувати|запускать|запускати)(?:\s|$)|[;{}<>]/u.test(value)) return null;
  const description = value.replace(/[\r\n]/g, ' ');
  for (const [id, pattern] of categoryAliases) {
    if (pattern.test(value)) return { id, customCategory: '', description };
  }
  if (prefix || /^(?:кряк|крякнут|crack|патч|patch|чит|трейнер|trainer|cheat|мод\s|лоадер|loader)/u.test(value)) {
    const extendedAliases = [
      ['installer', /^(?:установщик|инсталлятор|инсталлер|інсталятор|інсталер|встановлювач|installer|setup)(?:\s|$)/u],
      ['cheat', /^(?:кряк\p{L}*|чит\p{L}*|трейнер\p{L}*|мод|модификация|активатор|патч|лоадер|cheat|trainer|mod|crack|cracked|keygen|patch|loader)(?:\s|$)/u],
      ['application', /^(?:программа|програма|приложение|утилита|утиліта|софт|application|program)(?:\s|$)/u],
      ['script', /^(?:скрипт|сценарий|батник|script|batch)(?:\s|$)/u],
      ['archive', /^(?:архив|архів|archive)(?:\s|$)/u],
      ['document', /^(?:документ|таблица|таблиця|document)(?:\s|$)/u]
    ];
    for (const [id, pattern] of extendedAliases) {
      if (pattern.test(value)) return { id, customCategory: '', description };
    }
  }
  if (prefix && /^(?:тип|категория|категорія|поменяй|измени|смени|укажи|поставь|выбери|установи|зміни|вкажи|постав|обери|встанови)/.test(prefix[0]) && value.length > 0 && value.length <= 100 && !/[\n{}<>;]/.test(value)) {
    return { id: 'custom', customCategory: value, description };
  }
  return null;
}
