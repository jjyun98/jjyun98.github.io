import rss from '@astrojs/rss'
import siteConfig from '~/site.config'
import type { AstroGlobal } from 'astro'
import { getSortedPosts, postUrl } from '~/utils'

// https://docs.astro.build/en/recipes/rss/
export async function GET(_context: AstroGlobal) {
  if (!siteConfig.site) {
    console.warn(
      'Site URL is required for RSS feed generation. Skipping RSS feed generation.',
    )
    return
  }
  // 본문은 수식과 상대 경로 그림이 리더에서 깨지므로 설명만 싣는다. 최신 글이 먼저 온다.
  const posts = (await getSortedPosts()).reverse()
  return rss({
    stylesheet: '/rss.xsl',
    title: siteConfig.title,
    description: siteConfig.description,
    site: siteConfig.site,
    items: posts.map((post) => ({
      title: post.data.title,
      pubDate: post.data.published,
      description: post.data.description,
      author: post.data.author || siteConfig.author,
      link: postUrl(post.id),
    })),
    trailingSlash: siteConfig.trailingSlashes,
  })
}
