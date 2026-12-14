import type { Root, RootContent } from 'mdast'
import type { Plugin } from 'unified'
import { visit } from 'unist-util-visit'

/**
 * `:::compare` 컨테이너 안의 내용을 열(compare-col)로 나눈다. 열은 위아래로 쌓인다.
 * title이 붙은 코드 블록(예: ```python title="pandas")을 만날 때마다 새 열을 시작하므로
 * 코드 블록 바로 뒤의 출력 블록은 같은 열에 남는다.
 */
const remarkCompare: Plugin<[], Root> = () => (tree) => {
  visit(tree, (node, index, parent) => {
    if (!parent || index === undefined || node.type !== 'containerDirective') return
    if (node.name !== 'compare') return

    const columns: RootContent[][] = []
    for (const child of node.children as RootContent[]) {
      const startsColumn = child.type === 'code' && /\btitle=/.test(child.meta ?? '')
      if (startsColumn || columns.length === 0) columns.push([])
      columns[columns.length - 1].push(child)
    }

    const wrap = (children: RootContent[], className: string) =>
      ({
        type: 'blockquote',
        children,
        data: { hName: 'div', hProperties: { className: [className] } },
      }) as unknown as RootContent

    parent.children[index] = wrap(
      columns.map((col) => wrap(col, 'compare-col')),
      'compare',
    )
  })
}

export default remarkCompare
