/**
 * Yazeed Bin Thnayan — portfolio behaviour.
 * No build step. The only dependency is StringTune (js/vendor), loaded after
 * this file and optional: every feature here works without it. Each concern
 * initialises independently so a failure in one cannot take the page down.
 */
(function () {
  'use strict';

  var root = document.documentElement;
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  /* ── StringTune ───────────────────────────────────────────────
     The tilt / parallax / magnetic effects declared in the markup
     with string="…" attributes.
     Everything on the page works without it. */

  function initStringTune() {
    if (reduceMotion.matches) return;
    if (!window.StringTune) {
      document.addEventListener('DOMContentLoaded', startStringTune, { once: true });
      return;
    }
    startStringTune();
  }

  function startStringTune() {
    var lib = window.StringTune;
    if (!lib || !lib.StringTune) return;

    // Native scrolling stays in charge: StringTune's smooth mode stalled
    // same-page anchor jumps partway in testing, so it only drives effects.
    var tune = lib.StringTune.getInstance();
    tune.scrollDesktopMode = 'default';
    tune.scrollMobileMode = 'default';
    tune.use(lib.StringParallax);
    tune.use(lib.StringTilt);
    tune.use(lib.StringMagnetic);
    tune.start(60);
  }

  /* ── Language ─────────────────────────────────────────────────
     Both languages are already in the DOM; switching only flips a
     data attribute, plus lang/dir so the browser hyphenates, speaks,
     and lays out correctly. */

  function initLanguage() {
    var toggle = document.getElementById('lang-toggle');
    if (!toggle) return;

    function apply(lang) {
      root.dataset.lang = lang;
      root.lang = lang;
      root.dir = lang === 'ar' ? 'rtl' : 'ltr';
      // The label describes what the button will do, not the current state.
      toggle.setAttribute('aria-label', lang === 'ar' ? 'Switch to English' : 'Switch to Arabic');
    }

    toggle.addEventListener('click', function () {
      var next = root.dataset.lang === 'ar' ? 'en' : 'ar';
      apply(next);
      try {
        localStorage.setItem('lang', next);
      } catch (e) {
        /* Storage blocked: the choice just won't survive a reload. */
      }
    });

    apply(root.dataset.lang === 'ar' ? 'ar' : 'en');
  }

  /* ── Theme ────────────────────────────────────────────────────
     The stored theme is applied by the inline script in <head> before
     first paint; this owns only the toggle and its label. */

  function initTheme() {
    var toggle = document.getElementById('theme-toggle');
    if (!toggle) return;

    function sync() {
      var dark = root.dataset.theme === 'dark';
      toggle.setAttribute('aria-pressed', String(dark));
    }

    toggle.addEventListener('click', function () {
      root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
      try {
        localStorage.setItem('theme', root.dataset.theme);
      } catch (e) { /* storage blocked */ }
      sync();
    });

    sync();
  }

  /* ── Reveal on scroll ─────────────────────────────────────── */

  function initReveal() {
    var targets = document.querySelectorAll('[data-reveal]');
    if (!targets.length) return;

    if (!('IntersectionObserver' in window) || reduceMotion.matches) return;
    root.classList.add('reveal-ready');

    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      });
    }, { rootMargin: '0px 0px -10% 0px', threshold: 0.08 });

    targets.forEach(function (el) { observer.observe(el); });

    // Failsafe. IntersectionObserver does not deliver entries while a tab is
    // hidden, and some embedded webviews never report visible at all. Content
    // must never be permanently invisible, so anything still unrevealed after
    // a beat gets shown outright.
    window.setTimeout(function () {
      targets.forEach(function (el) {
        if (!el.classList.contains('is-visible')) {
          el.classList.add('is-visible');
          observer.unobserve(el);
        }
      });
    }, 2500);
  }

  /* ── Header state ─────────────────────────────────────────── */

  function initHeader() {
    var header = document.getElementById('site-header');
    if (!header) return;

    var ticking = false;
    function update() {
      header.classList.toggle('is-scrolled', window.scrollY > 8);
      ticking = false;
    }
    window.addEventListener('scroll', function () {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(update);
    }, { passive: true });
    update();
  }

  /* ── Scroll spy ───────────────────────────────────────────── */

  function initScrollSpy() {
    var links = Array.prototype.slice.call(document.querySelectorAll('.nav__link'));
    if (!links.length || !('IntersectionObserver' in window)) return;

    var byId = {};
    var sections = [];

    links.forEach(function (link) {
      var id = link.getAttribute('href').slice(1);
      var section = document.getElementById(id);
      if (!section) return;
      byId[id] = link;
      sections.push(section);
    });

    var visible = Object.create(null);

    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) visible[entry.target.id] = true;
        else delete visible[entry.target.id];
      });

      var current = sections.filter(function (s) { return visible[s.id]; })[0];
      links.forEach(function (link) { link.classList.remove('is-active'); });
      if (current && byId[current.id]) byId[current.id].classList.add('is-active');
    }, { rootMargin: '-20% 0px -65% 0px', threshold: 0 });

    sections.forEach(function (section) { observer.observe(section); });
  }

  /* ── Anchor focus ─────────────────────────────────────────────
     Smooth scrolling is CSS. This only ensures the keyboard lands
     where the eye does, which browsers don't do for same-page anchors. */

  function initAnchorFocus() {
    document.addEventListener('click', function (event) {
      var link = event.target.closest('a[href^="#"]');
      if (!link) return;

      var target = document.getElementById(link.getAttribute('href').slice(1));
      if (!target) return;

      window.setTimeout(function () {
        target.setAttribute('tabindex', '-1');
        target.focus({ preventScroll: true });
        target.addEventListener('blur', function handler() {
          target.removeAttribute('tabindex');
          target.removeEventListener('blur', handler);
        });
      }, reduceMotion.matches ? 0 : 500);
    });
  }

  /* ── Scroll progress ──────────────────────────────────────── */

  function initProgress() {
    var bar = document.getElementById('scroll-progress');
    if (!bar) return;

    var ticking = false;
    function update() {
      var max = document.documentElement.scrollHeight - window.innerHeight;
      bar.style.setProperty('--page-progress', max > 0 ? Math.min(1, window.scrollY / max).toFixed(4) : 0);
      ticking = false;
    }
    window.addEventListener('scroll', function () {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(update);
    }, { passive: true });
    window.addEventListener('resize', update);
    update();
  }

  /* ── Card glow ────────────────────────────────────────────── */

  function initCardGlow() {
    document.querySelectorAll('.card').forEach(function (card) {
      card.addEventListener('pointermove', function (event) {
        var box = card.getBoundingClientRect();
        card.style.setProperty('--mx', (event.clientX - box.left) + 'px');
        card.style.setProperty('--my', (event.clientY - box.top) + 'px');
      });
    });
  }

  /* ── Command menu ─────────────────────────────────────────────
     Ctrl/⌘ K, or the header button. Theme and language reuse the
     existing toggles so there is one code path for each. */

  function initCommandMenu() {
    var dialog = document.getElementById('cmd');
    var input = document.getElementById('cmd-input');
    var list = document.getElementById('cmd-list');
    var trigger = document.getElementById('cmd-open');
    if (!dialog || !input || !list || !trigger || typeof dialog.showModal !== 'function') {
      if (trigger) trigger.hidden = true;
      return;
    }

    var isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
    var kbd = document.getElementById('cmd-kbd');
    if (kbd) kbd.textContent = isMac ? '⌘ K' : 'Ctrl K';

    function go(id) {
      return function () {
        var target = document.getElementById(id);
        if (target) target.scrollIntoView({ behavior: reduceMotion.matches ? 'auto' : 'smooth' });
      };
    }
    function open(url) {
      return function () { window.open(url, '_blank', 'noopener'); };
    }
    function click(id) {
      return function () { var el = document.getElementById(id); if (el) el.click(); };
    }

    var commands = [
      { group: ['Go to', 'انتقل إلى'], label: ['Work', 'الأعمال'], run: go('work') },
      { group: ['Go to', 'انتقل إلى'], label: ['About', 'نبذة'], run: go('about') },
      { group: ['Go to', 'انتقل إلى'], label: ['Experience', 'الخبرات'], run: go('experience') },
      { group: ['Go to', 'انتقل إلى'], label: ['Contact', 'تواصل'], run: go('contact') },
      { group: ['Projects', 'المشاريع'], label: ['Open WhySOAP', 'افتح WhySOAP'], hint: 'whysoap.app', run: open('https://whysoap.app') },
      { group: ['Projects', 'المشاريع'], label: ['See the Vascodipine deck', 'شاهد عرض فاسكوديبين'], hint: 'slideshare.net', run: open('https://www.slideshare.net/slideshow/vascodipine-product-strategy-branding-proposa/288931951') },
      { group: ['Projects', 'المشاريع'], label: ['Open the SPSSC website', 'افتح موقع الفرع الطلابي'], hint: 'spssc.org', run: open('https://spssc.org') },
      { group: ['Projects', 'المشاريع'], label: ['Take the HIH7 quiz', 'جرّب اختبار الهاكاثون'], hint: 'hih7quiz.site', run: open('https://hih7quiz.site') },
      { group: ['Projects', 'المشاريع'], label: ['Open Plants of the Kingdom', 'افتح نباتات المملكة'], hint: 'spssc.vercel.app', run: open('https://spssc.vercel.app') },
      { group: ['Settings', 'الإعدادات'], label: ['Switch theme', 'تبديل المظهر'], run: click('theme-toggle') },
      { group: ['Settings', 'الإعدادات'], label: ['Switch language', 'تبديل اللغة'], hint: 'EN / عربي', run: click('lang-toggle') },
      { group: ['Contact', 'تواصل'], label: ['Copy email', 'انسخ البريد'], hint: 'binthnayan@gmail.com', run: function () { copyEmail(trigger); } },
      { group: ['Contact', 'تواصل'], label: ['Open LinkedIn', 'افتح LinkedIn'], run: open('https://www.linkedin.com/in/yazeedbinthnayan') },
      { group: ['Contact', 'تواصل'], label: ['Open X', 'افتح X'], hint: '@Ythnayan', run: open('https://x.com/Ythnayan') }
    ];

    var shown = [];
    var active = 0;
    var lastFocus = null;

    var empty = document.getElementById('cmd-empty');

    function lang() { return root.dataset.lang === 'ar' ? 1 : 0; }

    function render() {
      var q = input.value.trim().toLowerCase();
      var l = lang();
      shown = commands.filter(function (c) {
        if (!q) return true;
        return (c.label[0] + ' ' + c.label[1] + ' ' + (c.hint || '')).toLowerCase().indexOf(q) !== -1;
      });
      if (active >= shown.length) active = 0;

      list.innerHTML = '';
      if (!shown.length) {
        if (empty) empty.textContent = l ? 'لا نتائج' : 'No results';
        input.removeAttribute('aria-activedescendant');
        return;
      }
      if (empty) empty.textContent = '';

      var lastGroup = null;
      shown.forEach(function (c, i) {
        if (c.group[l] !== lastGroup) {
          lastGroup = c.group[l];
          var head = document.createElement('li');
          head.className = 'cmd__group';
          head.setAttribute('role', 'presentation');
          head.textContent = lastGroup;
          list.appendChild(head);
        }
        var item = document.createElement('li');
        item.className = 'cmd__item';
        item.id = 'cmd-item-' + i;
        item.setAttribute('role', 'option');
        item.setAttribute('aria-selected', String(i === active));
        item.dataset.index = String(i);
        var name = document.createElement('span');
        name.textContent = c.label[l];
        item.appendChild(name);
        if (c.hint) {
          var hint = document.createElement('small');
          hint.dir = 'ltr';
          hint.textContent = c.hint;
          item.appendChild(hint);
        }
        list.appendChild(item);
      });
      input.setAttribute('aria-activedescendant', 'cmd-item-' + active);
      var current = document.getElementById('cmd-item-' + active);
      if (current) current.scrollIntoView({ block: 'nearest' });
    }

    function show() {
      if (dialog.open) return;
      lastFocus = document.activeElement;
      input.value = '';
      input.placeholder = lang() ? input.dataset.placeholderAr : 'Type a command…';
      active = 0;
      render();
      dialog.showModal();
      // On touch screens, focusing would pop the keyboard over the list.
      if (window.matchMedia('(hover: hover)').matches) input.focus();
    }

    function hide() {
      if (dialog.open) dialog.close();
    }

    function choose(i) {
      var c = shown[i];
      if (!c) return;
      hide();
      c.run();
    }

    // preventScroll: returning focus must not undo a "Go to" jump.
    dialog.addEventListener('close', function () {
      if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
    });

    // A click on the backdrop lands on the dialog element itself.
    dialog.addEventListener('click', function (event) {
      if (event.target === dialog) hide();
    });

    trigger.addEventListener('click',()=>{if(innerWidth>760)return show();document.getElementById('quick').showModal()});
    document.querySelectorAll('[data-cmd-open]').forEach(function (el) { el.addEventListener('click', show); });
    input.addEventListener('input', function () { active = 0; render(); });

    input.addEventListener('keydown', function (event) {
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        if (!shown.length) return;
        active = (active + (event.key === 'ArrowDown' ? 1 : -1) + shown.length) % shown.length;
        render();
      } else if (event.key === 'Enter') {
        event.preventDefault();
        choose(active);
      }
    });

    list.addEventListener('click', function (event) {
      var item = event.target.closest('.cmd__item');
      if (item) choose(Number(item.dataset.index));
    });
    list.addEventListener('pointermove', function (event) {
      var item = event.target.closest('.cmd__item');
      if (!item || Number(item.dataset.index) === active) return;
      active = Number(item.dataset.index);
      render();
    });

    document.addEventListener('keydown', function (event) {
      // event.code, not event.key: on an Arabic layout the K key reports a different letter.
      if ((event.metaKey || event.ctrlKey) && event.code === 'KeyK') {
        event.preventDefault();
        dialog.open ? hide() : show();
      }
    });
  }

  /* ── Copy email ───────────────────────────────────────────────
     Confirms with a short note under the control that asked; if the
     clipboard is unavailable, the note shows the address instead. */

  var EMAIL = 'binthnayan@gmail.com';

  // `note` (optional, [en, ar]) replaces the default "Email copied" text.
  function copyEmail(anchor, note) {
    var ar = root.dataset.lang === 'ar';
    var copied = note || ['Email copied', 'تم نسخ البريد'];
    var done = function (ok) {
      var text = ok ? copied[ar ? 1 : 0] : EMAIL;
      anchor.setAttribute('data-flash', text);
      anchor.classList.add('is-flashing');
      var live = document.getElementById('flash-live');
      if (live) live.textContent = text;
      window.clearTimeout(anchor._flashTimer);
      anchor._flashTimer = window.setTimeout(function () { anchor.classList.remove('is-flashing'); }, 1800);
    };
    if (navigator.clipboard) navigator.clipboard.writeText(EMAIL).then(function () { done(true); }, function () { done(false); });
    else done(false);
  }

  function initCopyEmail() {
    document.querySelectorAll('[data-copy-email]').forEach(function (button) {
      button.addEventListener('click', function () { copyEmail(button); });
    });
  }

  /* ── Dock (phones) ────────────────────────────────────────────
     CSS only displays it under 640px; this decides when it is in view.
     Shown once the hero has scrolled away, hidden while Contact is on
     screen (Contact has the same actions). A passive scroll check rather
     than an observer: two rect reads per scroll, and it behaves the same
     in every browser. */

  function initDock() {
    var dock = document.getElementById('dock');
    var hero = document.querySelector('.hero');
    var contact = document.getElementById('contact');
    if (!dock || !hero || !contact) return;

    function update() {
      var heroGone = hero.getBoundingClientRect().bottom < 0;
      var c = contact.getBoundingClientRect();
      var contactOnScreen = c.top < window.innerHeight && c.bottom > 0;
      dock.classList.toggle('is-shown', heroGone && !contactOnScreen);
    }
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    update();
  }

  /* ── Riyadh clock ─────────────────────────────────────────── */

  function initClock() {
    var el = document.getElementById('clock');
    if (!el || !window.Intl) return;

    var format = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Riyadh', hour: '2-digit', minute: '2-digit'
    });
    function tick() {
      var now = new Date();
      el.textContent = format.format(now);
      el.setAttribute('datetime', now.toISOString());
    }
    tick();
    window.setInterval(tick, 15000);
  }

  /* ── Footer year ──────────────────────────────────────────── */

  function initYear() {
    var year = String(new Date().getFullYear());
    document.querySelectorAll('.year').forEach(function (el) { el.textContent = year; });
  }

  /* ── Boot ─────────────────────────────────────────────────── */

  [
    initStringTune,
    initProgress,
    initCardGlow,
    initCommandMenu,
    initCopyEmail,
    initDock,
    initClock,
    initLanguage,
    initTheme,
    initReveal,
    initHeader,
    initScrollSpy,
    initAnchorFocus,
    initYear
  ].forEach(function (init) {
    try {
      init();
    } catch (error) {
      console.error('[portfolio] ' + init.name + ' failed', error);
    }
  });
})();

