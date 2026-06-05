/* srs.js — Spaced Repetition + Mastery Engine
 * Leitner-box scheduling fused with an SM-2-style ease factor.
 * This is what makes the "you will pass" promise honest: the game tracks
 * demonstrated retention per objective and won't certify you until you've
 * proven mastery across every exam domain. */
(function (global) {
  'use strict';

  var KEY = 'secplus.srs.v2';
  var DAY = 24 * 60 * 60 * 1000;

  // Leitner box -> interval in days. Box 0 = relearn now. Box 5 = mastered.
  var BOX_DAYS = [0, 1, 3, 7, 16, 35];
  var MASTER_BOX = 4;              // box >= 4 counts as "retained"
  // Official SY0-701 domain exam weightings.
  var DOMAIN_WEIGHT = { 1: 0.12, 2: 0.22, 3: 0.18, 4: 0.28, 5: 0.20 };
  var DOMAIN_NAME = {
    1: 'General Security Concepts',
    2: 'Threats, Vulnerabilities & Mitigations',
    3: 'Security Architecture',
    4: 'Security Operations',
    5: 'Program Management & Oversight'
  };

  var cards = {};   // id -> card state
  var bank = [];    // full question list (set via init)
  var byId = {};

  function now() { return Date.now(); }

  function load() {
    try {
      var raw = global.localStorage.getItem(KEY);
      cards = raw ? JSON.parse(raw) : {};
    } catch (e) { cards = {}; }
  }
  function save() {
    try { global.localStorage.setItem(KEY, JSON.stringify(cards)); } catch (e) {}
  }

  function fresh() {
    return { box: 0, ease: 2.5, due: 0, reps: 0, lapses: 0,
             streak: 0, seen: false, last: 0, hist: [] };
  }
  function get(id) {
    if (!cards[id]) cards[id] = fresh();
    return cards[id];
  }

  function init(questions) {
    bank = questions || [];
    byId = {};
    bank.forEach(function (q) { byId[q.id] = q; });
    load();
  }

  /* Record an answer. quality: true/false (correct).
   * Returns the updated card so the UI can show box movement. */
  function review(id, correct) {
    var c = get(id);
    c.seen = true;
    c.reps += 1;
    c.last = now();
    c.hist.push(correct ? 1 : 0);
    if (c.hist.length > 20) c.hist.shift();

    if (correct) {
      c.streak += 1;
      c.box = Math.min(MASTER_BOX + 1, c.box + 1);
      c.ease = Math.min(3.0, c.ease + 0.06);
    } else {
      c.streak = 0;
      c.lapses += 1;
      c.box = Math.max(0, c.box - 2);   // a miss costs two boxes
      c.ease = Math.max(1.3, c.ease - 0.2);
    }
    var days = BOX_DAYS[Math.min(c.box, 5)] * (c.ease / 2.5);
    c.due = now() + Math.round(days * DAY);
    save();
    return c;
  }

  function isDue(id) {
    var c = cards[id];
    if (!c || !c.seen) return false;
    return c.due <= now();
  }

  // Questions whose review interval has elapsed (the daily review queue).
  function dueQueue() {
    return bank.filter(function (q) { return isDue(q.id); })
               .sort(function (a, b) { return get(a.id).due - get(b.id).due; });
  }

  // New (never-seen) questions, optionally filtered by domain.
  function newQueue(domain) {
    return bank.filter(function (q) {
      return !get(q.id).seen && (!domain || q.domain === domain);
    });
  }

  /* Per-domain statistics.
   * coverage  = fraction of the domain's questions you've attempted
   * retention = average box level (0..1) over attempted questions
   * mastery   = coverage * retention  (you must SEE and RETAIN to score) */
  function domainStats() {
    var out = {};
    [1, 2, 3, 4, 5].forEach(function (d) {
      var qs = bank.filter(function (q) { return q.domain === d; });
      var seen = 0, retSum = 0, mastered = 0;
      qs.forEach(function (q) {
        var c = get(q.id);
        if (c.seen) {
          seen += 1;
          retSum += Math.min(c.box, 5) / 5;
          if (c.box >= MASTER_BOX) mastered += 1;
        }
      });
      var total = qs.length || 1;
      var coverage = seen / total;
      var retention = seen ? retSum / seen : 0;
      out[d] = {
        domain: d, name: DOMAIN_NAME[d], weight: DOMAIN_WEIGHT[d],
        total: qs.length, seen: seen, mastered: mastered,
        coverage: coverage, retention: retention,
        mastery: coverage * retention
      };
    });
    return out;
  }

  /* Per-objective mastery (finer grain, used for the radar/weak-spot finder). */
  function objectiveStats() {
    var map = {};
    bank.forEach(function (q) {
      var k = q.obj;
      if (!map[k]) map[k] = { obj: k, domain: q.domain, total: 0, seen: 0, retSum: 0 };
      map[k].total += 1;
      var c = get(q.id);
      if (c.seen) { map[k].seen += 1; map[k].retSum += Math.min(c.box, 5) / 5; }
    });
    Object.keys(map).forEach(function (k) {
      var m = map[k];
      m.coverage = m.seen / m.total;
      m.retention = m.seen ? m.retSum / m.seen : 0;
      m.mastery = m.coverage * m.retention;
    });
    return map;
  }

  // Weakest objectives first — drives the "Targeted Drill" recommendations.
  function weakObjectives(n) {
    var arr = Object.values(objectiveStats());
    arr.sort(function (a, b) { return a.mastery - b.mastery; });
    return arr.slice(0, n || 5);
  }

  /* Overall exam readiness, weighted by official domain percentages.
   * Combines knowledge mastery with proven exam-sim performance. */
  function readiness(simState) {
    var ds = domainStats();
    var knowledge = 0;
    [1, 2, 3, 4, 5].forEach(function (d) {
      knowledge += ds[d].mastery * DOMAIN_WEIGHT[d];
    });
    var simBest = simState && simState.bestPct ? simState.bestPct / 100 : 0;
    var simPasses = simState && simState.passes ? simState.passes : 0;

    // Readiness = mostly knowledge, boosted by demonstrated sim performance.
    var overall = knowledge * 0.7 + simBest * 0.3;

    // Certification gate — honest "you are ready" criteria.
    var MASTERY_GATE = 0.80;
    var weakDomains = [];
    [1, 2, 3, 4, 5].forEach(function (d) {
      if (ds[d].mastery < MASTERY_GATE) weakDomains.push(ds[d]);
    });
    var ready = weakDomains.length === 0 && simPasses >= 2 && simBest >= 0.83;

    var reasons = [];
    weakDomains.forEach(function (w) {
      reasons.push('Domain ' + w.domain + ' (' + w.name + ') mastery ' +
        Math.round(w.mastery * 100) + '% — need ' + Math.round(MASTERY_GATE * 100) + '%');
    });
    if (simPasses < 2) reasons.push('Pass ' + (2 - simPasses) + ' more full exam simulation(s) at 83%+');
    else if (simBest < 0.83) reasons.push('Score 83%+ on a full exam simulation (best so far ' + Math.round(simBest * 100) + '%)');

    return {
      overall: overall, knowledge: knowledge,
      perDomain: ds, ready: ready, reasons: reasons,
      gate: MASTERY_GATE
    };
  }

  function stats() {
    var seen = 0, mastered = 0, due = dueQueue().length;
    bank.forEach(function (q) {
      var c = get(q.id);
      if (c.seen) seen++;
      if (c.box >= MASTER_BOX) mastered++;
    });
    return { total: bank.length, seen: seen, mastered: mastered, due: due,
             newCount: bank.length - seen };
  }

  function reset() { cards = {}; save(); }

  global.SRS = {
    init: init, review: review, get: get, isDue: isDue,
    dueQueue: dueQueue, newQueue: newQueue,
    domainStats: domainStats, objectiveStats: objectiveStats,
    weakObjectives: weakObjectives, readiness: readiness, stats: stats,
    reset: reset, DOMAIN_NAME: DOMAIN_NAME, DOMAIN_WEIGHT: DOMAIN_WEIGHT,
    MASTER_BOX: MASTER_BOX
  };
})(window);
