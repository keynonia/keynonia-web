(function () {
  var $ = function (s) { return document.querySelector(s); }, todos = function (s) { return Array.prototype.slice.call(document.querySelectorAll(s)); };
  var bP = $('#bProd'), d = $('.desp'), bM = $('#bMenu'), barra = $('.barra');
  function prod(si) { d.classList.toggle('abierto', si); bP.setAttribute('aria-expanded', si); }
  function menu(si) { barra.classList.toggle('menu', si); bM.setAttribute('aria-expanded', si); }
  bP.onclick = function () { prod(!d.classList.contains('abierto')); }; bM.onclick = function () { menu(!barra.classList.contains('menu')); };
  document.addEventListener('click', function (e) { if (!d.contains(e.target)) prod(false); if (!barra.contains(e.target) || e.target.closest('#menu a')) menu(false); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { if (d.classList.contains('abierto')) bP.focus(); prod(false); menu(false); } });
  var quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var v = $('#video'), bS = $('#bSonido');
  if (v) { var txt = bS.querySelector('span'); if (quieto) { v.removeAttribute('autoplay'); v.pause(); }
    bS.onclick = function () { v.muted = !v.muted; v.loop = v.muted; if (!v.muted) v.currentTime = 0; v.play().catch(function () {}); txt.textContent = v.muted ? 'Ver con sonido' : 'Quitar sonido'; };
    v.onended = function () { v.muted = true; v.loop = true; txt.textContent = 'Ver con sonido'; v.play().catch(function () {}); }; }
  todos('[data-win]').forEach(function (w) { var id = w.dataset.win, N = id[0].toUpperCase() + id.slice(1);
    fetch('/' + id + '/version.json?t=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (d) { if (!/^\d+\.\d+\.\d+$/.test(d.version)) return;
      w.href = 'https://github.com/keynonia/keynonia-web/releases/download/' + id + '-v' + d.version + '/' + N + '-Setup-' + d.version + '.exe'; w.classList.remove('espera'); w.querySelector('small').textContent = 'Versión ' + d.version + (d.peso > 0 ? ' · ' + Math.round(d.peso / 1e6) + ' MB' : ''); }).catch(function () {}); });
  var apks = todos('[data-apk]'); if (apks.length) fetch('/proyectero/apps.json?t=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (d) { apks.forEach(function (w) { var x = (d[w.dataset.apk] || {}).url;
    if (typeof x === 'string' && x.indexOf('https://github.com/keynonia/keynonia-web/releases/download/') === 0 && /\.apk$/.test(x)) { w.href = x; w.classList.remove('espera'); w.querySelector('small').textContent = w.dataset.t; } }); }).catch(function () {});
  var J = $('#juntas'); if (!J) return;
  var sec = 0, lin = 0, linea = $('#linea'), dentro = false, letras = JSON.parse(linea.dataset.l);
  function pinta() { todos('#juntas [data-s]').forEach(function (x) { var si = +x.dataset.s === sec; x.classList.toggle('ya', si); if (x.tagName === 'BUTTON') x.setAttribute('aria-pressed', si); else x.setAttribute('aria-hidden', !si); }); linea.textContent = letras[sec][lin]; }
  var reloj; function anda() { clearInterval(reloj); if (quieto || !dentro) return; reloj = setInterval(function () { if (++lin >= letras[sec].length) { lin = 0; sec = (sec + 1) % letras.length; } pinta(); }, 2200); }
  todos('.partes button').forEach(function (b) { b.onclick = function () { sec = +b.dataset.s; lin = 0; pinta(); anda(); }; });
  new IntersectionObserver(function (e) { dentro = e[0].isIntersecting; pinta(); anda(); }, { threshold: .25 }).observe(J); pinta();
})();
