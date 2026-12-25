(function () {
  'use strict';
  if (!/^en/i.test(document.documentElement.getAttribute('lang') || '')) return;
  var D = window.NTV_EN || {};
  var RX = [
    [/^Договоров:\s*(\d+)$/, function (m) { return 'Contracts: ' + m[1]; }],
    [/^Показано:\s*(\d+)\s+из\s+(\d+)$/, function (m) { return 'Shown: ' + m[1] + ' of ' + m[2]; }],
    [/^Все объекты\s*\((\d+)\)$/, function (m) { return 'All objects (' + m[1] + ')'; }],
    [/^Объект «(.+)»$/, function (m) { return 'Object "' + m[1] + '"'; }],
    [/^Запросить выбранные \((\d+)\)$/, function (m) { return 'Request selected (' + m[1] + ')'; }],
    [/^Удалить выбранные договоры \((\d+)\)$/, function (m) { return 'Delete selected contracts (' + m[1] + ')'; }],
    [/^Выбрано договоров:\s*(\d+)$/, function (m) { return 'Selected contracts: ' + m[1]; }],
    [/^Система готова\. Договоров:\s*(\d+)$/, function (m) { return 'System ready. Contracts: ' + m[1]; }],
    [/^Объектов:\s*(\d+)$/, function (m) { return 'Objects: ' + m[1]; }],
    [/^BalanceTVProvider · (v[0-9.]+)$/, function (m) { return 'BalanceTVProvider · ' + m[1]; }]
  ];
  function tr(s) {
    if (s == null || typeof s !== 'string') return s;
    var t = s.trim();
    if (!t) return s;
    if (Object.prototype.hasOwnProperty.call(D, t)) return s.replace(t, D[t]);
    for (var i = 0; i < RX.length; i++) {
      var m = t.match(RX[i][0]);
      if (m) return s.replace(t, RX[i][1](m));
    }
    return s;
  }
  var ATTRS = ['placeholder', 'title', 'aria-label', 'alt'];
  function walk(node) {
    if (!node) return;
    if (node.nodeType === 3) {
      var v = tr(node.nodeValue);
      if (v !== node.nodeValue) node.nodeValue = v;
      return;
    }
    if (node.nodeType !== 1) return;
    var tag = node.tagName;
    if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'NOSCRIPT' || tag === 'TEXTAREA') return;
    for (var a = 0; a < ATTRS.length; a++) {
      var val = node.getAttribute && node.getAttribute(ATTRS[a]);
      if (val) { var nv = tr(val); if (nv !== val) node.setAttribute(ATTRS[a], nv); }
    }
    for (var i = 0; i < node.childNodes.length; i++) walk(node.childNodes[i]);
  }
  function run() { walk(document.body); }
  function isOwn(node) { return node && node.nodeType === 1 && node.classList && (node.classList.contains('ntv-brand') || node.classList.contains('ntv-user')); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run); else run();
  try {
    var mo = new MutationObserver(function (muts) {
      for (var i = 0; i < muts.length; i++) {
        var m = muts[i];
        if (m.type === 'characterData') {
          var v = tr(m.target.nodeValue);
          if (v !== m.target.nodeValue) m.target.nodeValue = v;
        } else if (m.type === 'childList') {
          for (var j = 0; j < m.addedNodes.length; j++) walk(m.addedNodes[j]);
        } else if (m.type === 'attributes') {
          var val = m.target.getAttribute && m.target.getAttribute(m.attributeName);
          if (val) { var nv = tr(val); if (nv !== val) m.target.setAttribute(m.attributeName, nv); }
        }
      }
    });
    mo.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  } catch (e) { /* ignore */ }
})();
