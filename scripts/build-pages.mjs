// Generates static, crawlable pages after `vite build`:
//   /mix/<brand-id>/      what to mix with each brand
//   /cocktail/<slug>/     one page per cocktail recipe
//   /drinks/              index of every brand and cocktail
// and rewrites dist/sitemap.xml to list them all. Plain Node, no dependencies.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { serveLine, drinkName } from '../src/lib/serve.mjs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const dist = join(root, 'dist')
const SITE = 'https://drunkards-dilemma.vercel.app'

const brands = JSON.parse(readFileSync(join(root, 'src/data/brands.json'), 'utf8'))
const recipes = JSON.parse(readFileSync(join(root, 'src/data/cocktailRecipes.json'), 'utf8'))
const logoBg = JSON.parse(readFileSync(join(root, 'src/data/logoBg.json'), 'utf8'))

// The logo file that exists for a brand, and the tile colour the app uses behind it
// (many logos are white or see-through, so a white tile hides them)
const logoSrc = id => {
  for (const ext of ['png', 'jpeg', 'svg']) if (existsSync(join(root, 'public/logos', `${id}.${ext}`))) return `/logos/${id}.${ext}`
  return '/logos/placeholder.svg'
}
const tile = id => logoBg[id] ?? 'hsl(215, 18%, 22%)'
const MIXER_NAME = m => m === 'none' ? 'on its own' : m

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
const slug = s => s.toLowerCase().replace(/&/g, ' and ').replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
const list = arr => arr.length <= 1 ? arr.join('') : `${arr.slice(0, -1).join(', ')} and ${arr[arr.length - 1]}`
const an = w => (/^[aeiou]/i.test(w) ? 'an' : 'a')

const CAT = { whiskey: 'whiskey', tennessee: 'Tennessee whiskey', bourbon: 'bourbon', scotch: 'Scotch whisky', vodka: 'vodka', gin: 'gin', rum: 'rum', tequila: 'tequila', mezcal: 'mezcal', liqueur: 'liqueur', cider: 'cider', beer: 'beer' }
const PRICE = { budget: 'budget-friendly', mid: 'mid-range', premium: 'premium' }

// which brands list each cocktail
const brandsByCocktail = {}
for (const b of brands) for (const c of b.cocktails) (brandsByCocktail[c] ??= []).push(b)

const CSS = `
*{box-sizing:border-box}
body{margin:0;background:#0b0f10;color:#fff;font:16px/1.6 Inter,system-ui,-apple-system,'Segoe UI',Roboto,sans-serif}
h1,h2,h3,.brand{font-family:'Space Grotesk',Inter,system-ui,sans-serif}
a{color:#ff5a7a}a:hover{color:#fff}
.wrap{max-width:760px;margin:0 auto;padding:24px 18px 48px}
header{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:28px}
.brand{display:flex;align-items:center;gap:10px;color:#fff;text-decoration:none;font-weight:800;font-size:18px}
.brand img{width:34px;height:34px}
nav a{margin-left:14px;font-size:15px}
h1{font-size:34px;line-height:1.1;margin:0 0 12px}
h2{font-size:22px;margin:32px 0 12px}
.lead{color:#d4d9db;font-size:17px;margin:0 0 20px}
.hero{display:flex;gap:18px;align-items:center;margin-bottom:8px}
.hero img{width:84px;height:84px;object-fit:contain;border-radius:16px;padding:8px;flex:none}
.facts{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 8px;padding:0;list-style:none}
.facts li{background:#1a2124;border-radius:999px;padding:6px 12px;font-size:14px;color:#e3e7e8}
.card{background:#141a1c;border-radius:16px;padding:18px 20px;margin:0 0 12px}
.card h3{margin:0 0 6px;font-size:18px}
.card ul{margin:6px 0;padding-left:20px}
.card p{margin:6px 0;color:#d4d9db}
.mixers{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:10px;padding:0;list-style:none}
.mixers li{background:#141a1c;border-radius:12px;padding:12px 14px}
.mixers b{display:block}
.mixers span{color:#b9c0c3;font-size:14px}
.links{display:flex;flex-wrap:wrap;gap:8px;padding:0;list-style:none}
.links a{display:inline-block;background:#1a2124;border-radius:999px;padding:8px 14px;color:#fff;text-decoration:none;font-size:15px}
.links a:hover{background:#ff1f3d}
.cta{display:block;text-align:center;background:#ff1f3d;color:#fff;text-decoration:none;font-weight:700;font-size:18px;border-radius:14px;padding:16px;margin:32px 0 8px}
.cta:hover{color:#fff;background:#e0102c}
footer{color:#8f989b;font-size:13px;margin-top:28px;text-align:center}
@media(max-width:520px){h1{font-size:28px}.hero img{width:64px;height:64px}}
`

