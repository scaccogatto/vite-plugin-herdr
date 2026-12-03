// Rewrites relative `.ts` specifiers to `.js` in the declaration files emitted
// by tsc. The sources import each other with the `.ts` extension (see
// CLAUDE.md), and tsc copies those specifiers into the .d.ts files as is, even
// with `rewriteRelativeImportExtensions`. Published declarations must use the
// `.js` form that node16/nodenext consumers resolve to the sibling .d.ts.
//
// Usage: node scripts/rewrite-dts-extensions.mjs [outDir]  (default: dist)
import { readdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

// from './x.ts', export type * from '../y.ts', import('./x.ts'), import './x.ts'
const RELATIVE_TS_SPECIFIER = /(\bfrom\s*|\bimport\s*\(\s*|\bimport\s+)(['"])(\.{1,2}\/[^'"]*)\.ts\2/g

export const toJsSpecifiers = (content) => content.replace(RELATIVE_TS_SPECIFIER, '$1$2$3.js$2')

const listDeclarations = async (dir) =>
  (await readdir(dir, { withFileTypes: true }))
    .filter((entry) => entry.isFile() && entry.name.endsWith('.d.ts'))
    .map((entry) => join(dir, entry.name))

const rewrite = async (path) => {
  const content = await readFile(path, 'utf8')
  const rewritten = toJsSpecifiers(content)
  if (rewritten === content) return 0
  await writeFile(path, rewritten)
  return 1
}

const main = async (outDir) => {
  const declarations = await listDeclarations(outDir)
  if (declarations.length === 0) throw new Error(`no .d.ts files found in ${outDir}`)
  const changed = (await Promise.all(declarations.map(rewrite))).reduce((a, b) => a + b, 0)
  console.log(`rewrote .ts specifiers in ${changed} of ${declarations.length} declaration file(s) in ${outDir}`)
}

if (import.meta.main) await main(process.argv[2] ?? 'dist')
