#!/usr/bin/env node
/* Собирает каталог dist-firefox для загрузки в Firefox (about:debugging). */
import { cp, copyFile, mkdir, rm, stat } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const out = join(root, 'dist-firefox');

await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });

await copyFile(join(root, 'manifest.firefox.json'), join(out, 'manifest.json'));
await copyFile(join(root, 'newtab.html'), join(out, 'newtab.html'));
for (const dir of ['css', 'js', 'icons']) {
  await cp(join(root, dir), join(out, dir), { recursive: true });
}

// В публичной ветке папки fonts нет — сборка просто её пропускает.
try {
  await stat(join(root, 'fonts'));
  await cp(join(root, 'fonts'), join(out, 'fonts'), { recursive: true });
} catch {
  console.log('fonts/ не найдена: собираем версию только с системными шрифтами.');
}

console.log(`Firefox-сборка готова: ${out}`);
