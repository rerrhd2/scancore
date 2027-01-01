# ScanCore

## Українською
Перевірка файлів, посилань і хешів через VirusTotal із ШІ-помічником NVIDIA.

- Запуск: `start.bat` або `npm start` → `http://localhost:3001` (потрібен Node.js).
- Ключі `VT_API_KEY` і `NVIDIA_API_KEY` зберігайте в `.env`, не публікуйте.
- Збірка: `npm run build` → `dist/`; API Cloudflare — `functions/`.
- Мова: **Профіль → Мова**; типово українська. Мову відповідей можна змінити явною командою в чаті.

## English
File, URL and hash scanning with VirusTotal and an NVIDIA AI assistant.

- Run: `start.bat` or `npm start` → `http://localhost:3001` (Node.js required).
- Keep `VT_API_KEY` and `NVIDIA_API_KEY` in `.env`; never publish secrets.
- Build: `npm run build` → `dist/`; Cloudflare API handlers: `functions/`.
- Language: **Profile → Language**; Ukrainian by default. Explicit chat commands can change the reply language.

## Русский
Запуск — `start.bat`. Файлы отправляются в VirusTotal; ИИ получает переписку и данные отчёта, не сам файл. ИИ не гарантирует безопасность.
