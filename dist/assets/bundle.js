/* Levi Almeida · movimento. JavaScript puro, sem dependências.
   Uso: LeviAlmeida.init() depois que a página carregar.
   Tudo respeita prefers-reduced-motion e o conteúdo já está completo no HTML sem este script. */
window.LeviAlmeida = (function () {
  function reduz() { return !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches); }
  function all(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function ponteiroFino() { return !!(window.matchMedia && matchMedia('(hover: hover) and (pointer: fine)').matches); }

  /* 1. Entrada: [data-reveal] sobe 60px e aparece (data-reveal="mascara": o texto sobe de dentro de uma máscara).
        Dentro de uma cena ([data-cena]) a entrada se repete: o elemento volta a se esconder quando sai da tela
        e entra de novo, em sequência, toda vez que a cena volta. O conteúdo só é escondido quando este script roda. */
  function reveal(root) {
    var els = all('[data-reveal]', root);
    if (!els.length) return;
    if (reduz() || !('IntersectionObserver' in window)) { els.forEach(function (e) { e.classList.add('in'); }); return; }
    document.documentElement.classList.add('ds-js');
    var io = new IntersectionObserver(function (entradas) {
      entradas.forEach(function (en) {
        var e = en.target, repete = !!e.closest('[data-cena]');
        if (en.isIntersecting) { e.classList.add('in'); if (!repete) io.unobserve(e); }
        else if (repete) e.classList.remove('in');
      });
    }, { rootMargin: '0px 0px -8% 0px' });
    els.forEach(function (e) { io.observe(e); });
  }

  /* 2. Parallax: [data-parallax="N"] desloca até N px conforme o PAI atravessa a tela.
        Valores diferentes no mesmo bloco = camadas em velocidades diferentes. */
  function parallax(root) {
    if (reduz()) return;
    var els = all('[data-parallax]', root);
    if (!els.length) return;
    var pedido = false;
    function quadro() {
      pedido = false;
      var vh = window.innerHeight;
      els.forEach(function (e) {
        var r = (e.parentElement || e).getBoundingClientRect();
        if (r.bottom < -200 || r.top > vh + 200) return;
        var p = ((r.top + r.height / 2) - vh / 2) / (vh / 2 + r.height / 2);
        p = Math.max(-1, Math.min(1, p));
        var n = parseFloat(e.getAttribute('data-parallax')) || 40;
        e.style.transform = 'translate3d(0,' + (-p * n).toFixed(1) + 'px,0)';
      });
    }
    function pedir() { if (!pedido) { pedido = true; requestAnimationFrame(quadro); } }
    addEventListener('scroll', pedir, { passive: true });
    addEventListener('resize', pedir);
    quadro();
  }

  /* 3. Menu: ganha vidro depois de 40px; some ao rolar para baixo e volta ao rolar para cima. */
  function header(el) {
    if (!el) return;
    var ultimo = window.scrollY;
    function aoRolar() {
      var y = window.scrollY;
      el.classList.toggle('solid', y > 40);
      if (Math.abs(y - ultimo) < 6) return;
      el.classList.toggle('oculto', y > ultimo && y > 160 && !el.contains(document.activeElement));
      ultimo = y;
    }
    el.addEventListener('focusin', function () { el.classList.remove('oculto'); });
    addEventListener('scroll', aoRolar, { passive: true });
    aoRolar();
  }

  /* 4. Número: [data-count="12"] conta de 0 até o valor quando aparece. O HTML já traz o valor final. */
  function counter(root) {
    var els = all('[data-count]', root);
    if (!els.length || reduz() || !('IntersectionObserver' in window)) return;
    var fmt = new Intl.NumberFormat('pt-BR');
    var io = new IntersectionObserver(function (entradas) {
      entradas.forEach(function (en) {
        if (!en.isIntersecting) return;
        io.unobserve(en.target);
        var el = en.target, alvo = parseFloat(el.getAttribute('data-count')), t0 = null;
        function passo(t) {
          if (t0 === null) t0 = t;
          var k = Math.min(1, (t - t0) / 1400), suave = 1 - Math.pow(1 - k, 3);
          el.textContent = fmt.format(Math.round(alvo * suave));
          if (k < 1) requestAnimationFrame(passo);
        }
        requestAnimationFrame(passo);
      });
    }, { threshold: 0.6 });
    els.forEach(function (e) { io.observe(e); });
  }

  /* 5. Antes e depois: .ad com um <input type="range"> por cima. Funciona com mouse, toque e teclado. */
  function beforeAfter(el) {
    var r = el.querySelector('input[type=range]');
    if (!r) return;
    function aplicar() { el.style.setProperty('--pos', r.value + '%'); }
    r.addEventListener('input', aplicar);
    aplicar();
  }

  /* Segue o ponteiro dentro de "area", escrevendo --x e --y (o CSS suaviza com transition). */
  function seguir(area, aoEntrar, aoSair) {
    area.addEventListener('pointermove', function (e) {
      var b = area.getBoundingClientRect();
      area.style.setProperty('--x', (e.clientX - b.left) + 'px');
      area.style.setProperty('--y', (e.clientY - b.top) + 'px');
    });
    if (aoEntrar) area.addEventListener('pointerenter', aoEntrar);
    if (aoSair) area.addEventListener('pointerleave', aoSair);
  }

  /* 6. Lista de serviços: com mouse, a peça da linha aparece seguindo o ponteiro. No toque, a miniatura fica na linha (CSS). */
  function hoverPreview(lista) {
    if (!lista || !ponteiroFino()) return;
    var pv = document.createElement('img');
    pv.className = 'sv-preview'; pv.alt = ''; pv.setAttribute('aria-hidden', 'true');
    lista.appendChild(pv);
    lista.classList.add('ds-hover');
    seguir(lista, null, function () { lista.classList.remove('vendo'); });
    all('[data-preview]', lista).forEach(function (linha) {
      var img = linha.querySelector('img');
      if (!img) return;
      linha.addEventListener('pointerenter', function () { pv.src = img.currentSrc || img.src; lista.classList.add('vendo'); });
      linha.addEventListener('pointerleave', function () { lista.classList.remove('vendo'); });
    });
  }

  /* 7. Capa de trabalho: a cápsula "Ver no Behance" segue o ponteiro; no foco do teclado, fica no centro. */
  function coverPill(capa) {
    if (!ponteiroFino()) return;
    capa.classList.add('ds-hover');
    seguir(capa);
    capa.addEventListener('focus', function () {
      capa.style.setProperty('--x', capa.clientWidth / 2 + 'px');
      capa.style.setProperty('--y', capa.clientHeight / 2 + 'px');
    });
  }

  /* 8. Vidro no mouse: cada .spot recebe a posição do ponteiro em --mx/--my e liga .on.
        O CSS desenha um círculo de vidro fosco ali, atrás do conteúdo. Só com mouse; no toque não existe. */
  function spot(el) {
    if (!ponteiroFino() || el.__spot) return;
    el.__spot = true;
    el.addEventListener('pointermove', function (e) {
      var b = el.getBoundingClientRect();
      el.style.setProperty('--mx', (e.clientX - b.left) + 'px');
      el.style.setProperty('--my', (e.clientY - b.top) + 'px');
      el.classList.add('on');
    });
    el.addEventListener('pointerleave', function () { el.classList.remove('on'); });
  }

  /* 9. Encaixe: [data-encaixe] marca os blocos da página. Quando a rolagem para, a página desliza sozinha:
        - rolou 20% da altura da tela ou mais desde o último enquadramento: o próximo bloco (ou o anterior,
          rolando para cima) sobe e fica enquadrado;
        - rolou menos que isso: volta para o bloco atual.
        Enquadrar = o topo do bloco fica a 16px do alto da tela.
        Dentro de um bloco mais alto que a tela a rolagem é livre (só encaixa no topo e na base dele).
        Para na hora se a pessoa rolar, tocar ou usar o teclado durante o deslize. */
  function encaixe(root) {
    var els = all('[data-encaixe]', root);
    if (els.length < 2 || reduz()) return;
    /* No toque o encaixe fica com o CSS (scroll-snap nativo): rolar a página por script durante a inércia do dedo
       briga com o navegador e, ao voltar para o topo, pode disparar o "puxar para atualizar". */
    if (window.matchMedia && matchMedia('(hover: none), (pointer: coarse)').matches) return;
    var LIMIAR = 0.2, MARGEM = 16, doc = document.documentElement;
    var base = window.scrollY, espera = null, deslizando = false, tocando = false, deslizes = 0, ancora = false, ancoraAte = 0;
    /* rola na hora: o html tem scroll-behavior:smooth, e um scrollTo comum viraria uma animação a cada quadro */
    function ir(y) { window.scrollTo({ top: y, left: 0, behavior: 'instant' }); }
    function topoDoc(e) { var y = 0, n = e; while (n) { y += n.offsetTop; n = n.offsetParent; } return y; }
    function maxY() { return doc.scrollHeight - window.innerHeight; }
    function limitar(y) { return Math.max(0, Math.min(Math.round(y), maxY())); }
    /* pontos de parada: [y, livreAteOProximo] */
    function pontos() {
      var vh = window.innerHeight, lista = [];
      els.forEach(function (e) {
        var t = topoDoc(e), h = e.offsetHeight;
        if (h + 2 * MARGEM <= vh) lista.push([limitar(t - MARGEM), false]);
        else { lista.push([limitar(t - MARGEM), true]); lista.push([limitar(t + h - vh + MARGEM), false]); }
      });
      lista.push([maxY(), false]);
      lista.sort(function (x, y) { return x[0] - y[0]; });
      var unicos = [];
      lista.forEach(function (p) {
        var u = unicos[unicos.length - 1];
        if (u && Math.abs(u[0] - p[0]) < 4) { u[1] = u[1] || p[1]; } else unicos.push(p);
      });
      return unicos;
    }
    function deslizar(destino) {
      var y0 = window.scrollY, dy = destino - y0, t0 = null;
      deslizando = true;
      function passo(t) {
        if (!deslizando) return;
        if (t0 === null) t0 = t;
        var k = Math.min(1, (t - t0) / 480), e = 1 - Math.pow(1 - k, 3);
        ir(y0 + dy * e);
        if (k < 1) requestAnimationFrame(passo); else { deslizando = false; base = window.scrollY; }
      }
      requestAnimationFrame(passo);
      /* garantia: se a aba ficar em segundo plano e o navegador pausar a animação, chega ao ponto mesmo assim */
      var id = ++deslizes;
      setTimeout(function () {
        if (deslizando && id === deslizes) { ir(destino); deslizando = false; base = window.scrollY; }
      }, 800);
    }
    function decidir() {
      if (deslizando || tocando) return;
      var y = window.scrollY, vh = window.innerHeight;
      if (ancora) {   /* scroll suave de uma âncora: espera terminar e toma o destino como novo ponto de partida */
        if (Date.now() < ancoraAte) { agendar(); return; }
        fimDaAncora(); return;
      }
      if (Math.abs(y - base) < 2) return;
      var desce = y > base, P = pontos(), k = -1;
      for (var i = 0; i < P.length - 1; i++) { if (y >= P[i][0] && y <= P[i + 1][0]) { k = i; break; } }
      if (k < 0) { base = y; return; }
      var de = P[k][0], ate = P[k + 1][0];
      if (y === de || y === ate || P[k][1]) { base = y; return; }   /* já enquadrado, ou dentro de bloco alto */
      var andou = desce ? y - Math.max(de, Math.min(base, ate)) : Math.min(ate, Math.max(base, de)) - y;
      var destino = desce ? (andou >= vh * LIMIAR ? ate : de) : (andou >= vh * LIMIAR ? de : ate);
      if (Math.abs(destino - y) < 3) { base = y; return; }
      deslizar(destino);
    }
    function agendar() { clearTimeout(espera); espera = setTimeout(decidir, 140); }
    /* para o deslize do encaixe e, se a pessoa assumir a rolagem no meio de uma âncora, sai do modo âncora */
    function parar() { if (deslizando) { deslizando = false; base = window.scrollY; } }
    function interromper() { parar(); if (ancora) fimDaAncora(); }
    addEventListener('wheel', interromper, { passive: true });
    addEventListener('keydown', interromper);
    addEventListener('mousedown', interromper);
    addEventListener('touchstart', function () { tocando = true; interromper(); }, { passive: true });
    addEventListener('touchend', function () { tocando = false; agendar(); }, { passive: true });
    addEventListener('touchcancel', function () { tocando = false; agendar(); }, { passive: true });
    addEventListener('scroll', function () { if (!deslizando) agendar(); }, { passive: true });
    /* link de âncora (menu, dock): a rolagem é suave (CSS), então o encaixe espera ela terminar de verdade
       e toma o destino como novo ponto de partida, em vez de puxar para outro bloco no meio do caminho.
       "scrollend" avisa o fim exato; onde ele não existe, um limite de tempo cobre a duração do scroll suave. */
    function fimDaAncora() { ancora = false; base = window.scrollY; }
    function aoAncorar() { parar(); ancora = true; ancoraAte = Date.now() + ('onscrollend' in window ? 4000 : 1500); agendar(); }
    addEventListener('scrollend', function () { if (ancora && !deslizando) fimDaAncora(); });
    addEventListener('hashchange', aoAncorar);
    /* clicar de novo no mesmo link não muda o endereço (sem hashchange), mas também rola */
    document.addEventListener('click', function (ev) {
      var a = ev.target.closest && ev.target.closest('a[href^="#"]');
      if (a && a.getAttribute('href').length > 1) aoAncorar();
    });
  }

  /* 10. Linha do tempo: em [data-steps], cada etapa acende (.on) quando passa de 60% da altura da tela
         e a linha se preenche até ali (--p). */
  function passos(el) {
    var itens = all('.step', el);
    if (!itens.length) return;
    /* Só troca cor (sem movimento), então roda também com movimento reduzido; as transições já ficam desligadas pelo CSS. */
    var pedido = false;
    function quadro() {
      pedido = false;
      var linha = window.innerHeight * 0.6, r = el.getBoundingClientRect();
      itens.forEach(function (s) { s.classList.toggle('on', s.getBoundingClientRect().top < linha); });
      el.style.setProperty('--p', Math.max(0, Math.min(1, (linha - r.top) / r.height)).toFixed(3));
    }
    function pedir() { if (!pedido) { pedido = true; requestAnimationFrame(quadro); } }
    addEventListener('scroll', pedir, { passive: true });
    addEventListener('resize', pedir);
    quadro();
  }

  function init(root) {
    reveal(root); parallax(root); counter(root); encaixe(root);
    header((root || document).querySelector('[data-header]'));
    all('[data-preview-list]', root).forEach(hoverPreview);
    all('.ad', root).forEach(beforeAfter);
    all('.cv', root).forEach(coverPill);
    all('.spot', root).forEach(spot);
    all('[data-steps]', root).forEach(passos);
  }

  return { init: init, motion: { reveal: reveal, parallax: parallax, header: header, counter: counter, beforeAfter: beforeAfter, hoverPreview: hoverPreview, coverPill: coverPill, spot: spot, encaixe: encaixe, passos: passos } };
})();
