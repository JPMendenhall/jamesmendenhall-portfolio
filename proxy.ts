/**
 * AI AGENT FETCHES -> GA4 (James, 2026-12-05: "is chatgpt or claude or any
 * other llm recommending me or the site?").
 *
 * gtag only runs in a browser, so an AI fetching a page never shows in GA4.
 * This sends one Measurement Protocol event per page an AI agent fetches,
 * named ai_<kind>_<agent> (ai_live_chatgpt_user, ai_search_oai_searchbot,
 * ai_train_gptbot), with page_location set so GA4 fills Page path.
 *
 *   live   - a person asked the AI something and it opened this page to answer
 *   search - the AI's search index crawling (what it can cite later)
 *   train  - model-training crawlers
 *
 * Off until GA_MP_SECRET is set in Vercel (GA4 Admin > Data streams >
 * jamesmendenhall.dev > Measurement Protocol API secrets). Only the
 * jamesmendenhall.dev host sends. The event goes out after the response.
 * Same list as fringe's app/ai-agents.mjs and jamesmendenhall.art middleware.ts.
 */
import { NextResponse, type NextFetchEvent, type NextRequest } from 'next/server'

const GA_ID = 'G-B4ZGWRJW6V'
const AGENTS: [string, 'live' | 'search' | 'train'][] = [
  ['ChatGPT-User', 'live'], ['Claude-User', 'live'], ['Perplexity-User', 'live'],
  ['MistralAI-User', 'live'], ['meta-externalfetcher', 'live'], ['DuckAssistBot', 'live'],
  ['OAI-SearchBot', 'search'], ['Claude-SearchBot', 'search'], ['PerplexityBot', 'search'],
  ['YouBot', 'search'],
  ['GPTBot', 'train'], ['ClaudeBot', 'train'], ['anthropic-ai', 'train'], ['Claude-Web', 'train'],
  ['CCBot', 'train'], ['Bytespider', 'train'], ['Amazonbot', 'train'], ['meta-externalagent', 'train'],
  ['cohere-ai', 'train'], ['Google-CloudVertexBot', 'train'],
]
const RE = new RegExp('(' + AGENTS.map(([a]) => a).join('|') + ')', 'i')

export const config = {
  // Pages and the text files an AI reads to find them; not Next's assets, images or the API.
  matcher: ['/((?!api/|_next/|.*\\.(?:png|jpe?g|gif|webp|avif|svg|ico|mp4|webm|js|css|map|woff2?|ttf|json)$).*)'],
}

export function proxy(request: NextRequest, event: NextFetchEvent) {
  const secret = process.env.GA_MP_SECRET
  const m = secret ? RE.exec(request.headers.get('user-agent') || '') : null
  const url = request.nextUrl
  if (secret && m && url.hostname === 'jamesmendenhall.dev') {
    const [name, kind] = AGENTS.find(([a]) => a.toLowerCase() === m[1].toLowerCase())!
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '_')
    const body = {
      client_id: 'ai_bot.' + slug,
      events: [{
        name: ('ai_' + kind + '_' + slug).slice(0, 40),
        params: { page_location: 'https://jamesmendenhall.dev' + url.pathname + url.search, agent: name, agent_kind: kind },
      }],
    }
    event.waitUntil(
      fetch('https://www.google-analytics.com/mp/collect?measurement_id=' + GA_ID + '&api_secret=' + encodeURIComponent(secret), {
        method: 'POST', body: JSON.stringify(body),
      }).then(() => undefined, () => undefined),
    )
  }
  return NextResponse.next()
}
