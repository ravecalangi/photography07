/**
 * components.js
 * Loads header.html and footer.html into every page, then
 * initialises all shared behaviours (music, scroll-reveal,
 * sticky nav, menu overlay, film reel).
 *
 * Usage: add ONE script tag at the end of <body> on every page:
 *   <script src="components/components.js"></script>
 *
 * The script resolves the path to /components/ relative to the
 * document root, so it works from any depth (root or sub-folder).
 */

(function () {
  'use strict';

  // ── Path helper ──────────────────────────────────────────────
  // Builds an absolute URL to a file inside /components/ from
  // wherever the current page lives.
  function componentUrl(filename) {
    // Find this script's own src to anchor the path
    var scripts = document.querySelectorAll('script[src*="components.js"]');
    var base = '';
    if (scripts.length) {
      var src = scripts[scripts.length - 1].getAttribute('src');
      // strip the filename, keep the directory
      base = src.replace(/components\.js$/, '');
    }
    return base + filename;
  }

  // ── Fetch & inject helper ─────────────────────────────────────
  function load(url, callback) {
    var xhr = new XMLHttpRequest();
    xhr.open('GET', url);
    xhr.onload = function () {
      if (xhr.status >= 200 && xhr.status < 300) callback(xhr.responseText);
      else console.warn('[components.js] Could not load', url, xhr.status);
    };
    xhr.onerror = function () { console.warn('[components.js] Network error loading', url); };
    xhr.send();
  }

  // ── Inject header ─────────────────────────────────────────────
  function injectHeader(html) {
    var target = document.getElementById('site-header');
    if (!target) {
      // fallback: prepend to body
      target = document.createElement('div');
      target.id = 'site-header';
      document.body.insertBefore(target, document.body.firstChild);
    }
    target.innerHTML = html;
    initNav();
    initMenu();
    markCurrentPage();
  }

  // ── Inject footer ─────────────────────────────────────────────
  function injectFooter(html) {
    var target = document.getElementById('site-footer');
    if (!target) {
      target = document.createElement('div');
      target.id = 'site-footer';
      document.body.appendChild(target);
    }
    target.innerHTML = html;

    // Fix relative audio path: always point to root audio/ folder
    var audio = document.getElementById('bgm');
    if (audio) {
      var scriptSrc = document.querySelector('script[src*="components.js"]');
      if (scriptSrc) {
        var base = scriptSrc.getAttribute('src').replace(/components\/components\.js$/, '');
        audio.src = base + 'audio/1975.mp3';
      }
    }

    initMusic();
  }

  // ── Music toggle ──────────────────────────────────────────────
  function initMusic() {
    var a = document.getElementById('bgm');
    var b = document.getElementById('music');
    if (!a || !b) return;

    a.volume = 0.5;
    var SKIP = 4;

    // Restore saved state from sessionStorage
    var savedTime = parseFloat(sessionStorage.getItem('bgm_time') || '0');
    var wasOn = sessionStorage.getItem('bgm_muted') === 'false';

    function seek() {
      try { a.currentTime = savedTime > SKIP ? savedTime : SKIP; } catch (e) {}
    }

    a.addEventListener('ended', function () {
      savedTime = SKIP;
      a.currentTime = SKIP;
      var r = a.play(); if (r && r.catch) r.catch(function () {});
    });

    // Save position + state continuously
    setInterval(function () {
      if (!a.paused) {
        sessionStorage.setItem('bgm_time', a.currentTime);
        sessionStorage.setItem('bgm_muted', 'false');
      }
    }, 500);

    window.addEventListener('pagehide', function () {
      sessionStorage.setItem('bgm_time', a.currentTime);
      sessionStorage.setItem('bgm_muted', a.paused ? 'true' : 'false');
    });

    function setState(on) {
      b.textContent = on ? 'Music on' : 'Music off';
      b.setAttribute('aria-pressed', on);
    }

    // Resume if user had it playing on the previous page
    if (wasOn) {
      a.muted = false;
      function startPlay() {
        seek();
        var p = a.play(); if (p && p.catch) p.catch(function () {});
      }
      if (a.readyState >= 1) startPlay(); else a.addEventListener('loadedmetadata', startPlay, { once: true });
      setState(true);
    } else {
      a.muted = true;
      setState(false);
    }

    b.addEventListener('click', function () {
      if (a.paused || a.muted) {
        a.muted = false;
        if (a.readyState >= 1) seek(); else a.addEventListener('loadedmetadata', seek, { once: true });
        var q = a.play(); if (q && q.catch) q.catch(function () {});
        sessionStorage.setItem('bgm_muted', 'false');
        setState(true);
      } else {
        a.pause();
        sessionStorage.setItem('bgm_muted', 'true');
        setState(false);
      }
    });
  }

  // ── Scroll-reveal ─────────────────────────────────────────────
  function initScrollReveal() {
    var els = document.querySelectorAll('.rv');
    if (!('IntersectionObserver' in window)) {
      els.forEach(function (e) { e.classList.add('in'); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (x) {
        if (x.isIntersecting) { x.target.classList.add('in'); io.unobserve(x.target); }
      });
    }, { threshold: 0.1, rootMargin: '0px 0px -5% 0px' });
    els.forEach(function (e) { io.observe(e); });
  }

  // ── Sticky / hide-on-scroll nav ───────────────────────────────
  function initNav() {
    var h = document.querySelector('.nav');
    if (!h) return;
    var last = window.scrollY;
    function chk() {
      var y = window.scrollY;
      h.classList.toggle('stuck', y > 40);
      if (Math.abs(y - last) > 6) {
        h.classList.toggle('hide', y > last && y > 80);
        last = y;
      }
      if (y <= 80) h.classList.remove('hide');
    }
    window.addEventListener('scroll', chk, { passive: true });
    chk();
  }

  // ── Current page indicator in the menu ───────────────────────
  function markCurrentPage() {
    // "/about.html", "/about" and "about.html" all become "about"
    function pageName(path) {
      return path.split('/').pop().replace(/\.html$/, '') || 'index';
    }
    var here = pageName(window.location.pathname);
    if (/^couple\d+$/.test(here)) here = 'stories';   // story pages belong to Stories

    document.querySelectorAll('#menu li a').forEach(function (a) {
      if (pageName(a.getAttribute('href')) === here) a.setAttribute('aria-current', 'page');
    });

    // Styles live here so every page gets them, including ones without shared.css.
    // currentColor keeps each page's own menu color.
    var style = document.createElement('style');
    style.textContent =
      '.menu-ov li a{position:relative}' +
      '.menu-ov li a[aria-current="page"]{opacity:1}' +
      '.menu-ov li a[aria-current="page"]::before{content:"";position:absolute;' +
      'right:calc(100% + 12px);top:50%;width:18px;height:1px;background:currentColor}';
    document.head.appendChild(style);
  }

  // ── Menu overlay ──────────────────────────────────────────────
  function initMenu() {
    var o = document.getElementById('menu');
    var t = document.getElementById('menuBtn');
    var c = document.getElementById('menuClose');
    if (!o || !t || !c) return;

    // Put Close exactly where Menu is, whatever the page CSS says
    function placeClose() {
      var r = t.getBoundingClientRect();
      c.style.position = 'fixed';
      c.style.top = r.top + 'px';
      c.style.left = r.left + 'px';
      c.style.height = r.height + 'px';
      c.style.margin = '0';
    }
    window.addEventListener('resize', function () {
      if (o.classList.contains('open')) placeClose();
    });

    function set(v) {
      if (v) placeClose();
      o.classList.toggle('open', v);
      t.setAttribute('aria-expanded', v);
      document.body.style.overflow = v ? 'hidden' : '';
      (v ? c : t).focus({ preventScroll: true });
    }

    t.addEventListener('click', function () { set(true); });
    c.addEventListener('click', function () { set(false); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && o.classList.contains('open')) set(false);
    });
  }

  // ── Film reel (index.html only — skips if elements missing) ───
  function initReel() {
    var btns   = document.querySelectorAll('#reel button');
    var player = document.getElementById('player');
    var nowEl  = document.getElementById('now');
    if (!btns.length || !player || !nowEl) return;

    var allG = ['g1', 'g2', 'g3', 'g4', 'g5', 'g6'];
    btns.forEach(function (x) {
      x.addEventListener('click', function () {
        btns.forEach(function (y) { y.classList.remove('on'); });
        x.classList.add('on');
        nowEl.textContent = x.dataset.now;
        allG.forEach(function (g) { player.classList.remove(g); });
        player.classList.add(x.dataset.g);
      });
    });
    player.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); player.click(); }
    });
  }

  // ── Boot ──────────────────────────────────────────────────────
  function boot() {
    load(componentUrl('header.html'), injectHeader);
    load(componentUrl('footer.html'), injectFooter);
    initScrollReveal();
    initReel();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();