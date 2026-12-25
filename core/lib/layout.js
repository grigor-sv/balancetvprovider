'use strict';
const PRODUCT_VERSION = '1.3.2';
const AUTHOR_URL = 'https://github.com/grigor-sv';
const DEFAULT_ACCENT = '#d92d4b';

function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

function normalizeHex(value) {
  const v = String(value || '').trim();
  return /^#[0-9a-fA-F]{6}$/.test(v) ? v.toLowerCase() : DEFAULT_ACCENT;
}
function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function lighten(hex, amount) {
  const [r, g, b] = hexToRgb(hex).map((c) => Math.round(c + (255 - c) * amount));
  return '#' + [r, g, b].map((c) => c.toString(16).padStart(2, '0')).join('');
}
function rgba(hex, alpha) {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r},${g},${b},${alpha})`;
}

function accentCss(accentColor) {
  const c = normalizeHex(accentColor);
  const dark = lighten(c, 0.22);
  return `<style id="accentCss">
html[data-theme="light"],html:not([data-theme="dark"]),:root{--accent:${c};--accentHover:${lighten(c, 0.12)};--accentSoft:${rgba(c, 0.12)};--ntv-crimson:${c};--ntv-crimson-soft:${rgba(c, 0.1)}}
html[data-theme="dark"]{--accent:${dark};--accentHover:${lighten(c, 0.32)};--accentSoft:${rgba(c, 0.18)};--ntv-crimson:${dark};--ntv-crimson-soft:${rgba(c, 0.18)}}
</style>`;
}

const ACCENT_PRESETS = ['#d92d4b', '#1f6feb', '#0f766e', '#6d28d9', '#b45309', '#15803d'];

function layout(opts = {}) {
  const title = esc(opts.title || 'BalanceTVProvider');
  const user = opts.user && (opts.user.name || opts.user.login || opts.user.username);
  const accent = normalizeHex(opts.accentColor);
  const lang = opts.lang === 'en' ? 'en' : 'ru';
  const currentUrl = String(opts.currentUrl || '/ntvplus/');
  const langHref = `/lang/${lang === 'en' ? 'ru' : 'en'}?next=${encodeURIComponent(currentUrl)}`;
  const presets = ACCENT_PRESETS.map((c) => `<button type="button" class="ntv-pop-swatch${c === accent ? ' is-active' : ''}" data-color="${c}" style="background:${c}" title="${c}"></button>`).join('');
  return `<!doctype html>
<html lang="${lang}" data-theme="light">
<head>
  <meta charset="utf-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1"/>
  <meta name="csrf-token" content="${esc(opts.csrf || '')}"/>
  <title>${title}</title>
  <link rel="icon" href="/favicon.ico"/>
  <link rel="stylesheet" href="/css/theme-vars.css"/>
  <link rel="stylesheet" href="/css/shell.css"/>
  <link rel="stylesheet" href="/css/redesign.css"/>
  <link rel="stylesheet" href="/css/product.css?v=120"/>
  ${accentCss(accent)}
