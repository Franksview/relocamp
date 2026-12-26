// Renders the live deals on a city page. Used twice: by api/city.js on the server,
// so search engines and AI assistants can read the deals, and in the browser, which
// refreshes them because the server's copy can be an hour old.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.CityDeals = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const MAX_CARDS = 12;

  function escHtml(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  const unique = list => [...new Set(list.filter(Boolean))];
  const destinations = deals => unique(deals.map(d => d.to));

  function card(d, city) {
    const url = /^https?:\/\//i.test(d.url || '') ? d.url : `/?from=${city.slug}`;
    return `
      <a href="${escHtml(url)}" target="_blank" rel="noopener" class="deal-card" data-deal data-provider="${escHtml(d.provider)}" data-from="${city.slug}" data-to="${escHtml(d.to)}">
        <div class="deal-route">${escHtml(d.from || city.name)} → ${escHtml(d.to)}</div>
        <div class="deal-meta">${escHtml(d.date_range || 'Flexible dates')} · ${escHtml(d.vehicle || 'Campervan')}</div>
        <div class="deal-price">${escHtml(d.price || 'See price')}</div>
      </a>`;
  }

  function cards(deals, city) {
    if (deals.length === 0) {
      return `<p class="deals-empty">No live deals from ${escHtml(city.name)} right now. Deals change daily, so check back soon or <a href="/">see which cities have deals</a>.</p>`;
    }
    const more = deals.length > MAX_CARDS
      ? `<p class="deals-more"><a href="/?from=${city.slug}">See all ${deals.length} deals from ${escHtml(city.name)} on the map →</a></p>`
      : '';
    return deals.slice(0, MAX_CARDS).map(d => card(d, city)).join('') + more;
  }

  // common.js points these to the visitor's own Booking.com programme
  function stays(deals) {
    return destinations(deals).slice(0, 4).map(c => {
      const search = 'https://www.booking.com/searchresults.html?ss=' + encodeURIComponent(c);
      const url = 'https://www.jdoqocy.com/click-101710044-15734197?url=' + encodeURIComponent(search);
      return `<a href="${escHtml(url)}" data-partner="booking" data-city="${escHtml(c)}" target="_blank" rel="sponsored noopener" class="more-btn">Stays in ${escHtml(c)}</a>`;
    }).join('');
  }

  // Browser only
  async function refresh(city) {
    const el = document.getElementById('liveDeals');
    try {
      const res = await fetch('https://www.movacamper.com/api/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ from: city.slug, radius: 100 }),
      });
      if (!res.ok) throw new Error('fetch failed');
      const deals = (await res.json()).deals || [];
      el.innerHTML = cards(deals, city);
      document.getElementById('arrivalStayLinks').innerHTML = stays(deals);
      document.getElementById('arrivalStays').hidden = deals.length === 0;
      Relo.localizePartnerLinks();
    } catch (e) {
      // Keep the server's copy if there is one
      if (!el.querySelector('.deal-card')) {
        el.innerHTML = '<p class="deals-empty">Could not load live deals. <a href="/">Open the map →</a></p>';
      }
    }
  }

  return { escHtml, destinations, cards, stays, refresh };
});