;

(()=>{const w=document.querySelector('.ws');w.onclick=e=>{let b=e.target.closest('button');if(!b)return;
b.parentNode.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',x===b));
let f=w.querySelector('[data-focus][aria-pressed=true]').dataset.focus,p=w.querySelector('[data-part][aria-pressed=true]').dataset.part;
w.querySelectorAll('details').forEach(x=>{x.hidden=x.dataset.row!==p||(f!=='0'&&x.dataset.key!==f);x.open=!x.hidden&&(f!=='0'||x.dataset.key==='1')})}})()

;

(()=>{
const $=s=>document.querySelector(s), quick=$('#quick'),motion=matchMedia('(prefers-reduced-motion: reduce)');
quick.onclick=e=>{if(e.target===quick||e.target.closest('a'))quick.close()};
const lang=$('#lang-toggle'),refresh=()=>{$('#cmd-open').setAttribute('aria-controls',innerWidth<=760?'quick':'cmd');$('#cmd-open').setAttribute('aria-label',document.documentElement.lang==='ar'?'القائمة':'Menu')};
refresh();addEventListener('resize',refresh);
lang.addEventListener('click',()=>{refresh();if(!motion.matches)$('main').animate([{opacity:.55},{opacity:1}],{duration:220})});
if(motion.matches)return;
const io=new IntersectionObserver(entries=>entries.forEach(({target, isIntersecting})=>{
 if(!isIntersecting)return;io.unobserve(target);
 if(target.matches('.facts strong')){
 const last=target.textContent,number=parseInt(last),start=performance.now();
 function step(now){let t=Math.min(1,Math.max(0,(now-start)/580));target.textContent=t===1?last:last.replace(/[0-9]+/,Math.round(number*(1-(1-t)**3)));if(t<1)requestAnimationFrame(step)}
 requestAnimationFrame(step);return}
 target.animate([{opacity:.12,translate:'0 13px'},{opacity:1,translate:'0 0'}],{duration:400,easing:'cubic-bezier(.22,1,.36,1)'});
}),{threshold:.04});
document.querySelectorAll('.section__head,.card,.rows>li,.facts li:not(.winner) strong,.chartNote,.contact__box').forEach(el=>io.observe(el));
let pending=false;addEventListener('scroll',()=>{if(pending)return;pending=true;requestAnimationFrame(()=>{pending=false;$('.hero__portrait').style.translate='0 '+Math.min(9,Math.max(0,scrollY*.035))+'px'})},{passive:true});
})();
