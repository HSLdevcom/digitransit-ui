#!/usr/bin/env node

import fs from 'fs';
import path from 'path';

const REPOSITORY_ROOT_DIR = path.resolve(import.meta.dirname, '..');
const APP_TRANSLATIONS_DIR = path.join(REPOSITORY_ROOT_DIR, 'src/client/translations');
const PACKAGES_DIR = path.join(REPOSITORY_ROOT_DIR, 'packages/digitransit-component');
const PACKAGE_TRANSLATIONS_PATHS = ['src/helpers/translations.js', 'src/utils/translations.js'];

const PRINT_WIDTH = 100;

function findTranslationFiles() {
  const appFiles = fs
    .readdirSync(APP_TRANSLATIONS_DIR)
    .filter(f => f.endsWith('.js'))
    .sort()
    .map(f => path.join(APP_TRANSLATIONS_DIR, f));
  const packageFiles = fs
    .readdirSync(PACKAGES_DIR)
    .sort()
    .flatMap(entry => PACKAGE_TRANSLATIONS_PATHS.map(rel => path.join(PACKAGES_DIR, entry, rel)))
    .filter(f => fs.existsSync(f));
  return [...appFiles, ...packageFiles];
}

function needsQuoting(key) {
  return !/^[a-zA-Z_$][a-zA-Z0-9_$]*$/.test(key);
}

function formatKey(key) {
  return needsQuoting(key) ? `'${key}'` : key;
}

function formatValue(value) {
  const escaped = value
    .replace(/\\/g, '\\\\')
    .replace(/\n/g, '\\n')
    .replace(/\r/g, '\\r')
    .replace(/\t/g, '\\t');
  // Use double quotes when value contains a single quote to avoid escaping
  if (escaped.includes("'")) {
    return `"${escaped.replace(/"/g, '\\"')}"`;
  }
  return `'${escaped}'`;
}

function sortedTranslationsFileContent(translations) {
  const lines = ['/* eslint sort-keys: "error" */', 'export default {'];

  Object.keys(translations)
    .sort()
    .forEach(locale => {
      lines.push(`  ${formatKey(locale)}: {`);
      const messages = translations[locale];
      Object.keys(messages)
        .sort()
        .forEach(key => {
          const formattedKey = formatKey(key);
          const formattedValue = formatValue(messages[key]);
          const singleLine = `    ${formattedKey}: ${formattedValue},`;
          if (singleLine.length <= PRINT_WIDTH) {
            lines.push(singleLine);
          } else {
            lines.push(`    ${formattedKey}:`);
            lines.push(`      ${formattedValue},`);
          }
        });
      lines.push('  },');
    });

  lines.push('};');
  lines.push('');

  return lines.join('\n');
}

async function main() {
  try {
    console.log('---------- Running sort-translations.js script ----------');

    const requestedFiles = new Set(process.argv.slice(2).map(file => path.resolve(file)));
    const files = findTranslationFiles().filter(
      file => requestedFiles.size === 0 || requestedFiles.has(file),
    );

    for (let i = 0; i < files.length; i++) {
      const filePath = files[i];
      console.log('Processing file', filePath);
      // eslint-disable-next-line no-await-in-loop
      const module = await import(filePath);
      const sorted = sortedTranslationsFileContent(module.default);

      try {
        fs.writeFileSync(filePath, sorted, 'utf-8');
        console.log('Sorted translations written to', filePath);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        console.error(`Failed to write sorted translations to ${filePath}: ${message}`);
        process.exitCode = 1;
      }
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`Failed to process translations: ${message}`);
    process.exitCode = 1;
  }
}

main();
