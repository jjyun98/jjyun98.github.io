import type * as hast from 'hast'
import type { RehypePlugin } from '@astrojs/markdown-remark'
import { h } from 'hastscript'
import { toString } from 'hast-util-to-string'

/**
 * Wrap markdown <table> elements in a container, and label every body cell with its
 * column header (data-label) so that narrow screens can show each row as a stacked card.
 * A column whose header is empty (row labels) marks its cells as the card title.
 */
export const rehypeTableWrapper: RehypePlugin = () => {
  function isElement(content: hast.RootContent | hast.ElementContent): content is hast.Element {
    return content.type === 'element'
  }

  function rowsOf(node: hast.Element, section: string): hast.Element[] {
    const sec = node.children.filter(isElement).filter((c) => c.tagName === section)
    return sec.flatMap((s) => s.children.filter(isElement).filter((c) => c.tagName === 'tr'))
  }

  function labelTable(table: hast.Element) {
    const headRow = rowsOf(table, 'thead')[0]
    if (!headRow) return
    const labels = headRow.children
      .filter(isElement)
      .filter((c) => c.tagName === 'th' || c.tagName === 'td')
      .map((c) => toString(c).trim())
    for (const tr of rowsOf(table, 'tbody')) {
      tr.children.filter(isElement).forEach((cell, i) => {
        const label = labels[i] ?? ''
        cell.properties = cell.properties ?? {}
        if (label) cell.properties.dataLabel = label
        else if (i === 0) cell.properties.className = ['row-head']
      })
    }
  }

  function transformTree(node: hast.Root | hast.Element) {
    if (!node.children) return
    node.children = node.children.map((child) => {
      if (!isElement(child)) return child
      if (child.tagName === 'table') {
        labelTable(child)
        return h('div.table-wrapper', [child])
      }
      transformTree(child)
      return child
    })
  }

  return function (tree: hast.Root) {
    transformTree(tree)
  }
}

export default rehypeTableWrapper