function page({ path, title, description, body }) {
  const url = `${SITE}${path}`
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}" />
<link rel="canonical" href="${url}" />
<meta name="theme-color" content="#0a0808" />
<link rel="icon" type="image/svg+xml" href="/favicon.svg" />
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Space+Grotesk:wght@500;600;700&display=swap" />
<meta property="og:type" content="article" />
<meta property="og:site_name" content="Drunkard's Dilemma" />
<meta property="og:title" content="${esc(title)}" />
<meta property="og:description" content="${esc(description)}" />
<meta property="og:url" content="${url}" />
<meta property="og:image" content="${SITE}/og.png" />
<meta name="twitter:card" content="summary_large_image" />
<style>${CSS}</style>
</head>
<body>
<div class="wrap">
<header>
<a class="brand" href="/"><img src="/logo.svg" alt="" />Drunkard's Dilemma</a>
<nav><a href="/drinks/">All drinks</a><a href="/">Take the quiz</a></nav>
</header>
${body}
<a class="cta" href="/">Not sure what to drink? Take the 4-question quiz</a>
<footer>Must be legal drinking age in your jurisdiction. Drink responsibly.</footer>
</div>
<script defer src="/dd/script.js" data-endpoint="/dd"></script>
</body>
</html>
`
}

function write(path, html) {
  const dir = join(dist, path)
  mkdirSync(dir, { recursive: true })
  writeFileSync(join(dir, 'index.html'), html)
}

function recipeCard(name, { link = true } = {}) {
  const r = recipes[name]
  if (!r) return ''
  const title = link ? `<a href="/cocktail/${slug(name)}/">${esc(name)}</a>` : esc(name)
  return `<div class="card"><h3>${title}</h3><ul>${r.ingredients.map(i => `<li>${esc(i)}</li>`).join('')}</ul><p>${esc(r.method)}</p></div>`
}

const urls = ['/', '/drinks/']

// Brand pages
for (const b of brands) {
  const cat = CAT[b.category] ?? b.category
  const path = `/mix/${b.id}/`
  const notes = b.flavorNotes.slice(0, 3)
  const similar = brands.filter(o => o.id !== b.id && o.category === b.category).slice(0, 6)
  const title = `What to mix with ${b.displayName}: best mixers and cocktails`
  const description = `${b.mixers.includes('none') ? `How to serve ${b.displayName}` : `Best mixers for ${b.displayName} (${list(b.mixers.slice(0, 3))})`} ${b.cocktails.length ? `plus ${b.cocktails.length} cocktail recipes, with ingredients and steps` : 'with how to pour it'}.`
  const body = `
