import type { APIRoute } from 'astro'
import { isPublic } from '../contact'

export const GET: APIRoute = ({ site }) =>
  new Response(
    isPublic
      ? `User-agent: *\nAllow: /\nSitemap: ${new URL('sitemap-index.xml', site)}\n`
      : 'User-agent: *\nDisallow: /\n',
  )