</head>
<body>
  <div class="container">
    <header class="ntv-topbar">
      <a class="ntv-brand" href="/ntvplus/" aria-label="BalanceTVProvider — на главную">
        <img class="ntv-brand-logo" src="/portal-icon-192.png" alt="BalanceTVProvider"/>
      </a>
      <nav class="ntv-top-actions" aria-label="Учётная запись">
        ${user ? `<span class="ntv-user">${esc(user)}</span>` : ''}
        <button type="button" class="ntv-color-dot" id="colorDot" title="Цвет портала" aria-label="Выбрать цвет портала" aria-haspopup="true" style="background:${accent}"></button>
        <button type="button" class="btn" id="themeToggle" title="Светлая / тёмная тема">◐ Тема</button>
        <a class="btn ntv-lang-btn" href="${langHref}" title="Language / Язык">🌐 ${lang === 'en' ? 'RU' : 'EN'}</a>
        <a class="btn" href="/logout">Выйти</a>
      </nav>
    </header>
    <div id="colorPop" class="ntv-color-pop" hidden role="dialog" aria-label="Цвет портала">
      <div class="ntv-color-pop-title">Цвет портала</div>
      <div class="ntv-color-pop-presets">${presets}</div>
      <div class="ntv-color-pop-custom">
        <input type="color" id="colorPopInput" value="${accent}" title="Свой цвет" aria-label="Свой цвет"/>
        <button type="button" class="btn primary" id="colorPopSave">Применить</button>
      </div>
    </div>
    ${opts.content || ''}
    ${lang === 'en' ? '<script src="/ntvplus/i18n-en.js"></script><script src="/ntvplus/i18n.js"></script>' : ''}
    <footer class="site-footer">
      <span>BalanceTVProvider · v${PRODUCT_VERSION}</span>
      <span class="site-footer-sep">·</span>
      <span>by GSV — <a href="${AUTHOR_URL}" target="_blank" rel="noopener">github.com/grigor-sv</a></span>
    </footer>
  </div>
  <script>
    (function(){
      var k='ntvplus.theme', t=localStorage.getItem(k); if(t) document.documentElement.setAttribute('data-theme',t);
      var themeBtn=document.getElementById('themeToggle');
      if(themeBtn) themeBtn.addEventListener('click', function(){
        var cur=document.documentElement.getAttribute('data-theme')==='dark'?'light':'dark';
        document.documentElement.setAttribute('data-theme',cur); localStorage.setItem(k,cur);
      });
      function applyAccent(color){
        if(!/^#[0-9a-fA-F]{6}$/.test(String(color||''))) return;
        var n=parseInt(color.slice(1),16), r=(n>>16)&255, g=(n>>8)&255, b=n&255;
        function mix(amount){ var rr=Math.round(r+(255-r)*amount), gg=Math.round(g+(255-g)*amount), bb=Math.round(b+(255-b)*amount); return '#'+[rr,gg,bb].map(function(x){return x.toString(16).padStart(2,'0');}).join(''); }
        var hover=mix(0.12);
        var st=document.documentElement.style;
        st.setProperty('--accent',color); st.setProperty('--accentHover',hover);
        st.setProperty('--accentSoft','rgba('+r+','+g+','+b+',0.13)');
        st.setProperty('--ntv-crimson',color); st.setProperty('--ntv-crimson-soft','rgba('+r+','+g+','+b+',0.11)');
        st.setProperty('--ntv-friendly-accent',color); st.setProperty('--ntv-friendly-accent-hover',hover);
        st.setProperty('--ntv-ui-accent',color); st.setProperty('--ntv-ui-accent-dark',hover);
        var dot=document.getElementById('colorDot'); if(dot) dot.style.background=color;
        var inp=document.getElementById('colorPopInput'); if(inp) inp.value=color;
      }
      function saveAccent(color){
        if(!/^#[0-9a-fA-F]{6}$/.test(String(color||''))) return;
        applyAccent(color);
        var meta=document.querySelector('meta[name="csrf-token"]'), tok=meta?meta.getAttribute('content')||'':'';
        fetch('/ntvplus/api/accent',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json','X-CSRF-Token':tok},body:JSON.stringify({accentColor:color})}).catch(function(){});
      }
      var dot=document.getElementById('colorDot'), pop=document.getElementById('colorPop'), inp=document.getElementById('colorPopInput');
      if(dot && pop){
        dot.addEventListener('click', function(ev){
          ev.stopPropagation();
          if(pop.hidden){
            var r=dot.getBoundingClientRect();
            pop.style.left=Math.max(8, Math.min(window.innerWidth-234, r.right+window.scrollX-222))+'px';
            pop.style.top=(r.bottom+window.scrollY+8)+'px';
          }
          pop.hidden=!pop.hidden;
        });
        pop.addEventListener('click', function(ev){ ev.stopPropagation(); });
        var sw=pop.querySelectorAll('.ntv-pop-swatch');
        for(var i=0;i<sw.length;i++){ sw[i].addEventListener('click', function(){ saveAccent(this.getAttribute('data-color')); }); }
        if(inp){ inp.addEventListener('input', function(){ applyAccent(inp.value); }); }
        var save=document.getElementById('colorPopSave');
        if(save) save.addEventListener('click', function(){ if(inp) saveAccent(inp.value); pop.hidden=true; });
        document.addEventListener('click', function(){ pop.hidden=true; });
      }
      document.addEventListener('click', function(ev){
        var open=document.querySelectorAll('details.ntv-dd[open]');
        for(var i=0;i<open.length;i++){ if(!open[i].contains(ev.target)) open[i].removeAttribute('open'); }
      });
    })();
  </script>
</body>
</html>`;
}

module.exports = { layout, PRODUCT_VERSION, AUTHOR_URL, DEFAULT_ACCENT, normalizeHex };
