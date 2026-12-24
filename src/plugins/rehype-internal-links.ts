import type * as hast from 'hast'
import type { RehypePlugin } from '@astrojs/markdown-remark'

interface Options {
  trailingSlashes: boolean
}

/**
 * 본문의 사이트 안 링크(/posts/x, /series/x#y)를 실제 페이지 주소와 같게 끝에 /를 붙인다.
 * 파일 링크(/charts/a.html)와 외부 링크는 그대로 둔다.
 */
export const rehypeInternalLinks: RehypePlugin<[Options]> = ({ trailingSlashes }) => {
  function fix(href: string) {
    const [, path, rest] = href.match(/^([^?#]*)(.*)$/s)!
    if (!/^\/(?!\/)/.test(path) || path.endsWith('/')) return href
    if (/\.[a-z0-9]+$/i.test(path)) return href
    return `${path}/${rest}`
  }

  function visit(node: hast.Root | hast.RootContent) {
    if (node.type === 'element' && node.tagName === 'a') {
      const href = node.properties?.href
      if (typeof href === 'string') node.properties.href = fix(href)
    }
    if ('children' in node) node.children.forEach((child) => visit(child as hast.RootContent))
  }

  return function (tree: hast.Root) {
    if (trailingSlashes) visit(tree)
  }
}

export default rehypeInternalLinks
