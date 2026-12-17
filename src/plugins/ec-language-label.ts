import { definePlugin } from 'astro-expressive-code'
import type { Element } from 'hast'
import { h } from 'hastscript'

const LABELS: Record<string, string> = {
  r: 'R',
  python: 'Python',
  py: 'Python',
  sas: 'SAS',
  sql: 'SQL',
  bash: 'Bash',
  sh: 'Shell',
  shell: 'Shell',
  zsh: 'Zsh',
  bat: 'Batch',
  powershell: 'PowerShell',
  js: 'JavaScript',
  javascript: 'JavaScript',
  ts: 'TypeScript',
  typescript: 'TypeScript',
  json: 'JSON',
  yaml: 'YAML',
  yml: 'YAML',
  toml: 'TOML',
  ini: 'INI',
  html: 'HTML',
  css: 'CSS',
  diff: 'Diff',
  markdown: 'Markdown',
  md: 'Markdown',
}

/* 실행 결과·폴더 구조 등 언어가 없는 블록은 표기하지 않는다 */
const UNLABELED = new Set(['', 'text', 'txt', 'plaintext', 'plain', 'ansi'])

/** 코드 블록 머리(figcaption)에 언어 이름을 넣는다. 모양은 global.css의 span.lang-label */
export const pluginLanguageLabel = () =>
  definePlugin({
    name: 'Language Label',
    hooks: {
      // 기본 Frames 플러그인이 figure를 만든 다음에 실행된다
      postprocessRenderedBlock: ({ codeBlock, renderData }) => {
        const lang = codeBlock.language.toLowerCase()
        const figure = renderData.blockAst
        if (UNLABELED.has(lang) || figure.tagName !== 'figure') return

        const caption = figure.children.find(
          (child): child is Element =>
            child.type === 'element' && child.tagName === 'figcaption',
        )
        if (!caption) return

        caption.children.unshift(
          h(
            'span',
            { className: ['lang-label'], dataPagefindIgnore: '' },
            LABELS[lang] ?? lang,
          ),
        )
        const className = figure.properties.className
        figure.properties.className = [
          ...(Array.isArray(className) ? className : []),
          'has-lang',
        ]
      },
    },
  })
