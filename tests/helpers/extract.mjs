// Pull selected top-level declarations out of a classic script (options.js,
// utilities.js, content.js, ...) so they can be unit tested without running the
// whole page script and its DOM/chrome side effects.
import fs from 'node:fs';
import * as espree from 'espree';

export const repoFile = (name) => new URL('../../' + name, import.meta.url);

export function readRepoFile(name) {
    return fs.readFileSync(repoFile(name), 'utf8');
}

export function topLevelDeclarations(source) {
    const ast = espree.parse(source, { ecmaVersion: 2022, sourceType: 'script', range: true });
    const out = [];
    for (const node of ast.body) {
        let names = [];
        if (node.type === 'FunctionDeclaration' || node.type === 'ClassDeclaration') names = [node.id.name];
        else if (node.type === 'VariableDeclaration') names = node.declarations.map(d => d.id.name);
        if (names.length) out.push({ names, code: source.slice(node.range[0], node.range[1]) });
    }
    return out;
}

// Source text of the named top-level declarations (or those matching a predicate),
// in their original order.
export function extractDeclarations(fileName, wanted) {
    const match = typeof wanted === 'function' ? wanted : (name) => wanted.includes(name);
    const decls = topLevelDeclarations(readRepoFile(fileName)).filter(d => d.names.some(match));
    if (Array.isArray(wanted)) {
        const found = new Set(decls.flatMap(d => d.names));
        const missing = wanted.filter(n => !found.has(n));
        if (missing.length) throw new Error(fileName + ' is missing: ' + missing.join(', '));
    }
    return decls.map(d => d.code).join('\n\n');
}
