import fs from 'node:fs';

const source = new URL('../public/', import.meta.url);
const output = new URL('../dist/', import.meta.url);
fs.rmSync(output, { recursive: true, force: true });
fs.cpSync(source, output, { recursive: true });
