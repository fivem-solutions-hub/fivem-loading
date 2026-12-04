/* locale.js — universal NUI locale runtime for resources.
 * Pulls the central dictionaries from bridge, translates rendered text
 * nodes (exact match + segmented match), and switches dir/lang per player.
 * Safe to include in any NUI page; it never throws into the host app.
 */
(function () {
  'use strict';
  if (window.__coreLocaleRuntime) return;
  window.__coreLocaleRuntime = true;

  var LANG = 'ar';
  var DICT = { ar: {}, en: {} };
  var byAr = new Map();
  var byEn = new Map();
  var ORIG = new WeakMap();
  var LAST = new WeakMap();
  var AORIG = new WeakMap();
  var ALAST = new WeakMap();
  var observer = null;
  var applying = false;

  var SKIP_TAGS = {
    SCRIPT: 1, STYLE: 1, CODE: 1, PRE: 1, TEXTAREA: 1, INPUT: 1, CANVAS: 1, SVG: 1,
    MATH: 1, TEMPLATE: 1, NOSCRIPT: 1, IFRAME: 1, OBJECT: 1, VIDEO: 1, AUDIO: 1
  };
  // Attribute localization (placeholder/title/aria-label/alt/tooltip) must still
  // reach form controls: a search box authored in Arabic needs its placeholder
  // translated even though its text content is never walked.
  var SKIP_ATTR_TAGS = {
    SCRIPT: 1, STYLE: 1, CODE: 1, PRE: 1, CANVAS: 1, SVG: 1,
    MATH: 1, TEMPLATE: 1, NOSCRIPT: 1, IFRAME: 1, OBJECT: 1, VIDEO: 1, AUDIO: 1
  };
  var ATTRS = ['placeholder', 'title', 'aria-label', 'alt', 'data-tooltip'];

  function norm(value) {
    return String(value == null ? '' : value)
      .replace(/[\u200e\u200f\u202a-\u202e]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function hasArabic(value) {
    return /[\u0600-\u06FF]/.test(String(value || ''));
  }

  // Digit/punctuation-only values are never indexable. A pair like "٥" <-> "5"
  // or "٬" <-> "," would rewrite every price, count and timer rendered by the
  // page, so only pairs that carry real Arabic letters take part.
  function hasArabicLetter(value) {
    return /[\u0621-\u064A\u066E-\u06D3\u06FA-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFBB1\uFBD3-\uFDFD\uFE80-\uFEFC]/.test(String(value || ''));
  }

  // English-authored nodes must never receive the markup that surrounds the
  // Arabic dictionary string (colour tags, ^3 codes, <font> wrappers): the page
  // owns that styling, not the dictionary.
  function stripMarkup(value) {
    return String(value == null ? '' : value)
      .replace(/<\/?[a-zA-Z][^>]*>/g, ' ')
      .replace(/\^#?[0-9a-fA-F]/g, '')
      .replace(/~\w~/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function cleanHit(value, source) {
    if (LANG === 'ar' && !hasArabicLetter(source)) return stripMarkup(value);
    return value;
  }

  function isSkipped(el, forAttr) {
    if (!el || el.nodeType !== 1) return false;
    if ((forAttr ? SKIP_ATTR_TAGS : SKIP_TAGS)[el.tagName]) return true;
    if (el.getAttribute && (el.getAttribute('translate') === 'no' || el.hasAttribute('data-no-i18n'))) return true;
    if (el.classList && (el.classList.contains('notranslate') || el.classList.contains('no-i18n'))) return true;
    if (el.isContentEditable) return true;
    return false;
  }

  function flatten(source, prefix, target) {
    Object.keys(source || {}).forEach(function (key) {
      var value = source[key];
      var path = prefix ? prefix + '.' + key : key;
      if (value && typeof value === 'object' && !Array.isArray(value)) flatten(value, path, target);
      else if (typeof value === 'string') target[path] = value;
    });
    return target;
  }

  function buildPairs() {
    byAr = new Map();
    byEn = new Map();
    Object.keys(DICT.ar || {}).forEach(function (key) {
      var ar = DICT.ar[key];
      var en = DICT.en ? DICT.en[key] : null;
      if (typeof ar !== 'string' || typeof en !== 'string' || !ar || !en || ar === en) return;
      if (!hasArabicLetter(ar)) return;
      var na = norm(ar);
      var ne = norm(en);
      if (!na || !ne) return;
      if (!byAr.has(na)) byAr.set(na, en);
      if (!byEn.has(ne)) byEn.set(ne, ar);
    });
  }

  function translateString(raw) {
    var n = norm(raw);
    if (!n) return null;
    var map = LANG === 'en' ? byAr : byEn;
    if (!map.size) return null;
    if (map.has(n)) return cleanHit(map.get(n), raw);
    if (LANG === 'en') {
      var pattern = translatePattern(raw);
      if (pattern) return pattern;
    }
    // Segmented match: "المتجر: 5" -> "Store: 5" without touching digits/user text.
    var parts = raw.split(/([:：|·•()\[\]\u060c]+|\s+-\s+)/);
    if (parts.length < 2) return null;
    var changed = false;
    var out = parts.map(function (part) {
      var hit = map.get(norm(part));
      if (hit) { changed = true; return cleanHit(hit, part); }
      return part;
    }).join('');
    return changed ? out : null;
  }

  // Arabic time expressions the generic pair lookup cannot reorder:
  // "منذ 5 دقائق" must become "5 minutes ago", not "ago 5 minutes", and
  // "مساءا 5:30" must become "5:30 PM". Both are produced at runtime by
  // time helpers, so a static pair can never cover them.
  var REL_UNIT = {
    'ثانية': ['second', 'seconds'], 'ثوان': ['second', 'seconds'], 'ثانيتين': ['second', 'seconds'],
    'دقيقة': ['minute', 'minutes'], 'دقائق': ['minute', 'minutes'], 'دقيقتين': ['minute', 'minutes'],
    'ساعة': ['hour', 'hours'], 'ساعات': ['hour', 'hours'], 'ساعتين': ['hour', 'hours'],
    'يوم': ['day', 'days'], 'أيام': ['day', 'days'], 'يومين': ['day', 'days'],
    'شهر': ['month', 'months'], 'شهور': ['month', 'months'], 'شهرين': ['month', 'months'],
    'سنة': ['year', 'years'], 'سنوات': ['year', 'years'], 'عام': ['year', 'years'], 'عامين': ['year', 'years']
  };
  var REL_FIXED = {
    'ثانية واحدة': '1 second', 'دقيقة واحدة': '1 minute',
    'ساعة واحدة': '1 hour', 'عام واحد': '1 year',
    'ثانيتين': '2 seconds', 'دقيقتين': '2 minutes', 'ساعتين': '2 hours',
    'يومين': '2 days', 'شهرين': '2 months', 'عامين': '2 years',
    'يوم': '1 day', 'شهر': '1 month', 'سنة': '1 year', 'عام': '1 year'
  };

  function translatePattern(raw) {
    var lead = /^\s*/.exec(raw)[0];
    var rest = raw.slice(lead.length).replace(/\s+$/, '');
    if (!rest) return null;
    var tail = raw.slice(lead.length + rest.length);
    var m = /^منذ\s+(\d+)\s+(\S+)$/.exec(rest);
    if (m && REL_UNIT[m[2]]) {
      var unit = REL_UNIT[m[2]];
      return lead + m[1] + ' ' + (m[1] === '1' ? unit[0] : unit[1]) + ' ago' + tail;
    }
    m = /^منذ\s+(.+)$/.exec(rest);
    if (m && REL_FIXED[m[1]]) return lead + REL_FIXED[m[1]] + ' ago' + tail;
    m = /^(صباحا|صباحاً|صباح|مساءا|مساءً|مساء)\s+(\d{1,2}:\d{2})(?:\s+-\s+(.+))?$/.exec(rest);
    if (m) {
      var suffix = /^(صباح)/.test(m[1]) ? 'AM' : 'PM';
      return lead + m[2] + ' ' + suffix + (m[3] ? ' - ' + m[3] : '') + tail;
    }
    return null;
  }

  function translateNode(node) {
    if (!node || node.nodeType !== 3) return;
    var parent = node.parentNode;
    if (!parent || isSkipped(parent)) return;
    var current = node.nodeValue;
    var original;
    if (ORIG.has(node)) {
      if (current !== LAST.get(node)) { ORIG.set(node, current); original = current; }
      else original = ORIG.get(node);
    } else {
      ORIG.set(node, current);
      original = current;
    }
    var translated = translateString(original);
    var next = translated == null ? original : translated;
    LAST.set(node, next);
    if (current !== next) node.nodeValue = next;
  }

  function translateAttr(el, attr) {
    if (!el || el.nodeType !== 1 || isSkipped(el, true)) return;
    if (!el.hasAttribute || !el.hasAttribute(attr)) return;
    var current = el.getAttribute(attr);
    var store = AORIG.get(el) || {};
    var last = ALAST.get(el) || {};
    var original;
    if (Object.prototype.hasOwnProperty.call(store, attr)) {
      if (current !== last[attr]) { store[attr] = current; original = current; }
      else original = store[attr];
    } else { store[attr] = current; original = current; }
    var translated = translateString(original);
    var next = translated == null ? original : translated;
    last[attr] = next;
    AORIG.set(el, store);
    ALAST.set(el, last);
    if (current !== next) el.setAttribute(attr, next);
  }

  function walk(root) {
    if (!root) return;
    if (root.nodeType === 3) { translateNode(root); return; }
    if (root.nodeType !== 1) return;
    for (var i = 0; i < ATTRS.length; i++) translateAttr(root, ATTRS[i]);
    if (isSkipped(root)) return;
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, null);
    var node = walker.nextNode();
    while (node) {
      if (node.nodeType === 3) translateNode(node);
      else if (node.nodeType === 1) {
        for (var a = 0; a < ATTRS.length; a++) translateAttr(node, ATTRS[a]);
        if (isSkipped(node)) { node = walker.nextSibling(); continue; }
      }
      node = walker.nextNode();
    }
  }

  function applyDirection() {
    var html = document.documentElement;
    if (!html) return;
    // Text-only localization (2026-11-08): never flip dir at runtime. The
    // layout keeps the direction authored in the page; only <html lang> is
    // refreshed so Arabic picks up its font. No rtl/ltr switching here.
    html.setAttribute('lang', LANG);
  }

  function applyAll() {
    if (applying) return;
    applying = true;
    try {
      applyDirection();
      walk(document.body || document.documentElement);
      if (document.title) {
        var t = translateString(document.title);
        if (t) document.title = t;
      }
    } catch (error) { /* never break the host UI */ }
    applying = false;
  }

  function startObserver() {
    if (observer || !document.body) return;
    observer = new MutationObserver(function (mutations) {
      for (var i = 0; i < mutations.length; i++) {
        var m = mutations[i];
        if (m.type === 'characterData') translateNode(m.target);
        else if (m.type === 'attributes') translateAttr(m.target, m.attributeName);
        else if (m.type === 'childList') {
          for (var j = 0; j < m.addedNodes.length; j++) walk(m.addedNodes[j]);
        }
      }
    });
    observer.observe(document.body, {
      childList: true, subtree: true, characterData: true,
      attributes: true, attributeFilter: ATTRS
    });
  }

  function merge(target, source) {
    Object.keys(source || {}).forEach(function (key) {
      var value = source[key];
      if (value && typeof value === 'object' && !Array.isArray(value)) {
        if (!target[key] || typeof target[key] !== 'object') target[key] = {};
        merge(target[key], value);
      } else if (typeof value === 'string') {
        target[key] = value;
      }
    });
    return target;
  }

  function getJson(url) {
    return fetch(url, { cache: 'no-store' }).then(function (r) {
      if (!r.ok) throw new Error('http ' + r.status);
      return r.json();
    });
  }

  function fetchCentral() {
    var bases = [
      'https://cfx-nui-bridge/central/',
      'https://bridge/central/'
    ];
    var chain = Promise.reject(new Error('no base'));
    bases.forEach(function (base) {
      chain = chain.catch(function () {
        return getJson(base + 'index.json').then(function (index) {
          return Promise.all([getJson(base + 'ar.json'), getJson(base + 'en.json')]).then(function (core) {
            var ar = core[0];
            var en = core[1];
            var jobs = (index.namespaces || []).map(function (ns) {
              return Promise.all([
                getJson(base + ns + '.ar.json').catch(function () { return null; }),
                getJson(base + ns + '.en.json').catch(function () { return null; })
              ]).then(function (frag) {
                if (frag[0]) merge(ar, frag[0]);
                if (frag[1]) merge(en, frag[1]);
              });
            });
            return Promise.all(jobs).then(function () { return { ar: ar, en: en }; });
          });
        });
      });
    });
    return chain.then(function (pack) {
      return { ar: flatten(pack.ar, '', {}), en: flatten(pack.en, '', {}) };
    });
  }

  function fetchHandshake() {
    var host = String(location.hostname || '').replace(/^cfx-nui-/, '');
    if (!host) return Promise.reject(new Error('no host'));
    return fetch('https://cfx-nui-' + host + '/localeRequest', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{}'
    }).then(function (r) { return r.json(); }).then(function (pack) {
      if (!pack || !pack.ar || !pack.en) throw new Error('bad pack');
      if (pack.lang === 'en' || pack.lang === 'ar') LANG = pack.lang;
      return { ar: pack.ar, en: pack.en };
    });
  }

  function saveCache(pack) {
    try {
      localStorage.setItem('locale_cache_v2', JSON.stringify({ at: Date.now(), ar: pack.ar, en: pack.en }));
    } catch (error) { /* quota */ }
  }

  function loadCache() {
    try {
      var raw = localStorage.getItem('locale_cache_v2');
      if (!raw) return null;
      var pack = JSON.parse(raw);
      if (pack && pack.ar && pack.en) return pack;
    } catch (error) { }
    return null;
  }

  function install(pack) {
    DICT = { ar: pack.ar || {}, en: pack.en || {} };
    buildPairs();
    applyAll();
  }

  function boot() {
    // Host pages with their own complete i18n engine (e.g. phone, whose
    // dictionaries are keyed by Portuguese source text) must not be translated
    // twice by this generic runtime.
    if (window.I18N) return;
    applyDirection();
    var cached = loadCache();
    if (cached) install(cached);
    startObserver();
    applyAll();
    fetchCentral().catch(fetchHandshake).then(function (pack) {
      install(pack);
      saveCache(pack);
    }).catch(function () { /* host locale unavailable */ });
  }

  window.addEventListener('message', function (event) {
    var data = event && event.data;
    if (!data || !data.localePack) return;
    var pack = data.localePack;
    if (pack.lang === 'ar' || pack.lang === 'en') LANG = pack.lang;
    if (pack.ar && pack.en) {
      install(pack);
      saveCache(pack);
    } else {
      applyAll();
    }
  });

  window.uiLocale = {
    setLanguage: function (code) { if (code === 'ar' || code === 'en') { LANG = code; applyAll(); } },
    getLanguage: function () { return LANG; },
    translate: translateString,
    refresh: applyAll
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
