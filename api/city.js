// Serves /deals/<city> with the current deals written into the HTML, so search
// engines and AI assistants that don't run JavaScript can read them.
const fs = require('fs');
const path = require('path');
const cities = require('../lib/cities.js');
const { escHtml, destinations, cards, stays } = require('../public/city.js');

const template = fs.readFileSync(path.join(__dirname, '..', 'templates', 'city.html'), 'utf8');

async function fetchDeals(slug) {
  const res = await fetch('https://www.movacamper.com/api/search', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: slug, radius: 100 }),
    signal: AbortSignal.timeout(6000),
  });
  if (!res.ok) throw new Error(`search returned ${res.status}`);
  return (await res.json()).deals || [];
}

const listText = items => items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;

function costFact(deals, today) {
  const prices = [...new Set(deals.map(d => d.price).filter(Boolean))];
  if (prices.length === 0) return 'Prices differ per deal and per season.';
  if (prices.length === 1) return `On ${today} every live deal we list here costs ${prices[0]}.`;
  return `On ${today} the live deals here have these prices: ${listText(prices.slice(0, 5))}.`;
}

// `deals` is null when the search failed: the page then loads them in the browser
function renderPage(slug, deals, now = new Date()) {
  const city = { slug, ...cities[slug] };
  const today = now.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Amsterdam' });
  const live = deals || [];
  const to = destinations(live);
  const values = {
    slug,
    name: city.name,
    country: city.country,
    flag: city.flag,
    intro: city.intro,
    liveLabel: deals ? `Live · ${today}` : 'Live',
    routesTitle: to.length ? `Where you can drive from ${city.name} right now` : `Route ideas from ${city.name}`,
    costFact: costFact(live, today),
    whereFact: to.length
      ? `On ${today} there ${live.length === 1 ? 'is 1 live deal' : `are ${live.length} live deals`} from or near ${city.name}, to ${listText(to.length > 9 ? [...to.slice(0, 8), 'other cities'] : to)}.`
      : 'That depends on the deals of the day, and you can see them on the Relocamp map.',
  };
  const html = {
    cards: deals ? cards(live, city) : '<p class="deals-empty">Loading current deals…</p>',
    stays: stays(live),
    staysHidden: to.length ? '' : ' hidden',
    routes: (to.length ? to : city.routes).map(c => `<li><a href="/?from=${slug}">${escHtml(city.name)} → ${escHtml(c)}</a></li>`).join('\n'),
  };

  // Text inside the JSON-LD needs JSON escaping instead of HTML escaping
  const fill = (part, escape) => part.replace(/\{\{(\w+)\}\}/g, (_, key) => key in html ? html[key] : escape(values[key]));
  const forJson = s => JSON.stringify(s).slice(1, -1).replace(/</g, '\\u003c');
  return template
    .split(/(<script type="application\/ld\+json">[\s\S]*?<\/script>)/)
    .map((part, i) => fill(part, i % 2 ? forJson : escHtml))
    .join('');
}

module.exports = async function handler(req, res) {
  const slug = String(req.query.city || '');
  res.setHeader('Content-Type', 'text/html; charset=utf-8');

  if (!Object.hasOwn(cities, slug)) {
    res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=3600');
    return res.status(404).send('<!DOCTYPE html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Page not found | Relocamp</title><body style="font-family:sans-serif;padding:40px"><h1>We don\'t have a page for this city</h1><p><a href="/deals">See all cities</a> or <a href="/">search on the map</a>.</p></body></html>');
  }

  let deals = null;
  try {
    deals = await fetchDeals(slug);
  } catch (e) {
    console.error(`Deals for ${slug} failed:`, e.message);
  }
  // Keep a page without deals only briefly, so it recovers soon after a failure
  res.setHeader('Cache-Control', `public, max-age=0, s-maxage=${deals ? 3600 : 60}, stale-while-revalidate=3600`);
  return res.status(200).send(renderPage(slug, deals));
};
module.exports.renderPage = renderPage;
