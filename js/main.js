/* VBX Offshore: page behaviour on top of the scrollcraft engine. */
(function () {
  'use strict';
  ScrollCraft.mount(document.body);

  var root = document.documentElement;
  var bar = document.getElementById('bar');
  var menu = document.getElementById('menu');
  var toggle = bar.querySelector('.bar__toggle');

  /* ---- mobile menu ---- */
  function setMenu(open) {
    toggle.setAttribute('aria-expanded', String(open));
    toggle.querySelector('.sr').textContent = open ? 'Fechar menu' : 'Abrir menu';
    menu.classList.toggle('is-open', open);
  }
  toggle.addEventListener('click', function () { setMenu(toggle.getAttribute('aria-expanded') !== 'true'); });
  menu.addEventListener('click', function (e) { if (e.target.closest('a')) setMenu(false); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && menu.classList.contains('is-open')) { setMenu(false); toggle.focus(); } });

  /* ---- depth gauge: scroll position mapped to metres, piecewise between sections ---- */
  var gauge = document.querySelector('.gauge');
  var now = document.getElementById('gaugeNow');
  var links = Array.prototype.slice.call(gauge.querySelectorAll('a[data-depth]'));
  var MAX = 300;
  var anchors = [];

  function measure() {
    var maxY = Math.max(1, root.scrollHeight - innerHeight);
    anchors = links.map(function (a, i) {
      var el = document.querySelector(a.getAttribute('href'));
      var y = i === 0 ? 0 : i === links.length - 1 ? maxY : el.getBoundingClientRect().top + scrollY;
      return { y: y, d: +a.dataset.depth, a: a };
    });
  }

  // pure: scroll y -> depth in metres, linear between anchors
  function depthAt(y, list) {
    if (y <= list[0].y) return list[0].d;
    for (var i = 1; i < list.length; i++) {
      if (y <= list[i].y) {
        var A = list[i - 1], B = list[i];
        return A.d + (B.d - A.d) * ((y - A.y) / Math.max(1, B.y - A.y));
      }
    }
    return list[list.length - 1].d;
  }
  // self-check for the mapping (runs once, silent unless it fails)
  console.assert(depthAt(50, [{ y: 0, d: 0 }, { y: 100, d: 40 }]) === 20 && depthAt(999, [{ y: 0, d: 0 }, { y: 100, d: 40 }]) === 40, 'depthAt broken');

  var idle, ticking = false;
  function update() {
    ticking = false;
    var y = scrollY;
    var d = depthAt(y, anchors);
    gauge.style.setProperty('--g', (d / MAX).toFixed(4));
    now.textContent = Math.round(d) + ' m';
    var here = 0;
    anchors.forEach(function (A, i) { if (y + innerHeight * 0.4 >= A.y) here = i; });
    if (y >= anchors[anchors.length - 1].y - 2) here = anchors.length - 1;
    anchors.forEach(function (A, i) {
      A.a.classList.toggle('is-here', i === here);
      if (i === here) A.a.setAttribute('aria-current', 'location'); else A.a.removeAttribute('aria-current');
    });
    bar.classList.toggle('is-solid', y > innerHeight * 0.6);
  }
  function onScroll() {
    if (!ticking) { ticking = true; requestAnimationFrame(update); }
    gauge.classList.add('is-moving');
    clearTimeout(idle);
    idle = setTimeout(function () { gauge.classList.remove('is-moving'); }, 900);
  }
  measure(); update();
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', function () { measure(); update(); });
  addEventListener('load', function () { measure(); update(); });

  /* ---- form: no backend yet, so it opens the visitor's mail app with everything filled in ---- */
  var form = document.getElementById('form');
  var err = document.getElementById('formErr');
  // shortcut: mailto, no server. Swap for a form endpoint (Formspree, backend) when the real e-mail exists.
  var TO = 'contato@vbxoffshore.com.br';
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var bad = [];
    Array.prototype.forEach.call(form.elements, function (f) {
      if (!f.name) return;
      var ok = f.checkValidity();
      f.setAttribute('aria-invalid', String(!ok));
      if (!ok) bad.push(f);
    });
    if (bad.length) {
      err.hidden = false;
      err.textContent = 'Preencha ' + (bad.length === 1 ? 'o campo destacado' : 'os ' + bad.length + ' campos destacados') + ' para enviar o pedido.';
      bad[0].focus();
      return;
    }
    err.hidden = true;
    var v = function (n) { return form.elements[n].value.trim(); };
    var subject = 'Pedido de proposta: ' + v('servico') + ' | ' + v('empresa');
    var body = [
      'Nome: ' + v('nome'), 'Empresa: ' + v('empresa'), 'E-mail: ' + v('email'),
      'Telefone: ' + (v('telefone') || 'não informado'), 'Serviço: ' + v('servico'), '', v('mensagem')
    ].join('\n');
    var done = document.getElementById('formDone');
    done.hidden = false;
    done.textContent = 'Abrimos seu aplicativo de e-mail com o pedido pronto. Confira e envie por lá.';
    location.href = 'mailto:' + TO + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
  });
  form.addEventListener('input', function (e) { if (e.target.getAttribute('aria-invalid') === 'true' && e.target.checkValidity()) e.target.setAttribute('aria-invalid', 'false'); });

  document.getElementById('ano').textContent = new Date().getFullYear();
})();
