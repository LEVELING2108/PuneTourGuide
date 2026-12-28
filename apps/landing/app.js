// Pune Explorer landing page. All motion is CSS (styles.css); this file wires the controls and stops motion nobody sees.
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

  // Pause motion: the CSS shows every final state under html.still. The choice stays on this device.
  // With "reduce motion" set on the phone nothing moves, so the button stays hidden.
  var moving = document.querySelectorAll('svg .runner');
  function setStill(still) {
    var label = still ? 'Play motion' : 'Pause motion';
    root.classList.toggle('still', still);
    motion.setAttribute('aria-label', label);
    motion.querySelector('span').textContent = label;
    each(moving, function (dot) {
      var svg = dot.ownerSVGElement;
      if (still) svg.pauseAnimations(); else svg.unpauseAnimations();
    });
  }
  var motion = document.getElementById('motion');
  var saved = null;
  try { saved = localStorage.getItem('pe_motion'); } catch (e) { /* storage blocked: the button still works */ }
  if (saved === 'off') setStill(true);
  motion.classList.add('on');
  motion.addEventListener('click', function () {
    var still = !root.classList.contains('still');
    setStill(still);
    try { localStorage.setItem('pe_motion', still ? 'off' : 'on'); } catch (e) { /* not saved */ }
  });

  if ('IntersectionObserver' in window) {
    // Sections off screen stand still, which saves battery on phones
    var pause = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { e.target.classList.toggle('is-off', !e.isIntersecting); });
    }, { rootMargin: '200px 0px' });
    each(document.querySelectorAll('.pane'), function (el) { pause.observe(el); });

    // Cards and phones fade up once, when they arrive
    root.classList.add('js');
    var show = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        e.target.classList.add('in');
        show.unobserve(e.target);
      });
    }, { threshold: 0.15 });
    each(document.querySelectorAll('.reveal'), function (el) { show.observe(el); });
  }

  // Kaach / Deccan / Classic switch: swaps the phone image, its alt text and the paragraph.
  var LOOKS = {
    kaach: { src: '/img/kaach/app-home.webp', alt: 'Home screen in the Kaach theme', text: 'Kaach means glass: clear panels over photos of Pune, from Shaniwar Wada at dusk to the ghats in the rain. Switch any time in Profile.' },
    deccan: { src: '/img/kaach/app-deccan.webp', alt: 'Home screen in the Deccan theme', text: 'Deccan uses Paithani plum, haldi gold and Marathi labels, taken from Pune’s wadas and the Sahyadri forts.' },
    classic: { src: '/img/kaach/app-classic.webp', alt: 'Home screen in the Classic theme', text: 'Classic is plain emerald and white, for people who want the map and nothing else. Switch any time in Profile.' }
  };
  var buttons = document.querySelectorAll('button[data-look]');
  var img = document.getElementById('look-img');
  var text = document.getElementById('look-text');
  each(buttons, function (b) {
    b.addEventListener('click', function () {
      var look = LOOKS[b.getAttribute('data-look')];
      each(buttons, function (o) { o.setAttribute('aria-pressed', o === b ? 'true' : 'false'); });
      img.src = look.src;
      img.alt = look.alt;
      text.textContent = look.text;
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
    if (steps && !steps.hidden) setTimeout(function () { steps.scrollIntoView({ behavior: root.classList.contains('still') ? 'auto' : 'smooth', block: 'center' }); }, 300);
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
