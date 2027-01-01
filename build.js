import fs from 'node:fs';

fs.mkdirSync('dist', { recursive: true });
for (const name of ['index.html', 'style.css', 'script.js', 'verdict.js', 'file-types.js', 'ui.js', 'i18n.js', 'assistant.css', 'glass.css', 'glass.js', 'background.gif', 'background.png', '_redirects', 'Icons']) {
  fs.cpSync(name, 'dist/' + name, { recursive: true });
}
