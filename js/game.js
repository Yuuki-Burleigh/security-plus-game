/* game.js — SECOPS: ZERO DAY
 * An immersive CompTIA Security+ SY0-701 study game.
 * You are a SOC analyst defending NEXUS Corp. Master the five domains,
 * climb from Tier-1 Analyst to CISO, and earn certified-ready status. */
(function (global) {
  'use strict';

  // ---------- Profile / persistence ----------
  var PKEY = 'secplus.profile.v2';
  var profile = {
    xp: 0, answered: 0, correct: 0, lastPlay: null, streak: 0,
    bestCombo: 0, achievements: {}, badges: {}, sims: [], reviewsDone: 0
  };

  function loadProfile() {
    try {
      var raw = global.localStorage.getItem(PKEY);
      if (raw) profile = Object.assign(profile, JSON.parse(raw));
    } catch (e) {}
  }
  function saveProfile() {
    try { global.localStorage.setItem(PKEY, JSON.stringify(profile)); } catch (e) {}
  }

  // ---------- Ranks & leveling ----------
  var RANKS = [
    [1,  'Tier-1 SOC Analyst',     '🛡️'],
    [4,  'Tier-2 SOC Analyst',     '🔰'],
    [7,  'Incident Responder',     '🚨'],
    [10, 'Threat Hunter',          '🎯'],
    [13, 'SOC Team Lead',          '⭐'],
    [16, 'Security Engineer',      '🔧'],
    [19, 'Security Architect',     '🏛️'],
    [22, 'SOC Manager',            '📡'],
    [25, 'CISO',                   '👑']
  ];
  function levelFromXp(xp) { return Math.floor(Math.sqrt(xp / 60)) + 1; }
  function xpForLevel(L) { return 60 * (L - 1) * (L - 1); }
  function rankFor(level) {
    var r = RANKS[0];
    for (var i = 0; i < RANKS.length; i++) if (level >= RANKS[i][0]) r = RANKS[i];
    return r;
  }

  // ---------- Tiny DOM helpers ----------
  function $(sel, root) { return (root || document).querySelector(sel); }
  function h(html) { var t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c]; }); }
  function view() { return $('#view'); }
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

  // ---------- Toast & modal ----------
  function toast(msg, kind, big) {
    var stack = $('#toast-stack');
    var t = h('<div class="toast ' + (kind || '') + (big ? ' big' : '') + '">' + msg + '</div>');
    stack.appendChild(t);
    setTimeout(function () { t.classList.add('show'); }, 20);
    setTimeout(function () { t.classList.remove('show'); setTimeout(function () { t.remove(); }, 400); }, big ? 3200 : 2200);
  }
  function modal(inner) {
    var root = $('#modal-root');
    root.innerHTML = '<div class="modal-bg"></div><div class="modal-card">' + inner + '</div>';
    root.classList.add('open');
    var bg = $('.modal-bg', root);
    if (bg) bg.onclick = closeModal;
  }
  function closeModal() { var root = $('#modal-root'); root.classList.remove('open'); root.innerHTML = ''; }

  // ---------- Achievements ----------
  var ACH = {
    first_blood: ['First Blood', 'Answer your first incident', '🩸'],
    centurion:   ['Centurion', 'Answer 100 questions', '💯'],
    on_fire:     ['On Fire', 'Reach a 10x combo', '🔥'],
    unstoppable: ['Unstoppable', 'Reach a 25x combo', '⚡'],
    comeback:    ['Comeback Kid', 'Correctly answer a question you once missed', '🔁'],
    streak3:     ['Consistent', 'Maintain a 3-day streak', '📅'],
    acronym_ace: ['Acronym Ace', 'Score 90%+ on an Acronym Drill', '🔤'],
    boss_perfect:['Flawless Defense', 'Score 100% on a Boss Battle', '🏅'],
    exam_ready:  ['Exam Ready', 'Pass a full exam simulation (83%+)', '🎓'],
    certified:   ['CERTIFIED READY', 'Meet every certification gate', '👑'],
    d1: ['Concepts Mastered', 'Master Domain 1', '①'],
    d2: ['Threats Mastered', 'Master Domain 2', '②'],
    d3: ['Architecture Mastered', 'Master Domain 3', '③'],
    d4: ['Operations Mastered', 'Master Domain 4', '④'],
    d5: ['Governance Mastered', 'Master Domain 5', '⑤']
  };
  function award(key) {
    if (profile.achievements[key]) return;
    profile.achievements[key] = Date.now();
    saveProfile();
    var a = ACH[key];
    if (a) { SFX.play.levelup(); toast('🏆 Achievement: <b>' + a[0] + '</b><br><span class="sub">' + a[1] + '</span>', 'ach', true); }
  }
  function checkDomainMasteryAchievements() {
    var ds = SRS.domainStats();
    [1,2,3,4,5].forEach(function (d) { if (ds[d].mastery >= 0.80) award('d' + d); });
    var r = SRS.readiness(simSummary());
    if (r.ready) award('certified');
  }

  // ---------- XP / combo ----------
  var session = { combo: 0 };
  function grantXp(amount) {
    var before = levelFromXp(profile.xp);
    profile.xp += amount;
    var after = levelFromXp(profile.xp);
    if (after > before) {
      SFX.play.levelup();
      var rk = rankFor(after);
      toast('⬆️ LEVEL ' + after + ' — ' + rk[2] + ' <b>' + rk[1] + '</b>', 'level', true);
    }
    saveProfile();
  }
  function registerAnswer(q, correct, priorMissed) {
    profile.answered += 1;
    if (correct) profile.correct += 1;
    if (profile.answered === 1) award('first_blood');
    if (profile.answered >= 100) award('centurion');
    if (correct && priorMissed) award('comeback');

    if (correct) {
      session.combo += 1;
      if (session.combo > profile.bestCombo) profile.bestCombo = session.combo;
      if (session.combo === 10) award('on_fire');
      if (session.combo === 25) award('unstoppable');
      var diff = q.df || 1;
      var mult = 1 + Math.min(session.combo, 10) * 0.1;
      var xp = Math.round((10 + (diff - 1) * 5) * mult);
      grantXp(xp);
      return xp;
    } else {
      session.combo = 0;
      saveProfile();
      return 0;
    }
  }
  function touchStreak() {
    var today = new Date().toDateString();
    if (profile.lastPlay === today) return;
    var y = new Date(Date.now() - 86400000).toDateString();
    profile.streak = (profile.lastPlay === y) ? profile.streak + 1 : 1;
    profile.lastPlay = today;
    if (profile.streak >= 3) award('streak3');
    saveProfile();
  }

  // ---------- HUD ----------
  function renderHUD() {
    var level = levelFromXp(profile.xp);
    var rk = rankFor(level);
    var base = xpForLevel(level), next = xpForLevel(level + 1);
    var pct = Math.round(((profile.xp - base) / (next - base)) * 100);
    var hud = $('#hud');
    hud.innerHTML =
      '<div class="hud-left" title="Your operator rank">' +
        '<span class="rank-badge">' + rk[2] + '</span>' +
        '<div class="rank-meta"><div class="rank-name">' + rk[1] + '</div>' +
        '<div class="rank-lvl">LVL ' + level + '</div></div>' +
      '</div>' +
      '<div class="hud-xp"><div class="xp-track"><div class="xp-fill" style="width:' + pct + '%"></div>' +
        '<span class="xp-text">' + (profile.xp - base) + ' / ' + (next - base) + ' XP</span></div></div>' +
      '<div class="hud-right">' +
        '<span class="hud-stat" title="Daily streak">🔥 ' + profile.streak + 'd</span>' +
        '<button class="icon-btn" id="btn-mute" title="Toggle sound">' + (SFX.isMuted() ? '🔇' : '🔊') + '</button>' +
        '<button class="icon-btn" id="btn-home" title="Command center">⌂</button>' +
      '</div>';
    $('#btn-mute').onclick = function () { SFX.toggleMute(); renderHUD(); };
    $('#btn-home').onclick = function () { SFX.play.click(); goHome(); };
  }

  // ---------- Question bank access ----------
  function allQ() { return global.QUESTIONS || []; }
  // Data files store compact keys (d/o/t/a) to stay small; expand to the
  // names the engine and SRS use. Idempotent.
  function normalizeBank() {
    allQ().forEach(function (q) {
      if (q.domain === undefined) q.domain = q.d;
      if (q.obj === undefined) q.obj = q.o;
      if (q.topic === undefined) q.topic = q.t;
      if (q.options === undefined) q.options = q.a;
    });
  }
  function byDomain(d) { return allQ().filter(function (q) { return q.domain === d; }); }

  // Build an interleaved study pool: due reviews first, then new, mixed.
  function buildPool(domain, limit) {
    var due = SRS.dueQueue().filter(function (q) { return !domain || q.domain === domain; });
    var fresh = SRS.newQueue(domain);
    var seenNotDue = allQ().filter(function (q) {
      var c = SRS.get(q.id); return c.seen && !SRS.isDue(q.id) && (!domain || q.domain === domain);
    });
    var pool = shuffle(due).concat(shuffle(fresh)).concat(shuffle(seenNotDue));
    return limit ? pool.slice(0, limit) : pool;
  }

  // ====================================================
  //  GENERIC QUIZ RUNNER
  //  opts: {pool, title, subtitle, showExplain, timedSec, passPct,
  //         onFinish(result), theme, threat}
  // ====================================================
  function runQuiz(opts) {
    touchStreak();
    var pool = opts.pool;
    if (!pool || !pool.length) {
      modal('<h2>Nothing queued</h2><p>No incidents available for this op right now. Try Training to load new material.</p><button class="btn primary" onclick="SECOPS._closeModal()">OK</button>');
      return;
    }
    var idx = 0, correctCount = 0, answers = [];
    var integrity = 100;            // "network integrity" meter for drama
    var startedAt = Date.now();
    var timer = null, remaining = opts.timedSec || 0;

    function layout() {
      view().innerHTML =
        '<section class="quiz ' + (opts.theme || '') + '">' +
          '<div class="quiz-top">' +
            '<div class="quiz-title">' + esc(opts.title) + '<span class="quiz-sub">' + esc(opts.subtitle || '') + '</span></div>' +
            (opts.timedSec ? '<div class="timer" id="q-timer">--:--</div>' : '') +
          '</div>' +
          '<div class="quiz-meta">' +
            '<div class="progress"><div class="progress-fill" id="q-prog"></div></div>' +
            '<div class="combo" id="q-combo"></div>' +
          '</div>' +
          (opts.threat ? '<div class="integrity"><span>NETWORK INTEGRITY</span><div class="int-bar"><div class="int-fill" id="q-int"></div></div></div>' : '') +
          '<div id="q-card"></div>' +
        '</section>';
      if (opts.timedSec) startTimer();
    }

    function startTimer() {
      tick();
      timer = setInterval(tick, 1000);
      function tick() {
        var t = $('#q-timer'); if (!t) { clearInterval(timer); return; }
        var m = Math.floor(remaining / 60), s = remaining % 60;
        t.textContent = (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
        if (remaining <= 30) t.classList.add('low');
        if (remaining <= 0) { clearInterval(timer); finish(); return; }
        remaining--;
      }
    }

    function renderCombo() {
      var el = $('#q-combo'); if (!el) return;
      if (session.combo >= 2) {
        var mult = (1 + Math.min(session.combo, 10) * 0.1).toFixed(1);
        el.innerHTML = '<span class="combo-x">' + session.combo + '× COMBO</span> <span class="combo-mult">' + mult + '× XP</span>';
        el.classList.add('pulse'); setTimeout(function () { el.classList.remove('pulse'); }, 300);
      } else el.innerHTML = '';
    }
    function renderProgress() {
      var p = $('#q-prog'); if (p) p.style.width = Math.round((idx / pool.length) * 100) + '%';
      var ib = $('#q-int'); if (ib) { ib.style.width = integrity + '%'; ib.className = 'int-fill' + (integrity < 34 ? ' crit' : integrity < 67 ? ' warn' : ''); }
    }

    function showQuestion() {
      if (idx >= pool.length) return finish();
      renderProgress();
      var q = pool[idx];
      var optionsHtml = q.options.map(function (opt, i) {
        return '<button class="opt" data-i="' + i + '"><span class="opt-key">' + String.fromCharCode(65 + i) + '</span><span class="opt-text">' + esc(opt) + '</span></button>';
      }).join('');
      var card = h(
        '<div class="card qcard">' +
          '<div class="qhead"><span class="badge dom d' + q.domain + '">DOMAIN ' + q.domain + '</span>' +
            '<span class="badge obj">Obj ' + q.obj + '</span>' +
            '<span class="badge topic">' + esc(q.topic) + '</span>' +
            '<span class="badge diff diff' + (q.df || 1) + '">' + ['', '●', '●●', '●●●'][q.df || 1] + '</span></div>' +
          '<div class="qtext">' + esc(q.q) + '</div>' +
          '<div class="opts">' + optionsHtml + '</div>' +
          '<div class="explain" id="q-explain" hidden></div>' +
          '<div class="qnav" id="q-nav"></div>' +
        '</div>');
      var holder = $('#q-card'); holder.innerHTML = ''; holder.appendChild(card);
      var locked = false;
      Array.prototype.forEach.call(card.querySelectorAll('.opt'), function (b) {
        b.onclick = function () {
          if (locked) return; locked = true;
          choose(q, parseInt(b.getAttribute('data-i'), 10), card);
        };
      });
      // keyboard 1-4 / A-D
      keyHandler = function (e) {
        if (locked) { if (e.key === 'Enter' || e.key === ' ') { var n = $('#q-nextbtn'); if (n) n.click(); } return; }
        var k = e.key.toLowerCase(); var map = {'1':0,'2':1,'3':2,'4':3,'a':0,'b':1,'c':2,'d':3};
        if (k in map && map[k] < q.options.length) { locked = true; var bb = card.querySelector('.opt[data-i="' + map[k] + '"]'); choose(q, map[k], card); }
      };
    }

    var keyHandler = null;

    function choose(q, pick, card) {
      var correct = pick === q.c;
      var priorMissed = (SRS.get(q.id).hist || []).indexOf(0) >= 0 && SRS.get(q.id).box < SRS.MASTER_BOX;
      SRS.review(q.id, correct);
      var gained = registerAnswer(q, correct, priorMissed && correct);
      answers.push({ id: q.id, correct: correct, pick: pick });
      if (correct) { correctCount++; SFX.play.correct(); if (session.combo >= 2) SFX.play.combo(session.combo); }
      else { SFX.play.wrong(); integrity = Math.max(0, integrity - 12); }

      Array.prototype.forEach.call(card.querySelectorAll('.opt'), function (b) {
        var bi = parseInt(b.getAttribute('data-i'), 10);
        b.disabled = true;
        if (bi === q.c) b.classList.add('right');
        if (bi === pick && !correct) b.classList.add('wrong');
      });
      if (correct && gained) {
        var fx = h('<span class="xp-pop">+' + gained + ' XP</span>'); card.appendChild(fx);
        setTimeout(function () { fx.remove(); }, 1100);
      }
      renderCombo(); renderProgress();

      if (opts.showExplain) {
        var ex = $('#q-explain', card);
        ex.hidden = false;
        ex.innerHTML = '<div class="ex-tag ' + (correct ? 'ok' : 'no') + '">' + (correct ? '✔ MITIGATED' : '✘ BREACH') + '</div>' +
          '<p>' + esc(q.e) + '</p>';
        ex.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
      var nav = $('#q-nav', card);
      var last = idx === pool.length - 1;
      nav.innerHTML = '<button class="btn primary" id="q-nextbtn">' + (last ? 'Finish ▸' : 'Next ▸') + '</button>';
      $('#q-nextbtn').onclick = function () { SFX.play.click(); idx++; showQuestion(); };
      if (!opts.showExplain) { setTimeout(function () { idx++; showQuestion(); }, 550); }
    }

    function finish() {
      if (timer) clearInterval(timer);
      document.removeEventListener('keydown', keyDispatch);
      var pct = Math.round((correctCount / pool.length) * 100);
      var secs = Math.round((Date.now() - startedAt) / 1000);
      checkDomainMasteryAchievements();
      var result = { total: pool.length, correct: correctCount, pct: pct, secs: secs, answers: answers, integrity: integrity };
      if (opts.onFinish) opts.onFinish(result);
      else showGenericResult(opts, result);
    }

    function keyDispatch(e) { if (keyHandler) keyHandler(e); }
    document.addEventListener('keydown', keyDispatch);

    layout();
    showQuestion();
  }

  // ---------- Generic results screen ----------
  function showGenericResult(opts, r) {
    var passed = opts.passPct ? r.pct >= opts.passPct : null;
    var grade = r.pct >= 90 ? 'S' : r.pct >= 83 ? 'A' : r.pct >= 70 ? 'B' : r.pct >= 60 ? 'C' : 'D';
    if (passed === true || (passed === null && r.pct >= 83)) SFX.play.victory(); else if (passed === false) SFX.play.fail();
    view().innerHTML =
      '<section class="result">' +
        '<div class="result-card card">' +
          '<div class="grade grade-' + grade + '">' + grade + '</div>' +
          '<h2>' + esc(opts.title) + ' — Complete</h2>' +
          (passed !== null ? '<div class="verdict ' + (passed ? 'pass' : 'fail') + '">' + (passed ? 'PASSED' : 'NOT PASSED') + '</div>' : '') +
          '<div class="result-stats">' +
            '<div><b>' + r.correct + '/' + r.total + '</b><span>Correct</span></div>' +
            '<div><b>' + r.pct + '%</b><span>Accuracy</span></div>' +
            '<div><b>' + fmtTime(r.secs) + '</b><span>Time</span></div>' +
            '<div><b>' + profile.bestCombo + '×</b><span>Best Combo</span></div>' +
          '</div>' +
          '<div class="result-actions">' +
            '<button class="btn" id="r-review">Review answers</button>' +
            '<button class="btn primary" id="r-home">Command Center</button>' +
          '</div>' +
        '</div>' +
      '</section>';
    $('#r-home').onclick = function () { SFX.play.click(); goHome(); };
    $('#r-review').onclick = function () { SFX.play.click(); showAnswerReview(r); };
  }
  function fmtTime(s) { var m = Math.floor(s / 60); return m + 'm ' + (s % 60) + 's'; }

  function showAnswerReview(r) {
    var qmap = {}; allQ().forEach(function (q) { qmap[q.id] = q; });
    var rows = r.answers.map(function (a) {
      var q = qmap[a.id]; if (!q) return '';
      return '<div class="rev-row ' + (a.correct ? 'ok' : 'no') + '">' +
        '<div class="rev-q">' + (a.correct ? '✔' : '✘') + ' ' + esc(q.q) + '</div>' +
        '<div class="rev-a"><b>Answer:</b> ' + esc(q.options[q.c]) + '</div>' +
        (a.correct ? '' : '<div class="rev-a miss"><b>You chose:</b> ' + esc(q.options[a.pick]) + '</div>') +
        '<div class="rev-e">' + esc(q.e) + '</div></div>';
    }).join('');
    view().innerHTML = '<section class="review"><div class="review-head"><h2>Debrief</h2>' +
      '<button class="btn primary" id="rv-back">Back</button></div>' + rows + '</section>';
    $('#rv-back').onclick = function () { SFX.play.click(); goHome(); };
  }

  // ====================================================
  //  ACRONYM DRILL
  // ====================================================
  function runAcronyms() {
    touchStreak();
    var bank = (global.ACRONYMS || []).slice();
    var pool = shuffle(bank).slice(0, 20);
    var idx = 0, correctCount = 0, startedAt = Date.now();

    function next() {
      if (idx >= pool.length) return done();
      var item = pool[idx];
      var reverse = Math.random() < 0.4;
      var prompt, correctText, distractPool, correctVal;
      if (!reverse) {
        prompt = 'Expand the acronym: <span class="acr-big">' + esc(item.a) + '</span>';
        correctVal = item.f;
        distractPool = shuffle(bank.filter(function (x) { return x.a !== item.a; }).map(function (x) { return x.f; })).slice(0, 3);
      } else {
        prompt = 'Which acronym means:<br><span class="acr-def">' + esc(item.f) + '</span>';
        correctVal = item.a;
        distractPool = shuffle(bank.filter(function (x) { return x.a !== item.a; }).map(function (x) { return x.a; })).slice(0, 3);
      }
      var options = shuffle([correctVal].concat(distractPool));
      var correctIdx = options.indexOf(correctVal);

      view().innerHTML =
        '<section class="quiz acr">' +
          '<div class="quiz-top"><div class="quiz-title">ACRONYM DRILL<span class="quiz-sub">Rapid recall — ' + (idx + 1) + ' / ' + pool.length + '</span></div></div>' +
          '<div class="quiz-meta"><div class="progress"><div class="progress-fill" style="width:' + Math.round(idx / pool.length * 100) + '%"></div></div><div class="combo" id="q-combo"></div></div>' +
          '<div class="card qcard"><div class="qtext center">' + prompt + '</div><div class="opts" id="acr-opts"></div></div>' +
        '</section>';
      var box = $('#acr-opts');
      options.forEach(function (opt, i) {
        var b = h('<button class="opt"><span class="opt-key">' + String.fromCharCode(65 + i) + '</span><span class="opt-text">' + esc(opt) + '</span></button>');
        b.onclick = function () {
          Array.prototype.forEach.call(box.children, function (c, ci) {
            c.disabled = true;
            if (ci === correctIdx) c.classList.add('right');
            if (ci === i && i !== correctIdx) c.classList.add('wrong');
          });
          var ok = i === correctIdx;
          if (ok) { correctCount++; session.combo++; if (session.combo > profile.bestCombo) profile.bestCombo = session.combo; profile.answered++; profile.correct++; SFX.play.correct(); if (session.combo >= 2) SFX.play.combo(session.combo); grantXp(6 + Math.min(session.combo,10)); }
          else { session.combo = 0; profile.answered++; SFX.play.wrong(); saveProfile(); }
          var cel = $('#q-combo'); if (cel && session.combo >= 2) cel.innerHTML = '<span class="combo-x">' + session.combo + '× COMBO</span>';
          setTimeout(function () { idx++; next(); }, ok ? 420 : 950);
        };
        box.appendChild(b);
      });
    }
    function done() {
      var pct = Math.round(correctCount / pool.length * 100);
      if (pct >= 90) award('acronym_ace');
      checkDomainMasteryAchievements();
      showGenericResult({ title: 'Acronym Drill' }, { total: pool.length, correct: correctCount, pct: pct, secs: Math.round((Date.now() - startedAt) / 1000), answers: [] });
    }
    next();
  }

  // ====================================================
  //  MODE LAUNCHERS
  // ====================================================
  function startTraining(domain) {
    session.combo = 0;
    var pool = buildPool(domain, 15);
    runQuiz({
      pool: pool, theme: 'training',
      title: domain ? 'Training — Domain ' + domain : 'Training — All Domains',
      subtitle: SRS.DOMAIN_NAME[domain] || 'Interleaved practice with instant feedback',
      showExplain: true
    });
  }
  function startReview() {
    session.combo = 0;
    var due = SRS.dueQueue();
    if (!due.length) {
      var s = SRS.stats();
      modal('<h2>✅ Review queue clear</h2><p>No cards are due right now — your spaced-repetition schedule is on track.</p>' +
        '<p class="sub">' + s.mastered + ' of ' + s.total + ' concepts retained · ' + s.newCount + ' still new.</p>' +
        '<button class="btn primary" onclick="SECOPS._closeModal();SECOPS.train()">Learn new material ▸</button> ' +
        '<button class="btn" onclick="SECOPS._closeModal()">Close</button>');
      return;
    }
    profile.reviewsDone++; saveProfile();
    runQuiz({ pool: shuffle(due), theme: 'review', title: 'Spaced Review', subtitle: due.length + ' concepts due for reinforcement', showExplain: true });
  }
  function startBoss(domain) {
    session.combo = 0;
    var qs = byDomain(domain);
    var pool = shuffle(qs).slice(0, Math.min(15, qs.length));
    runQuiz({
      pool: pool, theme: 'boss', threat: true, timedSec: pool.length * 45, passPct: 80,
      title: 'BOSS BATTLE — Domain ' + domain, subtitle: SRS.DOMAIN_NAME[domain] + ' · defend the network',
      showExplain: false,
      onFinish: function (r) {
        if (r.pct === 100) award('boss_perfect');
        if (r.pct >= 80) { award('d' + domain); toast('🛡️ Domain ' + domain + ' defended! Badge secured.', 'ach', true); }
        checkDomainMasteryAchievements();
        showGenericResult({ title: 'Boss Battle — Domain ' + domain, passPct: 80 }, r);
      }
    });
    SFX.play.alarm();
  }
  function startExam() {
    session.combo = 0;
    // Weighted 90-question sim mirroring real domain percentages.
    var counts = { 1: 11, 2: 20, 3: 16, 4: 25, 5: 18 };
    var pool = [];
    [1,2,3,4,5].forEach(function (d) {
      var qs = shuffle(byDomain(d));
      for (var i = 0; i < counts[d]; i++) pool.push(qs[i % qs.length]);
    });
    pool = shuffle(pool);
    modal('<h2>🎓 Final Exam Simulation</h2>' +
      '<p>' + pool.length + ' questions · ' + Math.round(pool.length) + ' minutes · weighted like the real SY0-701.</p>' +
      '<p class="sub">Passing scaled score ≈ <b>83%</b>. No explanations until the debrief — just like exam day.</p>' +
      '<button class="btn primary" id="exam-go">Begin Exam ▸</button> <button class="btn" onclick="SECOPS._closeModal()">Not yet</button>');
    $('#exam-go').onclick = function () {
      closeModal(); SFX.play.start();
      runQuiz({
        pool: pool, theme: 'exam', timedSec: pool.length * 60, passPct: 83,
        title: 'FINAL EXAM SIMULATION', subtitle: 'SY0-701 · 90 incidents', showExplain: false,
        onFinish: function (r) {
          profile.sims.push({ pct: r.pct, date: Date.now() }); saveProfile();
          if (r.pct >= 83) award('exam_ready');
          checkDomainMasteryAchievements();
          showGenericResult({ title: 'Final Exam Simulation', passPct: 83 }, r);
        }
      });
    };
  }
  function startTargeted() {
    session.combo = 0;
    var weak = SRS.weakObjectives(6).map(function (w) { return w.obj; });
    var pool = allQ().filter(function (q) { return weak.indexOf(q.obj) >= 0; });
    pool = shuffle(pool).slice(0, 15);
    if (!pool.length) pool = buildPool(null, 15);
    runQuiz({ pool: pool, theme: 'targeted', title: 'Targeted Drill', subtitle: 'Patching your weakest objectives', showExplain: true });
  }

  function simSummary() {
    var passes = profile.sims.filter(function (s) { return s.pct >= 83; }).length;
    var best = profile.sims.reduce(function (m, s) { return Math.max(m, s.pct); }, 0);
    return { passes: passes, bestPct: best };
  }

  // ====================================================
  //  HOME / COMMAND CENTER
  // ====================================================
  function goHome() {
    session.combo = 0;
    renderHUD();
    var st = SRS.stats();
    var r = SRS.readiness(simSummary());
    var ready = r.ready;
    var ringPct = Math.round(r.overall * 100);

    var modeTiles = [
      ['train',   '🎓', 'Training',        'Learn with instant feedback & explanations'],
      ['review',  '🔁', 'Spaced Review',   st.due + ' due now · locks in retention'],
      ['targeted','🎯', 'Targeted Drill',  'Auto-attacks your weakest objectives'],
      ['acr',     '🔤', 'Acronym Drill',   'Rapid-fire ' + (global.ACRONYMS || []).length + '-acronym recall'],
      ['boss',    '⚔️', 'Boss Battles',    'Timed per-domain defense challenges'],
      ['exam',    '📝', 'Final Exam Sim',  '90 questions · exam-day conditions']
    ].map(function (m) {
      return '<button class="tile" data-mode="' + m[0] + '">' +
        '<span class="tile-ico">' + m[1] + '</span>' +
        '<span class="tile-name">' + m[2] + '</span>' +
        '<span class="tile-desc">' + m[3] + '</span></button>';
    }).join('');

    view().innerHTML =
      '<section class="home">' +
        '<div class="hero">' +
          '<div class="hero-text">' +
            '<div class="hero-kicker">NEXUS CORP · SECURITY OPERATIONS CENTER</div>' +
            '<h1 class="hero-title">SECOPS: <span>ZERO&nbsp;DAY</span></h1>' +
            '<p class="hero-sub">Master CompTIA Security+ SY0-701. Defend the network. Earn your certification.</p>' +
          '</div>' +
          '<div class="ring ' + (ready ? 'ready' : '') + '" style="--p:' + ringPct + '">' +
            '<div class="ring-inner"><div class="ring-pct">' + ringPct + '%</div><div class="ring-lbl">EXAM READY</div></div>' +
          '</div>' +
        '</div>' +
        (ready ? '<div class="banner cert">👑 CERTIFIED READY — you have met every mastery gate. Go pass the real thing.</div>'
               : '<div class="banner">🔓 Reach 100% readiness to unlock <b>Certified Ready</b> status. ' + (r.reasons[0] ? 'Next: ' + esc(r.reasons[0]) : '') + '</div>') +
        '<div class="quickstats">' +
          '<div class="qs"><b>' + st.seen + '/' + st.total + '</b><span>Concepts seen</span></div>' +
          '<div class="qs"><b>' + st.mastered + '</b><span>Retained</span></div>' +
          '<div class="qs"><b>' + st.due + '</b><span>Due for review</span></div>' +
          '<div class="qs"><b>' + (profile.answered ? Math.round(profile.correct / profile.answered * 100) : 0) + '%</b><span>Lifetime accuracy</span></div>' +
        '</div>' +
        '<div class="tiles">' + modeTiles + '</div>' +
        '<div class="home-foot">' +
          '<button class="btn ghost" id="go-dash">📊 Readiness Dashboard</button>' +
          '<button class="btn ghost" id="go-ach">🏆 Achievements</button>' +
          '<button class="btn ghost danger" id="go-reset">↺ Reset Progress</button>' +
        '</div>' +
      '</section>';

    Array.prototype.forEach.call(view().querySelectorAll('.tile'), function (t) {
      t.onclick = function () { SFX.play.click(); onMode(t.getAttribute('data-mode')); };
    });
    $('#go-dash').onclick = function () { SFX.play.click(); showDashboard(); };
    $('#go-ach').onclick = function () { SFX.play.click(); showAchievements(); };
    $('#go-reset').onclick = confirmReset;
  }

  function onMode(mode) {
    if (mode === 'train') return chooseDomain('Training', startTraining, true);
    if (mode === 'review') return startReview();
    if (mode === 'targeted') return startTargeted();
    if (mode === 'acr') return runAcronyms();
    if (mode === 'boss') return chooseDomain('Boss Battle', startBoss, false);
    if (mode === 'exam') return startExam();
  }

  function chooseDomain(label, fn, allowAll) {
    var ds = SRS.domainStats();
    var btns = [1,2,3,4,5].map(function (d) {
      var m = Math.round(ds[d].mastery * 100);
      return '<button class="dom-pick d' + d + '" data-d="' + d + '">' +
        '<span class="dp-num">' + d + '</span>' +
        '<span class="dp-name">' + esc(SRS.DOMAIN_NAME[d]) + '</span>' +
        '<span class="dp-bar"><span style="width:' + m + '%"></span></span>' +
        '<span class="dp-pct">' + m + '% mastered</span></button>';
    }).join('');
    modal('<h2>' + label + ' — choose a domain</h2><div class="dom-grid">' +
      (allowAll ? '<button class="dom-pick all" data-d="0"><span class="dp-num">★</span><span class="dp-name">All Domains (interleaved)</span><span class="dp-pct">Recommended</span></button>' : '') +
      btns + '</div><button class="btn" onclick="SECOPS._closeModal()">Cancel</button>');
    Array.prototype.forEach.call($('#modal-root').querySelectorAll('.dom-pick'), function (b) {
      b.onclick = function () { var d = parseInt(b.getAttribute('data-d'), 10); closeModal(); SFX.play.click(); fn(d || undefined); };
    });
  }

  // ---------- Readiness dashboard ----------
  function showDashboard() {
    var r = SRS.readiness(simSummary());
    var ds = r.perDomain;
    var bars = [1,2,3,4,5].map(function (d) {
      var m = ds[d];
      var pct = Math.round(m.mastery * 100);
      var gate = Math.round(r.gate * 100);
      return '<div class="mbar-row">' +
        '<div class="mbar-label"><b>D' + d + '</b> ' + esc(m.name) + ' <span class="wt">' + Math.round(m.weight * 100) + '% of exam</span></div>' +
        '<div class="mbar"><div class="mbar-fill d' + d + (pct >= gate ? ' good' : '') + '" style="width:' + pct + '%"></div>' +
          '<div class="mbar-gate" style="left:' + gate + '%" title="Mastery gate"></div></div>' +
        '<div class="mbar-stat">' + pct + '% · ' + m.seen + '/' + m.total + ' seen · ' + m.mastered + ' retained</div>' +
      '</div>';
    }).join('');

    var weak = SRS.weakObjectives(5);
    var weakHtml = weak.map(function (w) {
      return '<li><b>Obj ' + w.obj + '</b> — ' + Math.round(w.mastery * 100) + '% mastery <span class="sub">(' + w.seen + '/' + w.total + ' seen)</span></li>';
    }).join('');

    var sims = profile.sims.slice(-5).reverse().map(function (s) {
      return '<span class="sim-chip ' + (s.pct >= 83 ? 'pass' : 'fail') + '">' + s.pct + '%</span>';
    }).join(' ') || '<span class="sub">No simulations attempted yet.</span>';

    view().innerHTML =
      '<section class="dash">' +
        '<div class="dash-head"><h2>📊 Readiness Dashboard</h2><button class="btn primary" id="d-back">Back</button></div>' +
        '<div class="dash-ring-wrap">' +
          '<div class="ring big ' + (r.ready ? 'ready' : '') + '" style="--p:' + Math.round(r.overall * 100) + '"><div class="ring-inner"><div class="ring-pct">' + Math.round(r.overall * 100) + '%</div><div class="ring-lbl">OVERALL</div></div></div>' +
          '<div class="dash-verdict">' +
            (r.ready ? '<div class="cert-tag">👑 CERTIFIED READY</div><p>You have demonstrated mastery across all five domains and passed the exam simulations. You are ready to sit SY0-701.</p>'
                     : '<div class="notready-tag">🔧 Not certified yet</div><ul class="reasons">' + r.reasons.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>') +
          '</div>' +
        '</div>' +
        '<h3>Domain Mastery <span class="sub">(bar must cross the gate line)</span></h3>' +
        '<div class="mbars">' + bars + '</div>' +
        '<div class="dash-two">' +
          '<div class="card"><h3>🎯 Weakest objectives</h3><ul class="weak">' + (weakHtml || '<li class="sub">Start training to populate this.</li>') + '</ul>' +
            '<button class="btn primary" id="d-targeted">Drill these now ▸</button></div>' +
          '<div class="card"><h3>📝 Recent exam sims</h3><div class="sims">' + sims + '</div>' +
            '<p class="sub">Certification needs 2 passes at 83%+.</p>' +
            '<button class="btn" id="d-exam">Take a simulation ▸</button></div>' +
        '</div>' +
      '</section>';
    $('#d-back').onclick = function () { SFX.play.click(); goHome(); };
    $('#d-targeted').onclick = function () { SFX.play.click(); startTargeted(); };
    $('#d-exam').onclick = function () { SFX.play.click(); startExam(); };
  }

  // ---------- Achievements screen ----------
  function showAchievements() {
    var items = Object.keys(ACH).map(function (k) {
      var a = ACH[k]; var got = !!profile.achievements[k];
      return '<div class="ach-card ' + (got ? 'got' : 'locked') + '">' +
        '<div class="ach-ico">' + a[2] + '</div>' +
        '<div class="ach-meta"><div class="ach-name">' + esc(a[0]) + '</div><div class="ach-desc">' + esc(a[1]) + '</div></div>' +
        '<div class="ach-status">' + (got ? '✔' : '🔒') + '</div></div>';
    }).join('');
    var unlocked = Object.keys(profile.achievements).length;
    view().innerHTML = '<section class="dash"><div class="dash-head"><h2>🏆 Achievements <span class="sub">' + unlocked + '/' + Object.keys(ACH).length + '</span></h2><button class="btn primary" id="a-back">Back</button></div>' +
      '<div class="ach-grid">' + items + '</div></section>';
    $('#a-back').onclick = function () { SFX.play.click(); goHome(); };
  }

  function confirmReset() {
    SFX.play.click();
    modal('<h2>↺ Reset all progress?</h2><p>This wipes XP, levels, spaced-repetition history, sims, and achievements. This cannot be undone.</p>' +
      '<button class="btn danger" id="rs-yes">Yes, reset everything</button> <button class="btn" onclick="SECOPS._closeModal()">Cancel</button>');
    $('#rs-yes').onclick = function () {
      SRS.reset();
      try { global.localStorage.removeItem(PKEY); } catch (e) {}
      profile = { xp: 0, answered: 0, correct: 0, lastPlay: null, streak: 0, bestCombo: 0, achievements: {}, badges: {}, sims: [], reviewsDone: 0 };
      closeModal(); goHome();
      toast('Progress reset. Fresh start, analyst.', '', false);
    };
  }

  // ---------- Public API + boot ----------
  global.SECOPS = {
    train: function () { startTraining(); },
    _closeModal: closeModal,
    home: goHome
  };

  function boot() {
    loadProfile();
    normalizeBank();
    SRS.init(allQ());
    // resume audio on first interaction (browser autoplay policy)
    document.addEventListener('pointerdown', function once() { SFX.resume(); document.removeEventListener('pointerdown', once); });
    goHome();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})(window);
