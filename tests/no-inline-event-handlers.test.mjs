import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

async function getMarkupSourceFiles(directory) {
    const entries = await readdir(directory, { withFileTypes: true });
    const nestedFiles = await Promise.all(entries.map(entry => {
        const entryPath = path.join(directory, entry.name);
        if (entry.isDirectory()) return getMarkupSourceFiles(entryPath);
        return entry.isFile() && entry.name.endsWith('.js') ? [entryPath] : [];
    }));
    return nestedFiles.flat();
}

test('HTML and generated UI markup contain no inline event-handler attributes', async () => {
    const files = [
        path.join(projectRoot, 'index.html'),
        ...await getMarkupSourceFiles(path.join(projectRoot, 'src'))
    ];

    for (const file of files) {
        const source = await readFile(file, 'utf8');
        assert.doesNotMatch(
            source,
            /\son(?:click|change|input|blur|keypress|keydown|keyup|dragstart|dragend|dragover|dragleave|drop|contextmenu|mousedown|error)\s*=\s*["'{]/i,
            path.relative(projectRoot, file)
        );
    }
});
