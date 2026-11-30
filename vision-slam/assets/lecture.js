/* 강의자료 공통 동작 — 그림·표·식 번호 · 상호참조 · 식 옆 설명 말줄임 · 목차 현재 위치
   과목에 묶인 것이 없다. 다른 과목은 이 파일을 {과목}/assets/ 에 그대로 복사해 쓰면 된다.
   짝이 되는 스타일은 같은 폴더 lecture.css 의 「번호 · 상호참조 · 목차 위치」 구획에 있다.

   페이지에서 쓰는 법
     <script src="assets/lecture.js" defer></script>     ← MathJax <script defer> 보다 뒤에 둔다
     그림  <figure id="fig-…"> … <figcaption>설명</figcaption></figure>   → 「그림 N.」이 앞에 붙는다
     표    <table id="tab-…"><caption>설명</caption> …</table>            → 「표 N.」이 앞에 붙는다
     식    $$ … $$                       → 오른쪽 끝에 (N). 참조할 식만 <div class="eq" id="eq-…">$$ … $$</div>로 감싼다
     참조  <a class="ref" href="#fig-…"></a>   → 「그림 3」 · 「표 2」 · 「식 (5)」로 채워진다 (안에 글자가 있으면 그대로 둔다)

   번호는 회차(페이지)마다 1부터, <main> 안의 문서 순서대로 매긴다. 회차 번호는 붙이지 않는다.
   MathJax 의 \tag 와 겹치지 않게, \tag 가 든 식(mjx-mlabeledtr)은 번호를 매기지 않고 건너뛴다. */
