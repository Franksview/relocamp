// Shared by every page: visitor statistics, partner links and click counting.
// Load it before any inline script that uses `Relo`.
(function () {
  const TRACK_URL = 'https://www.movacamper.com/api/track';

  function optedOut() {
    try {
      return !!localStorage.getItem('relocamp_notrack') || localStorage.getItem('movacamper_notrack') === '1';
    } catch (e) { return false; }
  }

  // AI chat apps open links without a referrer but tag them, for example
  // ?utm_source=chatgpt.com. The API falls back to this when the referrer is empty.
  const utmSource = new URLSearchParams(location.search).get('utm_source');

  function track(event, data) {
    if (optedOut()) return;
    fetch(TRACK_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        source: 'relocamp', page: location.pathname, referrer: document.referrer || null,
        utm_source: utmSource, event: event, ...data,
      }),
      keepalive: true, // the click may navigate away before the request is done
    }).catch(function () {});
  }

  // ─── Partner links ───
  const lang = (navigator.language || 'en').slice(0, 2).toLowerCase();

  // Camperdays has one Awin programme per country. Pick it from the visitor's
  // browser language; everyone else gets the English site.
  const CAMPERDAYS_MARKETS = {
    nl: { mid: 52891, site: 'https://www.camperdays.nl' },
    de: { mid: 52889, site: 'https://www.camperdays.de' },
    fr: { mid: 52893, site: 'https://www.camperdays.fr' },
    es: { mid: 52113, site: 'https://www.camperdays.es' },
    en: { mid: 52885, site: 'https://www.camperdays.com' },
  };

  // Booking.com has one CJ programme per market, each with its own evergreen link
  // id. Languages without a joined programme (nl, en, fr) use the international one.
  // These are CJ *link* ids, not advertiser ids: those give a CJ 404 and track nothing.
  const BOOKING_LINKS = {
    de: 15734849,
    es: 15734352, pt: 15734352,
    it: 15734767,
    da: 15734870, sv: 15734870, no: 15734870, nb: 15734870, fi: 15734870,
    cs: 15735418, pl: 15735418, hu: 15735418, ro: 15735418, bg: 15735418, sk: 15735418, sl: 15735418, hr: 15735418,
    intl: 15734197,
  };

  function camperdaysUrl() {
    const m = CAMPERDAYS_MARKETS[lang] || CAMPERDAYS_MARKETS.en;
    return 'https://www.awin1.com/cread.php?awinmid=' + m.mid + '&awinaffid=2818714&ued=' + encodeURIComponent(m.site);
  }

  function bookingUrl(city) {
    const search = 'https://www.booking.com/searchresults.html?ss=' + encodeURIComponent(city || '');
    return 'https://www.jdoqocy.com/click-101710044-' + (BOOKING_LINKS[lang] || BOOKING_LINKS.intl) + '?url=' + encodeURIComponent(search);
  }

  // Links written in the HTML point to the English programme; switch them to the
  // visitor's own market.
  function localizePartnerLinks() {
    document.querySelectorAll('a[data-partner]').forEach(function (a) {
      a.href = a.dataset.partner === 'booking' ? bookingUrl(a.dataset.city) : camperdaysUrl();
    });
  }
  // Some pages load this file in the <head>, before the links exist
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', localizePartnerLinks);
  else localizePartnerLinks();

  // ─── Click counting ───
  const PROVIDERS = {
    'www.jdoqocy.com': 'booking', 'www.awin1.com': 'camperdays', 'www.getyourguide.com': 'getyourguide',
    'www.thetrainline.com': 'trainline', 'global.flixbus.com': 'flixbus', 'www.kiwi.com': 'kiwi',
    'www.tripadvisor.com': 'tripadvisor',
  };

  function linkCity(a) {
    if (a.dataset.city) return a.dataset.city;
    try {
      const params = new URL(a.href).searchParams;
      const target = params.get('url');
      return (target ? new URL(target).searchParams.get('ss') : params.get('q')) || '';
    } catch (e) { return ''; }
  }

  function onClick(e) {
    if (e.type === 'auxclick' && e.button !== 1) return;
    const a = e.target.closest && e.target.closest('a[href]');
    if (!a) return;
    if (a.dataset.deal !== undefined) {
      track('deal_click', { provider: a.dataset.provider, from: a.dataset.from, to: a.dataset.to });
    } else if (PROVIDERS[a.hostname]) {
      // `to` holds the page, so the click log shows which spot works
      track('alt_click', { provider: PROVIDERS[a.hostname], from: linkCity(a), to: location.pathname });
    }
  }
  // Capture phase: some panels stop clicks from bubbling
  document.addEventListener('click', onClick, true);
  document.addEventListener('auxclick', onClick, true);

  window.Relo = { track: track, camperdaysUrl: camperdaysUrl, bookingUrl: bookingUrl, localizePartnerLinks: localizePartnerLinks };
  track('pageview');
})();