<div class="hero"><img src="${esc(logoSrc(b.id))}" style="background:${esc(tile(b.id))}" alt="${esc(b.displayName)} logo" /><h1>What to mix with ${esc(b.displayName)}</h1></div>
<p class="lead">${esc(b.displayName)} is ${an(PRICE[b.priceTier])} ${esc(PRICE[b.priceTier])} ${esc(cat)} at ${esc(b.abv)}% ABV${notes.length ? `, with ${esc(list(notes))} notes` : ''}. ${b.mixers.includes('none') ? `It is best ${b.category === 'beer' ? 'poured' : 'served'} on its own` : `It pours best with ${esc(list(b.mixers.slice(0, 2)))}`}.</p>
<ul class="facts"><li>${esc(cat)}</li><li>${esc(b.abv)}% ABV</li><li>${esc(b.strength)}</li><li>${esc(PRICE[b.priceTier])}</li></ul>
<h2>Best mixers for ${esc(b.displayName)}</h2>
<ul class="mixers">${b.mixers.map(m => `<li><b>${esc(MIXER_NAME(m))}</b><span>${esc(serveLine(b, m))}</span></li>`).join('')}</ul>
${b.cocktails.length ? `<h2>Cocktails to make with ${esc(b.displayName)}</h2>
${b.cocktails.map(c => recipeCard(c)).join('')}` : ''}
<h2>When it fits</h2>
<p class="lead">Good for ${esc(list(b.occasions))}${b.weatherFits.filter(w => w !== 'any').length ? `, in ${esc(list(b.weatherFits.filter(w => w !== 'any')))} weather` : ''}.</p>
${similar.length ? `<h2>Other ${esc(cat)} to try</h2><ul class="links">${similar.map(o => `<li><a href="/mix/${esc(o.id)}/">${esc(o.displayName)}</a></li>`).join('')}</ul>` : ''}
`
  write(path, page({ path, title, description, body }))
  urls.push(path)
}

// Cocktail pages
for (const name of Object.keys(recipes)) {
  const path = `/cocktail/${slug(name)}/`
  const r = recipes[name]
  const made = brandsByCocktail[name] ?? []
  const related = [...new Set(made.flatMap(b => b.cocktails))].filter(c => c !== name).slice(0, 8)
  const title = `${name} recipe: ingredients and how to make it`
  const description = `How to make a ${name}: ${r.ingredients.length} ingredients${made.length ? `, made with ${made.map(b => b.displayName).join(', ')}` : ''}.`
  const body = `
<h1>${esc(name)}</h1>
<p class="lead">${esc(name)} takes ${r.ingredients.length} ingredients${made.length ? ` and works with ${esc(list(made.map(b => b.displayName)))}` : ''}.</p>
${recipeCard(name, { link: false })}
${made.length ? `<h2>Made with</h2><ul class="links">${made.map(b => `<li><a href="/mix/${esc(b.id)}/">${esc(b.displayName)}</a></li>`).join('')}</ul>` : ''}
${related.length ? `<h2>More cocktails like this</h2><ul class="links">${related.map(c => `<li><a href="/cocktail/${slug(c)}/">${esc(c)}</a></li>`).join('')}</ul>` : ''}
`
  write(path, page({ path, title, description, body }))
  urls.push(path)
}

// Index of everything
const byCat = {}
for (const b of brands) (byCat[CAT[b.category] ?? b.category] ??= []).push(b)
const indexBody = `
<h1>Every drink and cocktail</h1>
<p class="lead">${brands.length} bottles and ${Object.keys(recipes).length} cocktail recipes. Pick a bottle to see what to mix with it.</p>
${Object.entries(byCat).sort(([a], [b]) => a.localeCompare(b)).map(([cat, bs]) => `<h2>${esc(cat[0].toUpperCase() + cat.slice(1))}</h2><ul class="links">${bs.map(b => `<li><a href="/mix/${esc(b.id)}/">${esc(b.displayName)}</a></li>`).join('')}</ul>`).join('')}
<h2>Cocktails</h2>
<ul class="links">${Object.keys(recipes).sort().map(c => `<li><a href="/cocktail/${slug(c)}/">${esc(c)}</a></li>`).join('')}</ul>
`
write('/drinks/', page({ path: '/drinks/', title: "All drinks and cocktail recipes | Drunkard's Dilemma", description: `Browse ${brands.length} bottles and ${Object.keys(recipes).length} cocktail recipes: what to mix with each, with ingredients and steps.`, body: indexBody }))

// Branded 404: Vercel serves dist/404.html for any path that doesn't exist
writeFileSync(join(dist, '404.html'), page({ path: '/404', title: "Page not found | Drunkard's Dilemma", description: "This page doesn't exist.", body: `
<h1>Wrong turn.</h1>
<p class="lead">That page doesn't exist. Maybe the link was cut off, or maybe it's been a long night.</p>
<ul class="links"><li><a href="/">Take the quiz</a></li><li><a href="/drinks/">All drinks and cocktails</a></li></ul>
` }).replace('<link rel="canonical" href="https://drunkards-dilemma.vercel.app/404" />', '<meta name="robots" content="noindex" />'))

// Sitemap
writeFileSync(join(dist, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(u => `  <url><loc>${SITE}${u}</loc></url>`).join('\n')}
</urlset>
`)

console.log(`build-pages: ${brands.length} brand pages, ${Object.keys(recipes).length} cocktail pages, 1 index, sitemap with ${urls.length} URLs`)
