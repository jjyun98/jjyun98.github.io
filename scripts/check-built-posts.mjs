// src/content/posts의 공개 글이 모두 dist/posts에 빌드됐는지 확인한다.
// 하나라도 빠지면 종료 코드 1로 끝나 배포가 중단된다.
// 글 주소 규칙은 src/content.config.ts의 pattern, generateId와 같다.
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'

const POSTS_DIR = 'src/content/posts'
const DIST_DIR = 'dist/posts'

const files = readdirSync(POSTS_DIR, { recursive: true }).filter(
  (file) =>
    /\.mdx?$/.test(file) &&
    (dirname(file) === '.' || /^index\.mdx?$/.test(basename(file))),
)

const expected = []
for (const file of files) {
  const source = readFileSync(join(POSTS_DIR, file), 'utf-8')
  const frontmatter = source.match(/^---\r?\n([\s\S]*?)\r?\n---/)?.[1] ?? ''
  if (/^draft:\s*true\s*(#.*)?$/m.test(frontmatter)) continue
  const customSlug = frontmatter.match(/^slug:\s*['"]?([^'"\s]+)/m)?.[1]
  const defaultSlug = /^index\.mdx?$/.test(basename(file))
    ? basename(dirname(file))
    : basename(file).replace(/\.mdx?$/, '')
  expected.push({ file, slug: customSlug ?? defaultSlug })
}

const missing = expected.filter(
  ({ slug }) => !existsSync(join(DIST_DIR, slug, 'index.html')),
)

if (expected.length === 0 || missing.length > 0) {
  console.error(`글 ${expected.length}편 중 ${missing.length}편이 빌드에서 빠졌습니다.`)
  for (const { file } of missing) console.error(`  - ${file}`)
  process.exit(1)
}
console.log(`글 ${expected.length}편이 모두 빌드됐습니다.`)
