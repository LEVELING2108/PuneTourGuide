// Pune Explorer landing page. All motion is CSS (styles.css); this file wires the controls and follows the scroll on the trip section.
(function () {
  'use strict';

  // Opened from a home-screen icon installed from this address before the app moved to
  // app.puneexplorer.dev: go to the app, which offers to install it again from its new address.
  var installed = (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
  if (installed) {
    location.replace('https://app.puneexplorer.dev/?install=1');
    return;
  }

  var root = document.documentElement;
  var each = function (list, fn) { Array.prototype.forEach.call(list, fn); };
  var byId = function (id) { return document.getElementById(id); };
  var reduce = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  var calm = function () { return reduce.matches || root.classList.contains('still'); };
  root.classList.add('js');

  // Pause motion: html.still stops everything that moves. The choice stays on this device.
  // With "reduce motion" set on the phone nothing moves, so the CSS hides the button.
  var motion = byId('motion');
  function setStill(still) {
    var label = still ? 'Play motion' : 'Pause motion';
    root.classList.toggle('still', still);
    motion.setAttribute('aria-label', label);
    motion.title = label;
  }
  var saved = null;
  try { saved = localStorage.getItem('pe_motion'); } catch (e) { /* storage blocked: the button still works */ }
  if (saved === 'off') setStill(true);
  motion.classList.add('on');
  motion.addEventListener('click', function () {
    var still = !root.classList.contains('still');
    setStill(still);
    try { localStorage.setItem('pe_motion', still ? 'off' : 'on'); } catch (e) { /* not saved */ }
  });

  // Content settles in once, when it arrives. The rain stands still while it is off screen.
  if ('IntersectionObserver' in window) {
    var show = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        e.target.classList.add('in');
        show.unobserve(e.target);
      });
    }, { rootMargin: '0px 0px -8% 0px' });
    each(document.querySelectorAll('.reveal'), function (el) { show.observe(el); });
    new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { e.target.classList.toggle('is-off', !e.isIntersecting); });
    }).observe(byId('offline'));
  } else {
    each(document.querySelectorAll('.reveal'), function (el) { el.classList.add('in'); });
  }

  // Light on the glass: glides after the mouse. Only with a real mouse, only while it is over a pane.
  if (window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    each(document.querySelectorAll('.g'), function (pane) {
      var x = 0, y = 0, tx = 0, ty = 0, frame = 0;
      function glide() {
        x += (tx - x) * 0.18;
        y += (ty - y) * 0.18;
        pane.style.setProperty('--mx', x.toFixed(1) + 'px');
        pane.style.setProperty('--my', y.toFixed(1) + 'px');
        frame = Math.abs(tx - x) + Math.abs(ty - y) > 0.5 ? requestAnimationFrame(glide) : 0;
      }
      function aim(e) {
        var box = pane.getBoundingClientRect();
        tx = e.clientX - box.left;
        ty = e.clientY - box.top;
      }
      pane.addEventListener('pointerenter', function (e) { aim(e); x = tx; y = ty; pane.classList.add('lit'); glide(); });
      pane.addEventListener('pointermove', function (e) { aim(e); if (!frame) frame = requestAnimationFrame(glide); });
      pane.addEventListener('pointerleave', function () {
        pane.classList.remove('lit');
        cancelAnimationFrame(frame);
        frame = 0;
        pane.style.removeProperty('--mx');
        pane.style.removeProperty('--my');
      });
    });
  }

  // Plan: the route starts in the order it was added; Optimise redraws it and counts the minutes down.
  var planner = byId('planner');
  var mins = byId('mins');
  var optimise = byId('optimise');
  var counting = 0;
  function count(from, to) {
    cancelAnimationFrame(counting);
    if (calm()) { mins.textContent = to; return; }
    var start = performance.now();
    (function step(now) {
      var t = Math.min(1, Math.max(0, now - start) / 1200);
      mins.textContent = Math.round(from + (to - from) * (1 - Math.pow(1 - t, 3)));
      if (t < 1) counting = requestAnimationFrame(step);
    })(start);
  }
  function setRoute(tangled) {
    planner.classList.toggle('tangled', tangled);
    each(planner.querySelectorAll('.n'), function (n) { n.textContent = n.getAttribute(tangled ? 'data-was' : 'data-best'); });
    byId('mins-text').textContent = tangled ? 'minutes of travel, in the order added' : 'minutes of travel, after Optimise';
    optimise.textContent = tangled ? 'Optimise' : 'Undo';
    optimise.classList.toggle('b', tangled);
  }
  setRoute(true);
  mins.textContent = '131';
  optimise.addEventListener('click', function () {
    var tangled = !planner.classList.contains('tangled');
    setRoute(tangled);
    count(tangled ? 81 : 131, tangled ? 131 : 81);
  });

  // Shows one screenshot of a stack; the CSS crossfades them
  function pick(stack, index) {
    each(stack.children, function (img, i) { img.classList.toggle('on', i === index); });
  }

  // Trip: the step in the middle of the window is the one on the phone; the gold line follows the scroll.
  var steps = byId('steps3');
  var stage = byId('stage');
  var wide = window.matchMedia ? window.matchMedia('(min-width: 961px)') : { matches: false };
  var current = 0, queued = false;
  function follow() {
    queued = false;
    if (!wide.matches) return;
    var middle = window.innerHeight * 0.5;
    var tops = Array.prototype.map.call(steps.children, function (li) { return li.querySelector('h3').getBoundingClientRect().top; });
    var last = tops.length - 1;
    var p = Math.min(1, Math.max(0, (middle - tops[0]) / (tops[last] - tops[0])));
    steps.style.setProperty('--p', p.toFixed(4));
    var now = Math.round(p * last);
    if (now === current) return;
    current = now;
    each(steps.children, function (li, i) {
      li.classList.toggle('on', i === now);
      li.classList.toggle('past', i < now);
    });
    pick(stage, now);
  }
  function queue() { if (!queued) { queued = true; requestAnimationFrame(follow); } }
  window.addEventListener('scroll', queue, { passive: true });
  window.addEventListener('resize', queue);
  follow();

  // Kaach / Deccan / Classic switch: slides the marker, crossfades the phone and changes the paragraph.
  var LOOKS = {
    kaach: 'Kaach means glass: clear panels over photos of Pune, from Shaniwar Wada at dusk to the ghats in the rain. Switch any time in Profile.',
    deccan: 'Deccan uses Paithani plum, haldi gold and Marathi labels, taken from Pune’s wadas and the Sahyadri forts.',
    classic: 'Classic is plain emerald and white, for people who want the map and nothing else. Switch any time in Profile.'
  };
  var looks = document.querySelectorAll('button[data-look]');
  each(looks, function (b, index) {
    b.addEventListener('click', function () {
      each(looks, function (o) { o.setAttribute('aria-pressed', o === b ? 'true' : 'false'); });
      byId('look-switch').style.setProperty('--i', index);
      byId('look-text').textContent = LOOKS[b.getAttribute('data-look')];
      pick(byId('look-screens'), index);
    });
  });

  // Android download: shown once a signed APK is published (the API reads its details from the release)
  fetch('/api/v1/app-config')
    .then(function (res) { return res.ok ? res.json() : null; })
    .then(function (body) {
      var latest = body && body.data && body.data.android && body.data.android.latest;
      if (!latest) return;
      document.getElementById('apk-meta').textContent =
        'Version ' + latest.name + ' · ' + Math.max(1, Math.round(latest.size / 1e6)) + ' MB · Android 7 or newer';
      document.getElementById('apk-sha').textContent = latest.sha256;
      document.getElementById('apk').hidden = false;
    })
    .catch(function () { /* offline: the web app link still works */ });

  // The hero's download starts the file and brings the install steps into view.
  var heroApk = document.querySelector('.apk-dl');
  if (heroApk) heroApk.addEventListener('click', function () {
    var steps = document.getElementById('apk');
    if (steps && !steps.hidden) setTimeout(function () { steps.scrollIntoView({ behavior: calm() ? 'auto' : 'smooth', block: 'center' }); }, 300);
  });

  // Android waitlist: the API is served on this origin under /api (Caddy), so no CORS is involved.
  var form = document.getElementById('waitlist');
  var status = document.getElementById('waitlist-status');
  function say(state, message) {
    status.setAttribute('data-state', state);
    status.textContent = message;
  }
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var submit = form.querySelector('button[type="submit"]');
    submit.disabled = true;
    say('busy', 'Saving…');
    fetch('/api/v1/waitlist', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: form.email.value.trim() })
    })
      .then(function (res) {
        if (res.ok) {
          form.reset();
          say('ok', 'You’re on the list. We’ll email you the Android app link, once.');
        } else if (res.status === 429) {
          say('error', 'Too many tries. Please wait a few minutes and try again.');
        } else if (res.status === 400) {
          say('error', 'That email address doesn’t look right. Please check it.');
        } else {
          say('error', 'Couldn’t save that right now. Please try again later.');
        }
      })
      .catch(function () {
        say('error', 'You seem to be offline. Please try again when you’re connected.');
      })
      .then(function () {
        submit.disabled = false;
      });
  });
})();