(function () {
  'use strict';
  var main;

  // ── 1. 그림 · 표 ─────────────────────────────────────────────
  function numberFiguresAndTables() {
    var n = 0;
    main.querySelectorAll('figure').forEach(function (fig) {
      n += 1;
      var cap = fig.querySelector('figcaption');
      if (!cap) { cap = document.createElement('figcaption'); fig.appendChild(cap); }
      cap.insertAdjacentHTML('afterbegin', '<span class="num-label">그림 ' + n + '.</span> ');
      fig.dataset.refLabel = '그림 ' + n;
    });
    var t = 0;
    main.querySelectorAll('table').forEach(function (tab) {
      t += 1;
      var cap = tab.querySelector(':scope > caption');
      if (!cap) { cap = document.createElement('caption'); tab.insertBefore(cap, tab.firstChild); }
      cap.insertAdjacentHTML('afterbegin', '<span class="num-label">표 ' + t + '.</span> ');
      tab.dataset.refLabel = '표 ' + t;
      // 표를 감싼 .tablewrap 에 id 가 있으면 그쪽으로 참조해도 같은 번호가 나오게 한다
      var wrap = tab.closest('.tablewrap');
      if (wrap) wrap.dataset.refLabel = '표 ' + t;
    });
  }

  // ── 2. 식 번호 ──────────────────────────────────────────────
  var eqs = [];
  function numberEquations() {
    var n = 0;
    main.querySelectorAll('mjx-container[display="true"]').forEach(function (c) {
      if (c.closest('table')) return;                 // 표 칸 안의 식에는 번호 자리를 두지 않는다
      if (c.querySelector('mjx-mlabeledtr')) return;  // \tag 를 쓴 식은 MathJax 번호를 그대로 둔다
      n += 1;
      var box = c.parentElement.classList.contains('eq') ? c.parentElement : null;
      if (!box) {
        box = document.createElement('div');
        box.className = 'eq';
        c.parentNode.insertBefore(box, c);
      }
      var body = document.createElement('div');
      body.className = 'eq-body';
      c.parentNode.insertBefore(body, c);   // 원래 자리(감싼 .eq 안이든 밖이든)에 body 를 두고
      body.appendChild(c);
      if (body.parentNode !== box) box.appendChild(body);
      var no = document.createElement('span');
      no.className = 'eq-no';
      no.textContent = '(' + n + ')';
      box.appendChild(no);
      box.dataset.refLabel = '식 (' + n + ')';
      eqs.push({ box: box, body: body, c: c, notes: findNotes(c) });
    });
  }

  // aligned 의 「&&\text{…}」 칸 — 바로 앞 칸이 비어 있는 마지막 칸을 식 옆 설명으로 본다
  function findNotes(c) {
    var out = [];
    c.querySelectorAll('mjx-mtr').forEach(function (tr) {
      var cells = Array.prototype.filter.call(tr.children, function (e) { return e.tagName === 'MJX-MTD'; });
      if (cells.length < 3) return;
      var last = cells[cells.length - 1], prev = cells[cells.length - 2];
      var prevEmpty = Array.prototype.every.call(prev.children, function (e) { return e.tagName === 'MJX-TSTRUT'; });
      var lastEmpty = Array.prototype.every.call(last.children, function (e) { return e.tagName === 'MJX-TSTRUT'; });
      if (prevEmpty && !lastEmpty) {
        // 표 칸(table-cell)에는 max-width 가 듣지 않으므로 안쪽을 한 겹 감싼다
        var w = document.createElement('span');
        w.className = 'eq-note-in';
        while (last.firstChild) w.appendChild(last.firstChild);
        last.appendChild(w);
        out.push(w);
      }
    });
    return out;
  }

  // ── 3. 식 옆 설명이 번호 자리를 침범하면 한 줄로 줄이고, 올리거나 누르면 펼친다 ──
  function fitEquation(e) {
    var table = e.c.querySelector('mjx-mtable');
    e.notes.forEach(function (td) { td.classList.remove('eq-note', 'is-cut'); td.style.maxWidth = ''; td.removeAttribute('tabindex'); td.removeAttribute('role'); });
    if (table) table.style.minWidth = table.dataset.minw || table.style.minWidth;
    e.box.classList.remove('has-cut');
    if (!e.notes.length || !e.body.clientWidth) return;
    var over = e.c.scrollWidth - e.body.clientWidth;
    if (over <= 1) return;
    if (table) { table.dataset.minw = table.dataset.minw || table.style.minWidth; table.style.minWidth = '0'; }
    var colW = Math.max.apply(null, e.notes.map(function (td) { return td.getBoundingClientRect().width; }));
    var limit = Math.max(colW - over - 2, 64);         // 아무리 줄여도 몇 글자는 보이게 둔다
    e.notes.forEach(function (td) {
      td.classList.add('eq-note');
      td.style.maxWidth = limit + 'px';
      if (td.scrollWidth > td.clientWidth + 1) {
        td.classList.add('is-cut');
        td.tabIndex = 0;
        td.setAttribute('role', 'button');
        td.setAttribute('aria-label', '식 옆 설명 펼치기');
      }
    });
    e.box.classList.toggle('has-cut', !!e.box.querySelector('.is-cut'));
  }

  // 펼친 설명은 원래 칸 위에 겹쳐 띄운다. 식이 다시 배치되지 않고, 오른쪽 번호를 덮어 가린다.
  var pop = null, popFor = null, pinned = false;
  function openNote(td, pin) {
    closeNote();
    var box = td.closest('.eq');
    pop = document.createElement('div');
    pop.className = 'eq-pop';
    pop.setAttribute('role', 'note');
    // MathJax 글꼴 규칙이 mjx-container 아래에서만 듣는 경우가 있어 같은 껍데기를 씌운다
    var shell = document.createElement('mjx-container');
    shell.className = 'MathJax'; shell.setAttribute('jax', 'CHTML');
    var orig = td.closest('mjx-container');
    if (orig) shell.style.fontSize = getComputedStyle(orig).fontSize;
    var math = document.createElement('mjx-math');
    math.className = 'MJX-TEX';
    var clone = td.cloneNode(true);
    clone.removeAttribute('style'); clone.removeAttribute('tabindex'); clone.removeAttribute('role');
    math.appendChild(clone); shell.appendChild(math); pop.appendChild(shell);
    box.appendChild(pop);
    var br = box.getBoundingClientRect(), tr = td.getBoundingClientRect();
    // 한 줄로 펼쳐 너비를 잰다. 오른쪽(번호 자리)까지 덮어도 모자라면 왼쪽으로 당기고,
    // 식 전체 너비로도 모자라면 그때만 줄을 바꾼다
    var left = tr.left - br.left;
    pop.style.left = '0px';
    pop.classList.add('one-line');
    var w = pop.offsetWidth;
    if (w <= br.width) left = Math.min(left, br.width - w);
    else { left = 0; pop.classList.remove('one-line'); pop.style.width = br.width + 'px'; }
    pop.style.left = left + 'px';
    // 펼친 상자의 세로 가운데를 원래 줄의 가운데에 맞춘다
    pop.style.top = (tr.top - br.top + tr.height / 2 - pop.offsetHeight / 2) + 'px';
    popFor = td; pinned = !!pin;
    box.classList.add('note-open');
  }
  function closeNote() {
    if (!pop) return;
    var box = pop.parentElement;
    pop.remove(); pop = null; popFor = null; pinned = false;
    if (box) box.classList.remove('note-open');
  }
  function bindNotes() {
    main.addEventListener('mouseover', function (ev) {
      if (pinned || (pop && pop.contains(ev.target))) return;
      var td = ev.target.closest && ev.target.closest('.eq-note.is-cut');
      if (td && td !== popFor) openNote(td, false);
    });
    main.addEventListener('mouseout', function (ev) {
      if (pinned || !pop) return;
      var to = ev.relatedTarget;
      if (to && (pop.contains(to) || (popFor && popFor.contains(to)))) return;
      closeNote();
    });
    // 터치 기기 — 한 번 누르면 펼치고, 다시 누르거나 다른 곳을 누르면 접는다
    document.addEventListener('click', function (ev) {
      var inPop = pop && pop.contains(ev.target);
      var td = !inPop && ev.target.closest && ev.target.closest('.eq-note.is-cut');
      // 터치에서는 탭이 먼저 mouseover 로 상자를 띄우므로, 띄운 상자를 누른 것은 「펼친 채 고정」으로 본다
      if (inPop) { if (pinned) closeNote(); else pinned = true; return; }
      if (td) { if (pinned && popFor === td) closeNote(); else openNote(td, true); return; }
      if (pop) closeNote();
    });
    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape') closeNote();
      if ((ev.key === 'Enter' || ev.key === ' ') && ev.target.classList && ev.target.classList.contains('is-cut')) {
        ev.preventDefault();
        if (popFor === ev.target) closeNote(); else openNote(ev.target, true);
      }
    });
  }
  function fitAll() { closeNote(); eqs.forEach(fitEquation); }

  // ── 4. 상호참조 ─────────────────────────────────────────────
  function fillRefs() {
    document.querySelectorAll('a.ref[href^="#"]').forEach(function (a) {
      var id = decodeURIComponent(a.getAttribute('href').slice(1));
      var t = document.getElementById(id);
      var label = t && (t.dataset.refLabel || (t.closest('[data-ref-label]') || {}).dataset && t.closest('[data-ref-label]').dataset.refLabel);
      if (!label && t) { var inner = t.querySelector('[data-ref-label]'); if (inner) label = inner.dataset.refLabel; }
      if (!label) { a.classList.add('ref-broken'); if (!a.textContent.trim()) a.textContent = '(참조 없음: ' + id + ')'; return; }
      if (!a.textContent.trim()) a.textContent = label;
    });
  }

  // ── 5. 목차 — 지금 읽는 절 · 소절 강조 ───────────────────────
  function tocSpy() {
    var toc = document.querySelector('nav.toc');
    if (!toc) return;
    var items = [];
    var parent = null;
    toc.querySelectorAll('a[href^="#"]').forEach(function (a) {
      var t = document.getElementById(decodeURIComponent(a.getAttribute('href').slice(1)));
      var isSub = a.classList.contains('sub');
      if (!isSub) parent = a;
      if (t) items.push({ a: a, t: t, parent: isSub ? parent : null });
    });
    if (!items.length) return;
    var current = null, ticking = false;
    function topOffset() {
      var bar = document.querySelector('.bar');
      return (bar ? bar.getBoundingClientRect().height : 0) + 24;
    }
    function update() {
      ticking = false;
      var y = topOffset(), hit = null;
      for (var i = 0; i < items.length; i++) {
        if (items[i].t.getBoundingClientRect().top <= y + 1) hit = items[i]; else break;
      }
      // 맨 끝까지 내렸으면 마지막 항목
      if ((window.innerHeight + window.scrollY) >= document.documentElement.scrollHeight - 2) hit = items[items.length - 1];
      if (hit === current) return;
      toc.querySelectorAll('a.is-active, a.is-parent').forEach(function (a) { a.classList.remove('is-active', 'is-parent'); });
      current = hit;
      if (!hit) return;
      hit.a.classList.add('is-active');
      hit.a.setAttribute('aria-current', 'location');
      if (hit.parent) hit.parent.classList.add('is-parent');
      toc.querySelectorAll('a[aria-current]').forEach(function (a) { if (a !== hit.a) a.removeAttribute('aria-current'); });
      // 목차가 따로 스크롤되는 넓은 화면에서만 — 강조된 줄이 목차 상자 밖이면 안으로 당긴다
      if (toc.scrollHeight > toc.clientHeight + 4 && getComputedStyle(toc).position === 'sticky') {
        var ar = hit.a.getBoundingClientRect(), tr = toc.getBoundingClientRect();
        if (ar.top < tr.top + 40 || ar.bottom > tr.bottom - 40) toc.scrollTop += ar.top - tr.top - tr.height / 3;
      }
    }
    function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(update); } }
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    update();
  }

  // ── 시작 ───────────────────────────────────────────────────
  function afterMath() {
    numberEquations();
    fillRefs();
    fitAll();
    bindNotes();
    var t = null;
    window.addEventListener('resize', function () { clearTimeout(t); t = setTimeout(fitAll, 120); });
    // 접혀 있던 details 를 펼치면 그 안의 식은 그제서야 너비가 생긴다
    main.addEventListener('toggle', function (ev) {
      if (ev.target.open) eqs.forEach(function (e) { if (ev.target.contains(e.box)) fitEquation(e); });
    }, true);
    // 웹 글꼴이 늦게 들어오면 너비가 바뀐다
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitAll);
    // 번호가 매겨진 뒤 주소의 #식 으로 다시 맞춘다 (식 감싸기 때문에 위치가 조금 움직인다)
    if (location.hash) { var h = document.getElementById(decodeURIComponent(location.hash.slice(1))); if (h) h.scrollIntoView(); }
  }
  function init() {
    main = document.querySelector('main');
    if (!main) return;
    numberFiguresAndTables();
    tocSpy();
    var MJ = window.MathJax;
    if (MJ && MJ.startup && MJ.startup.promise) MJ.startup.promise.then(afterMath);
    else if (MJ && !MJ.startup) {
      // 설정 객체만 있고 아직 MathJax 본체가 안 올라온 경우 — 올라오면 다시 본다
      var tries = 0, iv = setInterval(function () {
        tries += 1;
        if (window.MathJax.startup && window.MathJax.startup.promise) { clearInterval(iv); window.MathJax.startup.promise.then(afterMath); }
        else if (tries > 100) { clearInterval(iv); afterMath(); }
      }, 100);
    } else afterMath();
  }
  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', init) : init();
})();
