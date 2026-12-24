// @ts-check
import { defineConfig } from 'astro/config'
import tailwindcss from '@tailwindcss/vite'
import sitemap from '@astrojs/sitemap'
import mdx from '@astrojs/mdx'
import mermaid from 'astro-mermaid' // 1. Mermaid 임포트 추가
import { rehypeHeadingIds } from '@astrojs/markdown-remark'
import rehypeAutolinkHeadings from 'rehype-autolink-headings'
import expressiveCode, { loadShikiTheme } from 'astro-expressive-code'
import siteConfig from './src/site.config'
import { pluginLineNumbers } from '@expressive-code/plugin-line-numbers'
import remarkDescription from './src/plugins/remark-description' /* Add description to frontmatter */
import remarkReadingTime from './src/plugins/remark-reading-time' /* Add reading time to frontmatter */
import rehypeTitleFigure from './src/plugins/rehype-title-figure' /* Wraps titles in figures */
import { remarkGithubCard } from './src/plugins/remark-github-card'
import { fromHtmlIsomorphic } from 'hast-util-from-html-isomorphic'
import rehypeExternalLinks from 'rehype-external-links'
import remarkDirective from 'remark-directive' /* Handle ::: directives as nodes */
import rehypeUnwrapImages from 'rehype-unwrap-images'
import { remarkAdmonitions } from './src/plugins/remark-admonitions' /* Add admonitions */
import remarkCharacterDialogue from './src/plugins/remark-character-dialogue' /* Custom plugin to handle character admonitions */
import remarkUnknownDirectives from './src/plugins/remark-unknown-directives' /* Custom plugin to handle unknown admonitions */
import remarkGfm from 'remark-gfm' /* 단일 ~를 취소선으로 보지 않도록 직접 설정 */
import remarkMath from 'remark-math' /* for latex math support */
import rehypeKatex from 'rehype-katex' /* again, for latex math support */
import remarkGemoji from './src/plugins/remark-gemoji' /* for shortcode emoji support */
import rehypePixelated from './src/plugins/rehype-pixelated' /* Custom plugin to handle pixelated images */
import rehypeMathHeadings from './src/plugins/rehype-math-headings' /* TOC에 수식 구분자 유지 */
import rehypeInternalLinks from './src/plugins/rehype-internal-links' /* 사이트 안 링크 끝에 / 추가 */
import remarkCompare from './src/plugins/remark-compare' /* :::compare 좌우 코드 비교 */
import rehypeTableWrapper from './src/plugins/rehype-table-wrapper' /* 모바일 표 가로 스크롤 래퍼 */
import { pluginLanguageLabel } from './src/plugins/ec-language-label' /* 코드 블록 언어 표기 */
import sasGrammar from './src/plugins/sas.tmLanguage.json' /* Shiki 내장 SAS 문법은 주석만 칠해서 직접 정의 */

// 사이트 테마를 밝은 것과 어두운 것으로 나눈다. 코드 블록은 테마 이름 대신 이 구분을 따른다.
const siteThemes = await Promise.all(
  siteConfig.themes.include.map(async (name) => ({
    name,
    type: (await loadShikiTheme(name)).type,
  })),
)
/** @param {'light' | 'dark'} type */
const siteThemeSelector = (type) =>
  `:is(${siteThemes
    .filter((theme) => theme.type === type)
    .map((theme) => `[data-theme='${theme.name}']`)
    .join(',')})`

// https://astro.build/config
export default defineConfig({
  site: siteConfig.site,
  trailingSlash: siteConfig.trailingSlashes ? 'always' : 'never',
  prefetch: true,
  markdown: {
    // 기본 GFM은 0~255 같은 범위 표기의 ~를 취소선으로 바꾼다. 취소선은 ~~ 두 개일 때만 쓴다.
    gfm: false,
    remarkPlugins: [
      [remarkGfm, { singleTilde: false }],
      [remarkDescription, { maxChars: 200 }],
      remarkReadingTime,
      remarkDirective,
      remarkGithubCard,
      remarkAdmonitions,
      remarkCompare,
      [remarkCharacterDialogue, { characters: siteConfig.characters }],
      remarkUnknownDirectives,
      remarkMath,
      remarkGemoji,
    ],
    rehypePlugins: [
      [rehypeHeadingIds, { headingIdCompat: true }],
      rehypeMathHeadings,
      [rehypeAutolinkHeadings, { behavior: 'wrap' }],
      rehypeTitleFigure,
      [
        rehypeExternalLinks,
        {
          rel: ['noreferrer', 'noopener'],
          target: '_blank',
        },
      ],
      [rehypeInternalLinks, { trailingSlashes: siteConfig.trailingSlashes }],
      rehypeUnwrapImages,
      rehypePixelated,
      rehypeTableWrapper,
      rehypeKatex,
    ],
  },
  image: {
    responsiveStyles: true,
  },
  vite: {
    plugins: [tailwindcss()],
  },
  integrations: [
    mermaid({ 
      theme: 'dark' // 테마 컨셉에 맞춰 다크 테마 권장
    }), // 2. Mermaid 인테그레이션 추가
    sitemap(),
    expressiveCode({
      themes: [siteConfig.themes.code.light, siteConfig.themes.code.dark],
      themeCssSelector: (theme) => siteThemeSelector(theme.type),
      useDarkModeMediaQuery: false,
      defaultProps: {
        showLineNumbers: false,
        wrap: false,
      },
      plugins: [pluginLineNumbers(), pluginLanguageLabel()],
      shiki: {
        langs: [sasGrammar],
      },
    }), // Must come after expressive-code integration
    mdx(),
  ],
  experimental: {
    contentIntellisense: true,
  },
})