/* ==========================================================================
   LexPrime Legal Group — site behaviour
   Vanilla JS, no dependencies. Every block is defensive: if a node is not
   present the related feature simply does not initialise.
   ========================================================================== */
(function () {
  'use strict';

  /* ---------------------------------------------------------------- config */
  // Values live in assets/js/config.js so the deployment settings stay in one
  // obvious place. Anything missing or invalid falls back to safe defaults.
  var CONFIG_DEFAULTS = {
    email: 'info@lexprimelegal.com',
    phone: '0556413778',
    address: '123 Park Avenue, Suite 500, New York, NY 10017',
    requestTimeout: 12000
  };

  var suppliedConfig = window.LEXPRIME_CONFIG && typeof window.LEXPRIME_CONFIG === 'object'
    ? window.LEXPRIME_CONFIG
    : {};

  function normalizeEndpoint(value) {
    var endpoint = String(value == null ? '' : value).trim();
    if (!endpoint) return '';
    if (endpoint.charAt(0) === '/' || /^https:\/\//i.test(endpoint)) return endpoint;

    if (window.console && typeof console.warn === 'function') {
      console.warn('[LexPrime] formEndpoint must be an https:// URL or a same-origin path ' +
        '(got "' + endpoint + '"). Falling back to email drafts.');
    }
    return '';
  }

  function positiveNumber(value, fallback) {
    var parsed = Number(value);
    return isFinite(parsed) && parsed > 0 ? parsed : fallback;
  }

  var CONFIG = {
    endpoint: normalizeEndpoint(suppliedConfig.formEndpoint),
    email: String(suppliedConfig.fallbackEmail || CONFIG_DEFAULTS.email).trim(),
    phone: String(suppliedConfig.phone || CONFIG_DEFAULTS.phone).replace(/[^\d+]/g, ''),
    address: String(suppliedConfig.address || CONFIG_DEFAULTS.address).trim(),
    requestTimeout: positiveNumber(suppliedConfig.requestTimeout, CONFIG_DEFAULTS.requestTimeout)
  };

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var supportsDialog = typeof HTMLDialogElement !== 'undefined' &&
    typeof HTMLDialogElement.prototype.showModal === 'function';

  /* --------------------------------------------------------------- helpers */
  function $(selector, scope) {
    return (scope || document).querySelector(selector);
  }

  function $$(selector, scope) {
    return Array.prototype.slice.call((scope || document).querySelectorAll(selector));
  }

  function on(target, type, handler, options) {
    if (!target) return;
    target.addEventListener(type, handler, options || false);
  }

  function debounce(fn, wait) {
    var timer;
    return function () {
      var args = arguments;
      var ctx = this;
      clearTimeout(timer);
      timer = setTimeout(function () {
        fn.apply(ctx, args);
      }, wait);
    };
  }

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  var PHONE_RE = /^[+()\d][\d\s().-]{6,}$/;

  function isValidEmail(value) {
    return EMAIL_RE.test(String(value || '').trim());
  }

  function isValidPhone(value) {
    var v = String(value || '').trim();
    return v === '' || PHONE_RE.test(v);
  }

  function isValidDate(value) {
    if (!value) return false;
    var parsed = new Date(value + 'T00:00:00');
    if (isNaN(parsed.getTime())) return false;
    var today = new Date();
    today.setHours(0, 0, 0, 0);
    return parsed >= today;
  }

  function isSunday(value) {
    var parsed = new Date(value + 'T00:00:00');
    return !isNaN(parsed.getTime()) && parsed.getDay() === 0;
  }

  function formatDate(value) {
    if (!value) return '';
    var d = new Date(value + 'T00:00:00');
    if (isNaN(d.getTime())) return value;
    try {
      return d.toLocaleDateString('en-US', {
        weekday: 'long', month: 'long', day: 'numeric', year: 'numeric'
      });
    } catch (e) {
      return value;
    }
  }

  function todayISO() {
    var d = new Date();
    var pad = function (n) { return String(n).padStart(2, '0'); };
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }

  /* ----------------------------------------------------------------- toast */
  var toastRegion = $('#toastRegion');
  var toastsInTopLayer = !!(toastRegion && typeof toastRegion.showPopover === 'function');

  function openToastLayer() {
    if (!toastsInTopLayer) return;
    try {
      if (!toastRegion.matches(':popover-open')) toastRegion.showPopover();
    } catch (e) { /* popover unsupported at runtime — fall back silently */ }
  }

  function closeToastLayerIfEmpty() {
    if (!toastsInTopLayer || !toastRegion || toastRegion.children.length) return;
    try {
      if (toastRegion.matches(':popover-open')) toastRegion.hidePopover();
    } catch (e) { /* ignore */ }
  }

  function toast(message, type, timeout) {
    if (!toastRegion || !message) return;

    // Without the top layer a toast would sit behind an open modal, where the
    // dialog already shows its own inline confirmation or error.
    if (!toastsInTopLayer && document.querySelector('dialog[open]')) return;

    openToastLayer();

    var el = document.createElement('div');
    el.className = 'toast' + (type === 'error' ? ' toast--error' : '');
    el.setAttribute('role', type === 'error' ? 'alert' : 'status');

    var icon = type === 'error' ? 'i-alert' : 'i-check-circle';
    el.innerHTML =
      '<svg class="icon" aria-hidden="true"><use href="#' + icon + '"></use></svg>' +
      '<span>' + escapeHtml(message) + '</span>';

    toastRegion.appendChild(el);

    while (toastRegion.children.length > 3) {
      toastRegion.removeChild(toastRegion.firstElementChild);
    }

    var life = timeout || 6000;
    setTimeout(function () {
      el.classList.add('is-leaving');
      setTimeout(function () {
        if (el.parentNode) el.parentNode.removeChild(el);
        closeToastLayerIfEmpty();
      }, 260);
    }, life);
  }

  /* ----------------------------------------------------------------- theme */
  var themeToggle = $('#themeToggle');
  var themeMeta = $('meta[name="theme-color"]');

  function currentTheme() {
    return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
  }

  function paintTheme(theme) {
    document.documentElement.dataset.theme = theme;
    if (themeToggle) {
      var next = theme === 'dark' ? 'light' : 'dark';
      themeToggle.setAttribute('aria-label', 'Switch to ' + next + ' theme');
      themeToggle.setAttribute('aria-pressed', theme === 'dark' ? 'true' : 'false');
    }
    if (themeMeta) {
      themeMeta.setAttribute('content', theme === 'dark' ? '#08131d' : '#0c2133');
    }
  }

  paintTheme(currentTheme());

  on(themeToggle, 'click', function () {
    var next = currentTheme() === 'dark' ? 'light' : 'dark';
    paintTheme(next);
    try {
      localStorage.setItem('lexprime-theme', next);
    } catch (e) { /* storage may be unavailable — theme still applies */ }
  });

  var systemTheme = window.matchMedia('(prefers-color-scheme: dark)');
  on(systemTheme, 'change', function (event) {
    var stored = null;
    try {
      stored = localStorage.getItem('lexprime-theme');
    } catch (e) { /* ignore */ }
    if (stored !== 'dark' && stored !== 'light') {
      paintTheme(event.matches ? 'dark' : 'light');
    }
  });

  /* ------------------------------------------------------- dialogs helpers */
  var openDialogs = [];

  function syncBodyLock() {
    document.body.classList.toggle('is-locked', openDialogs.length > 0);
  }

  function openDialog(dialog) {
    if (!dialog) return;
    if (dialog.open) return;

    if (supportsDialog) {
      dialog.showModal();
    } else {
      dialog.setAttribute('open', '');
    }
    openDialogs.push(dialog);
    syncBodyLock();
  }

  function closeDialog(dialog) {
    if (!dialog || !dialog.open) return;
    if (supportsDialog && typeof dialog.close === 'function') {
      dialog.close();
    } else {
      dialog.removeAttribute('open');
      handleDialogClosed(dialog);
    }
  }

  function handleDialogClosed(dialog) {
    openDialogs = openDialogs.filter(function (item) { return item !== dialog; });
    syncBodyLock();
    if (dialog === mobileNav && menuToggle) {
      menuToggle.setAttribute('aria-expanded', 'false');
    }
  }

  // Close when clicking the backdrop (outside the dialog box).
  $$('dialog').forEach(function (dialog) {
    on(dialog, 'click', function (event) {
      if (event.target !== dialog) return;
      var rect = dialog.getBoundingClientRect();
      var outside = event.clientX < rect.left || event.clientX > rect.right ||
        event.clientY < rect.top || event.clientY > rect.bottom;
      if (outside) closeDialog(dialog);
    });
    on(dialog, 'close', function () { handleDialogClosed(dialog); });
  });

  /* ---------------------------------------------------------------- header */
  var header = $('#siteHeader');
  var progress = $('#scrollProgress');
  var backTop = $('#backTop');
  var scrollQueued = false;

  function onScrollFrame() {
    var y = window.pageYOffset || document.documentElement.scrollTop;
    var docHeight = document.documentElement.scrollHeight - window.innerHeight;

    if (header) header.classList.toggle('is-scrolled', y > 8);

    if (progress) {
      var ratio = docHeight > 0 ? Math.min(1, Math.max(0, y / docHeight)) : 0;
      progress.style.transform = 'scaleX(' + ratio + ')';
    }

    if (backTop) backTop.classList.toggle('is-visible', y > 480);
    scrollQueued = false;
  }

  on(window, 'scroll', function () {
    if (!scrollQueued) {
      scrollQueued = true;
      window.requestAnimationFrame(onScrollFrame);
    }
  }, { passive: true });

  onScrollFrame();

  on(backTop, 'click', function () {
    window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
    var firstNav = $('.nav__link');
    if (firstNav) firstNav.focus({ preventScroll: true });
  });

  /* ------------------------------------------------------------ mobile nav */
  var menuToggle = $('#menuToggle');
  var mobileNav = $('#mobileNav');

  function openNav() {
    if (!mobileNav) return;
    openDialog(mobileNav);
    if (menuToggle) menuToggle.setAttribute('aria-expanded', 'true');
    var body = $('.nav-dialog__links a', mobileNav);
    if (body) setTimeout(function () { body.focus({ preventScroll: true }); }, 60);
  }

  on(menuToggle, 'click', function () {
    if (!mobileNav) return;
    if (mobileNav.open) {
      closeDialog(mobileNav);
    } else {
      openNav();
    }
  });

  on($('[data-nav-close]', mobileNav), 'click', function () {
    closeDialog(mobileNav);
  });

  $$('[data-nav-link]', mobileNav).forEach(function (link) {
    on(link, 'click', function (event) {
      var href = link.getAttribute('href');
      closeDialog(mobileNav);
      if (href && href.charAt(0) === '#') {
        event.preventDefault();
        var target = document.getElementById(href.slice(1));
        if (target) {
          setTimeout(function () {
            target.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
            try {
              if (history.replaceState) history.replaceState(null, '', href);
            } catch (e) { /* non-fatal */ }
            target.setAttribute('tabindex', '-1');
            target.focus({ preventScroll: true });
          }, 40);
        }
      }
    });
  });

  /* --------------------------------------------------------- scroll spy/nav */
  var navLinks = $$('.nav__link');
  var drawerLinks = $$('.nav-dialog__links a');
  var sections = ['home', 'about', 'practice-areas', 'attorneys', 'testimonials', 'contact']
    .map(function (id) { return document.getElementById(id); })
    .filter(Boolean);

  function setActiveSection(id) {
    navLinks.concat(drawerLinks).forEach(function (link) {
      var href = link.getAttribute('href') || '';
      if (href === '#' + id) {
        link.setAttribute('aria-current', 'true');
      } else {
        link.removeAttribute('aria-current');
      }
    });
  }

  if ('IntersectionObserver' in window && sections.length) {
    var spy = new IntersectionObserver(function (entries) {
      var visible = entries
        .filter(function (entry) { return entry.isIntersecting; })
        .sort(function (a, b) { return b.intersectionRatio - a.intersectionRatio; });
      if (visible.length) setActiveSection(visible[0].target.id);
    }, { rootMargin: '-45% 0px -50% 0px', threshold: [0, 0.2, 0.5, 1] });

    sections.forEach(function (section) { spy.observe(section); });
  }

  /* --------------------------------------------------------- reveal on scroll */
  var revealItems = $$('.reveal');
  if (revealItems.length && 'IntersectionObserver' in window) {
    document.documentElement.classList.add('js-reveal');

    var sawRevealEntry = false;

    var revealObserver = new IntersectionObserver(function (entries) {
      sawRevealEntry = true;
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          revealObserver.unobserve(entry.target);
        }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });

    revealItems.forEach(function (item) { revealObserver.observe(item); });

    // Safety net: if the observer never reports (polyfill missing, odd
    // rendering mode) show everything rather than leave the page blank.
    setTimeout(function () {
      if (sawRevealEntry) return;
      revealItems.forEach(function (item) { item.classList.add('is-visible'); });
    }, 2500);
  }

  /* -------------------------------------------------------------- counters */
  var statValues = $$('.stat__value[data-count]');

  function animateCount(el) {
    var target = parseInt(el.getAttribute('data-count'), 10);
    var suffix = el.getAttribute('data-suffix') || '';
    if (isNaN(target)) return;

    if (reduceMotion) {
      el.textContent = target + suffix;
      return;
    }

    var duration = 1300;
    var start = null;

    function tick(now) {
      if (start === null) start = now;
      var progressValue = Math.min(1, (now - start) / duration);
      var eased = 1 - Math.pow(1 - progressValue, 3);
      el.textContent = Math.round(target * eased) + suffix;
      if (progressValue < 1) window.requestAnimationFrame(tick);
    }

    window.requestAnimationFrame(tick);
  }

  if (statValues.length && 'IntersectionObserver' in window) {
    var countObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          animateCount(entry.target);
          countObserver.unobserve(entry.target);
        }
      });
    }, { threshold: 0.6 });

    statValues.forEach(function (el) { countObserver.observe(el); });
  }

  /* --------------------------------------------------------- practice filter */
  var filterButtons = $$('[data-filter]');
  var practiceCards = $$('.practice-card');
  var filterStatus = $('#filterStatus');

  function applyFilter(filter) {
    var shown = 0;

    practiceCards.forEach(function (card) {
      var match = filter === 'all' || card.getAttribute('data-category') === filter;
      card.hidden = !match;
      if (match) {
        shown += 1;
        card.classList.add('is-visible');
      }
    });

    filterButtons.forEach(function (button) {
      button.setAttribute('aria-pressed', button.getAttribute('data-filter') === filter ? 'true' : 'false');
    });

    if (filterStatus) {
      var label = filter === 'all' ? 'all practice areas' :
        (filter === 'business' ? 'business and property' :
          filter === 'family' ? 'family and estate' : 'litigation and defense');
      filterStatus.textContent = 'Showing ' + shown + ' practice area' + (shown === 1 ? '' : 's') +
        ' for ' + label + '.';
    }
  }

  filterButtons.forEach(function (button) {
    on(button, 'click', function () {
      applyFilter(button.getAttribute('data-filter') || 'all');
    });
  });

  /* ------------------------------------------------------------ carousel */
  var carousel = $('#testimonialCarousel');
  var track = $('#testimonialTrack');

  if (carousel && track) {
    var slides = $$('.testimonial', track);
    var dotsWrap = $('#testimonialDots');
    var prevBtn = $('#prevTestimonial');
    var nextBtn = $('#nextTestimonial');
    var index = 0;
    var autoTimer = null;
    var hovering = false;
    var focusWithin = false;

    var dots = slides.map(function (slide, i) {
      if (!dotsWrap) return null;
      var dot = document.createElement('button');
      dot.type = 'button';
      dot.className = 'carousel__dot';
      dot.setAttribute('aria-label', 'Show testimonial ' + (i + 1) + ' of ' + slides.length);
      dot.addEventListener('click', function () {
        goTo(i, true);
        restartAuto();
      });
      dotsWrap.appendChild(dot);
      return dot;
    });

    function goTo(nextIndex, userInitiated) {
      if (!slides.length) return;
      index = (nextIndex + slides.length) % slides.length;
      track.style.transform = 'translateX(' + (-index * 100) + '%)';

      slides.forEach(function (slide, i) {
        var isCurrent = i === index;
        slide.setAttribute('aria-hidden', isCurrent ? 'false' : 'true');
      });

      dots.forEach(function (dot, i) {
        if (!dot) return;
        if (i === index) {
          dot.setAttribute('aria-current', 'true');
        } else {
          dot.removeAttribute('aria-current');
        }
      });

      if (userInitiated && 'speak' in window) { /* reserved for future a11y hooks */ }
    }

    function next() { goTo(index + 1, true); }
    function prev() { goTo(index - 1, true); }

    function stopAuto() {
      if (autoTimer) {
        clearInterval(autoTimer);
        autoTimer = null;
      }
    }

    function restartAuto() {
      stopAuto();
      if (reduceMotion || hovering || focusWithin || document.hidden) return;
      autoTimer = setInterval(function () { goTo(index + 1, false); }, 7000);
    }

    on(prevBtn, 'click', function () { prev(); restartAuto(); });
    on(nextBtn, 'click', function () { next(); restartAuto(); });

    on(carousel, 'mouseenter', function () { hovering = true; stopAuto(); });
    on(carousel, 'mouseleave', function () { hovering = false; restartAuto(); });
    on(carousel, 'focusin', function () { focusWithin = true; stopAuto(); });
    on(carousel, 'focusout', function (event) {
      if (!carousel.contains(event.relatedTarget)) {
        focusWithin = false;
        restartAuto();
      }
    });
    on(document, 'visibilitychange', function () {
      if (document.hidden) {
        stopAuto();
      } else {
        restartAuto();
      }
    });

    on(carousel, 'keydown', function (event) {
      if (event.key === 'ArrowLeft') { prev(); restartAuto(); }
      if (event.key === 'ArrowRight') { next(); restartAuto(); }
    });

    // Touch / pointer swipe
    var startX = null;
    var startY = null;
    on(track, 'pointerdown', function (event) {
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      startX = event.clientX;
      startY = event.clientY;
    });
    on(track, 'pointerup', function (event) {
      if (startX === null) return;
      var dx = event.clientX - startX;
      var dy = event.clientY - startY;
      startX = null;
      startY = null;
      if (Math.abs(dx) < 40 || Math.abs(dx) < Math.abs(dy)) return;
      if (dx < 0) next(); else prev();
      restartAuto();
    });
    on(track, 'pointercancel', function () { startX = null; startY = null; });

    goTo(0, false);
    restartAuto();
  }

  /* --------------------------------------------------------- detail dialog */
  var detailDialog = $('#detailDialog');
  var detailTitle = $('#detailTitle');
  var detailEyebrow = $('#detailEyebrow');
  var detailBody = $('#detailBody');
  var detailMedia = $('#detailMedia');
  var detailImage = $('#detailImage');
  var detailBook = $('#detailBook');

  var DETAILS = {
    'stat-years': {
      eyebrow: 'Firm milestone',
      title: '15+ years of excellence',
      image: 'assets/img/office-hero.jpg',
      imageAlt: 'The LexPrime conference room in Manhattan.',
      html:
        '<p>Since our founding in 2005, LexPrime Legal Group has established itself as a premier law firm in New York City. Over these 15+ years we have:</p>' +
        '<ul>' +
        '<li>Represented more than 5,000 clients</li>' +
        '<li>Expanded from a single office to three locations across New York</li>' +
        '<li>Grown our team from 3 to 25 legal professionals</li>' +
        '<li>Developed specialist expertise across six practice areas</li>' +
        '<li>Maintained an A+ rating with the Better Business Bureau</li>' +
        '</ul>' +
        '<p>That longevity reflects a commitment to client outcomes and a willingness to adapt as the law — and our clients\u2019 industries — evolve.</p>'
    },
    'stat-cases': {
      eyebrow: 'Case volume',
      title: '500+ cases handled annually',
      html:
        '<p>We manage a portfolio of more than 500 matters each year, which keeps our teams current on precedent while giving clients the benefit of pattern recognition across similar disputes.</p>' +
        '<p><strong>Annual case distribution</strong></p>' +
        '<ul>' +
        '<li>Corporate law: 120+ matters</li>' +
        '<li>Family law: 150+ matters</li>' +
        '<li>Real estate: 100+ matters</li>' +
        '<li>Criminal defense: 80+ matters</li>' +
        '<li>Personal injury: 40+ matters</li>' +
        '<li>Estate planning: 30+ matters</li>' +
        '</ul>' +
        '<p>Volume is never the goal on its own — but it is why we can usually tell a client early, and honestly, how a matter is likely to unfold.</p>'
    },
    'stat-satisfaction': {
      eyebrow: 'Client feedback',
      title: '98% client satisfaction',
      html:
        '<p>Our satisfaction score is measured after every closed matter, not cherry-picked from favourable reviews.</p>' +
        '<p><strong>What clients tell us</strong></p>' +
        '<ul>' +
        '<li>95% would recommend the firm to someone else</li>' +
        '<li>97% rated our communication excellent or very good</li>' +
        '<li>96% were satisfied with the outcome of their matter</li>' +
        '<li>94% felt their attorney genuinely understood their situation</li>' +
        '</ul>' +
        '<p>We earn those numbers through personal attention, clear communication and strategy tailored to each client\u2019s circumstances.</p>'
    },
    'stat-trials': {
      eyebrow: 'Litigation record',
      title: '50+ successful trials',
      html:
        '<p>Our litigators have secured favourable verdicts in complex disputes across state and federal courts.</p>' +
        '<p><strong>Selected results</strong></p>' +
        '<ul>' +
        '<li>$15M verdict in a corporate fraud case</li>' +
        '<li>Acquittal in a high-profile criminal defense matter</li>' +
        '<li>Successful defense of a Fortune 500 company in a landmark IP dispute</li>' +
        '<li>Precedent-setting rulings in family law and real estate matters</li>' +
        '</ul>' +
        '<p>Our trial success rate of 92% exceeds the national average. Prior results do not guarantee a similar outcome.</p>'
    },
    'practice-family': {
      eyebrow: 'Practice area',
      title: 'Family Law',
      image: 'assets/img/office-detail.jpg',
      imageAlt: 'Brass scales of justice in the LexPrime library.',
      bookingArea: 'Family law',
      html:
        '<p>Compassionate, strategic guidance through life\u2019s most difficult transitions. Family matters are emotionally charged; they need both legal precision and personal sensitivity.</p>' +
        '<p><strong>Services include</strong></p>' +
        '<ul>' +
        '<li>Divorce and legal separation</li>' +
        '<li>Child custody and visitation</li>' +
        '<li>Child and spousal support</li>' +
        '<li>Prenuptial and postnuptial agreements</li>' +
        '<li>Adoption and guardianship</li>' +
        '<li>Domestic violence protection</li>' +
        '<li>Property division</li>' +
        '</ul>' +
        '<p>We combine firm advocacy where it is needed with mediation and collaborative techniques where they will get a better result for the family.</p>'
    },
    'practice-corporate': {
      eyebrow: 'Practice area',
      title: 'Corporate Law',
      image: 'assets/img/office-hero.jpg',
      imageAlt: 'The LexPrime boardroom.',
      bookingArea: 'Corporate law',
      html:
        '<p>Legal counsel for companies at every stage, from first funding round to exit. We act as a long-term partner rather than a vendor of documents.</p>' +
        '<p><strong>Services include</strong></p>' +
        '<ul>' +
        '<li>Formation, structuring and governance</li>' +
        '<li>Commercial contracts and negotiation</li>' +
        '<li>Mergers, acquisitions and financings</li>' +
        '<li>Intellectual property protection</li>' +
        '<li>Compliance and employment matters</li>' +
        '<li>Commercial litigation</li>' +
        '</ul>' +
        '<p>We aim to surface legal risk before it becomes a commercial problem — and to make the cost of doing so predictable.</p>'
    },
    'practice-real-estate': {
      eyebrow: 'Practice area',
      title: 'Real Estate Law',
      image: 'assets/img/office-detail.jpg',
      imageAlt: 'Detail of the LexPrime law library.',
      bookingArea: 'Real estate',
      html:
        '<p>The New York property market rewards specialist knowledge. Our team handles both residential and commercial matters from contract to closing.</p>' +
        '<p><strong>Services include</strong></p>' +
        '<ul>' +
        '<li>Purchases and sales, residential and commercial</li>' +
        '<li>Leases and lease negotiations</li>' +
        '<li>Zoning and land use approvals</li>' +
        '<li>Development and construction law</li>' +
        '<li>Title examination and insurance</li>' +
        '<li>Financing and mortgage issues</li>' +
        '<li>Landlord–tenant disputes</li>' +
        '</ul>' +
        '<p>We have closed transactions ranging from single apartments to multi-million dollar commercial assets, protecting our clients\u2019 interests at every stage.</p>'
    },
    'practice-criminal': {
      eyebrow: 'Practice area',
      title: 'Criminal Defense',
      image: 'assets/img/office-hero.jpg',
      imageAlt: 'The LexPrime conference room.',
      bookingArea: 'Criminal defense',
      html:
        '<p>A criminal accusation can affect your freedom, your career and your family. We defend rights and futures with the urgency the situation demands.</p>' +
        '<p><strong>Services include</strong></p>' +
        '<ul>' +
        '<li>Felony and misdemeanor defense</li>' +
        '<li>DUI / DWI representation</li>' +
        '<li>Drug offenses</li>' +
        '<li>White-collar crime</li>' +
        '<li>Theft and property offenses</li>' +
        '<li>Assault and violent crime charges</li>' +
        '<li>Appeals and post-conviction relief</li>' +
        '</ul>' +
        '<p>Our approach combines independent investigation, strategic motion practice and skilled negotiation. When trial is the right answer, we are ready for it.</p>'
    },
    'practice-personal-injury': {
      eyebrow: 'Practice area',
      title: 'Personal Injury',
      image: 'assets/img/office-detail.jpg',
      imageAlt: 'Brass scales on a desk in the firm\u2019s library.',
      bookingArea: 'Personal injury',
      html:
        '<p>Injury claims are won on evidence and preparation. We protect clients from being pressured into a quick, inadequate settlement.</p>' +
        '<p><strong>Services include</strong></p>' +
        '<ul>' +
        '<li>Auto and truck accidents</li>' +
        '<li>Medical malpractice</li>' +
        '<li>Slip and fall accidents</li>' +
        '<li>Workplace injuries</li>' +
        '<li>Product liability</li>' +
        '<li>Wrongful death claims</li>' +
        '<li>Insurance disputes</li>' +
        '</ul>' +
        '<p>Personal injury matters are handled on a contingency basis: you pay nothing unless we recover compensation for you.</p>'
    },
    'practice-estate-planning': {
      eyebrow: 'Practice area',
      title: 'Estate Planning',
      image: 'assets/img/office-hero.jpg',
      imageAlt: 'The LexPrime boardroom.',
      bookingArea: 'Estate planning',
      html:
        '<p>Estate planning is about making your wishes clear while you are able to — and sparing your family unnecessary difficulty later.</p>' +
        '<p><strong>Services include</strong></p>' +
        '<ul>' +
        '<li>Wills and trusts</li>' +
        '<li>Powers of attorney and healthcare directives</li>' +
        '<li>Estate and gift tax planning</li>' +
        '<li>Probate and estate administration</li>' +
        '<li>Special needs planning</li>' +
        '<li>Business succession</li>' +
        '</ul>' +
        '<p>We build plans around your actual family dynamics and finances, then revisit them as circumstances change.</p>'
    },
    'attorney-sarah': {
      eyebrow: 'Managing Partner',
      title: 'Sarah Johnson',
      image: 'assets/img/attorney-sarah.jpg',
      imageAlt: 'Portrait of Sarah Johnson.',
      imageFocus: '50% 20%',
      bookingAttorney: 'Sarah Johnson',
      bookingArea: 'Corporate law',
      html:
        '<p>Sarah Johnson leads the firm with more than 20 years of corporate law experience. She has represented Fortune 500 companies through complex mergers and acquisitions and has been recognised among New York\u2019s top corporate lawyers for five consecutive years.</p>' +
        '<p><strong>Education</strong></p>' +
        '<ul><li>Harvard Law School, J.D., magna cum laude</li><li>Yale University, B.A. in Economics, summa cum laude</li></ul>' +
        '<p><strong>Selected work</strong></p>' +
        '<ul>' +
        '<li>Led the legal team on a $2.5 billion merger between two technology companies</li>' +
        '<li>Defended a Fortune 100 company in a landmark antitrust case</li>' +
        '<li>Named Corporate Lawyer of the Year by the New York Legal Journal (2020)</li>' +
        '<li>Regular speaker at national corporate law conferences</li>' +
        '</ul>' +
        '<p><strong>Bar admissions:</strong> New York, Connecticut, U.S. Supreme Court</p>'
    },
    'attorney-michael': {
      eyebrow: 'Senior Partner',
      title: 'Michael Rodriguez',
      image: 'assets/img/attorney-michael.jpg',
      imageAlt: 'Portrait of Michael Rodriguez.',
      imageFocus: '50% 20%',
      bookingAttorney: 'Michael Rodriguez',
      bookingArea: 'Criminal defense',
      html:
        '<p>Michael Rodriguez defends clients in criminal matters, drawing on eight years as an Assistant District Attorney in New York County. That perspective on how prosecutions are built shapes every defense strategy he runs.</p>' +
        '<p><strong>Education</strong></p>' +
        '<ul><li>Yale Law School, J.D.</li><li>University of Chicago, B.A. in Political Science, with honors</li></ul>' +
        '<p><strong>Selected work</strong></p>' +
        '<ul>' +
        '<li>Acquittal in a high-profile white-collar case carrying a potential 20-year sentence</li>' +
        '<li>Argument before the New York Court of Appeals on search and seizure law</li>' +
        '<li>Named to Super Lawyers for Criminal Defense every year since 2015</li>' +
        '</ul>' +
        '<p><strong>Bar admissions:</strong> New York, New Jersey, U.S. District Courts for the Southern and Eastern Districts of New York</p>'
    },
    'attorney-emily': {
      eyebrow: 'Partner',
      title: 'Emily Owusu',
      image: 'assets/img/attorney-emily.jpg',
      imageAlt: 'Portrait of Emily Owusu.',
      imageFocus: '50% 20%',
      bookingAttorney: 'Emily Owusu',
      bookingArea: 'Family law',
      html:
        '<p>Emily Owusu focuses on family law, known for a compassionate but strategic approach. A certified mediator, she often helps clients resolve disputes without court where that serves the family better.</p>' +
        '<p><strong>Education</strong></p>' +
        '<ul><li>Stanford Law School, J.D.</li><li>University of California, Berkeley, B.A. in Psychology, magna cum laude</li></ul>' +
        '<p><strong>Selected work</strong></p>' +
        '<ul>' +
        '<li>Negotiated complex custody arrangements in high-conflict divorces</li>' +
        '<li>Secured favourable property division in matters involving substantial assets</li>' +
        '<li>Named a Rising Star in Family Law by New York Magazine (2018–2021)</li>' +
        '<li>Certified Family Law Specialist, New York State Bar Association</li>' +
        '</ul>' +
        '<p><strong>Bar admissions:</strong> New York, California</p>'
    },
    'attorney-david': {
      eyebrow: 'Partner',
      title: 'David Thompson',
      image: 'assets/img/attorney-david.jpg',
      imageAlt: 'Portrait of David Thompson.',
      imageFocus: '50% 20%',
      bookingAttorney: 'David Thompson',
      bookingArea: 'Real estate',
      html:
        '<p>David Thompson leads the real estate practice, with a background in urban planning that informs his work on development, zoning and land use.</p>' +
        '<p><strong>Education</strong></p>' +
        '<ul><li>Columbia Law School, J.D., Harlan Fiske Stone Scholar</li><li>New York University, B.S. in Urban Planning, with distinction</li></ul>' +
        '<p><strong>Selected work</strong></p>' +
        '<ul>' +
        '<li>Closed over $500 million in commercial real estate transactions in five years</li>' +
        '<li>Obtained zoning variances for major development projects</li>' +
        '<li>Named among New York\u2019s Top Real Estate Attorneys by Real Estate Weekly (2019–2022)</li>' +
        '<li>Adjunct Professor of Real Estate Law at Fordham University School of Law</li>' +
        '</ul>' +
        '<p><strong>Bar admissions:</strong> New York, U.S. District Court for the Southern District of New York</p>'
    }
  };

  function openDetail(key) {
    var data = DETAILS[key];
    if (!data || !detailDialog) return;

    if (detailTitle) detailTitle.textContent = data.title;
    if (detailEyebrow) detailEyebrow.textContent = data.eyebrow || 'Details';
    if (detailBody) detailBody.innerHTML = data.html || '';

    if (detailMedia && detailImage) {
      if (data.image) {
        detailImage.src = data.image;
        detailImage.alt = data.imageAlt || '';
        detailImage.style.objectPosition = data.imageFocus || '50% 50%';
        detailMedia.hidden = false;
      } else {
        detailMedia.hidden = true;
        detailImage.removeAttribute('src');
        detailImage.alt = '';
      }
    }

    if (detailBook) {
      detailBook.dataset.area = data.bookingArea || '';
      detailBook.dataset.attorney = data.bookingAttorney || '';
    }

    var body = $('.dialog__body', detailDialog);
    if (body) body.scrollTop = 0;

    openDialog(detailDialog);
  }

  // One delegated handler covers stats, practice cards and footer links.
  on(document, 'click', function (event) {
    var trigger = event.target.closest('[data-detail]');
    if (!trigger) return;
    if (trigger.hasAttribute('data-dialog-close')) return;
    if (trigger.tagName === 'A') event.preventDefault();
    openDetail(trigger.getAttribute('data-detail'));
  });

  $$('[data-dialog-close]').forEach(function (button) {
    on(button, 'click', function () {
      closeDialog(button.closest('dialog'));
    });
  });

  /* -------------------------------------------------------------- booking */
  var bookingDialog = $('#bookingDialog');
  var bookingForm = $('#bookingForm');
  var bookingStepper = $('#bookingStepper');
  var bookingBack = $('#bookingBack');
  var bookingNext = $('#bookingNext');
  var bookingSubmit = $('#bookingSubmit');
  var bookingError = $('#bookingError');
  var bookingSuccess = $('#bookingSuccess');
  var bookingSummary = $('#bookingSummary');
  var bookingIcs = $('#bookingIcs');
  var lastBooking = null;
  var step = 1;
  var totalSteps = 3;

  function bookingField(id) { return document.getElementById(id); }

  function setFieldState(input, errorEl, message) {
    if (errorEl) {
      if (message) {
        errorEl.textContent = message;
        errorEl.classList.add('is-visible');
      } else {
        errorEl.classList.remove('is-visible');
      }
    }
    if (input) {
      if (message) {
        input.setAttribute('aria-invalid', 'true');
      } else {
        input.removeAttribute('aria-invalid');
      }
    }
    return !message;
  }

  function validateBookingStep(targetStep) {
    var ok = true;
    var firstInvalid = null;

    if (targetStep === 1) {
      var area = bookingField('booking-area');
      var areaValid = !!(area && area.value);
      setFieldState(area, bookingField('bookingAreaError'), areaValid ? '' : 'Please choose a practice area.');
      if (!areaValid) { ok = false; firstInvalid = firstInvalid || area; }
    }

    if (targetStep === 2) {
      var date = bookingField('booking-date');
      var dateMessage = '';
      if (!date || !date.value) {
        dateMessage = 'Please choose a date for your consultation.';
      } else if (!isValidDate(date.value)) {
        dateMessage = 'Please choose today or a future date.';
      } else if (isSunday(date.value)) {
        dateMessage = 'Our office is closed on Sundays — please choose another day.';
      }
      setFieldState(date, bookingField('bookingDateError'), dateMessage);
      if (dateMessage) { ok = false; firstInvalid = firstInvalid || date; }

      var timeChecked = bookingForm ? bookingForm.querySelector('input[name="time"]:checked') : null;
      var timeError = bookingField('bookingTimeError');
      if (!timeChecked) {
        setFieldState(null, timeError, 'Please choose a preferred time.');
        if (!firstInvalid && bookingForm) {
          firstInvalid = bookingForm.querySelector('input[name="time"]');
        }
        ok = false;
      } else {
        setFieldState(null, timeError, '');
      }
    }

    if (targetStep === 3) {
      var name = bookingField('booking-name');
      var email = bookingField('booking-email');
      var phone = bookingField('booking-phone');
      var consent = bookingField('booking-consent');

      var nameValid = !!(name && name.value.trim().length >= 2);
      setFieldState(name, bookingField('bookingNameError'), nameValid ? '' : 'Please enter your full name.');
      if (!nameValid) { ok = false; firstInvalid = firstInvalid || name; }

      var emailValid = !!(email && isValidEmail(email.value));
      setFieldState(email, bookingField('bookingEmailError'), emailValid ? '' : 'Please enter a valid email address.');
      if (!emailValid) { ok = false; firstInvalid = firstInvalid || email; }

      var phoneValid = !!(phone && phone.value.trim() && isValidPhone(phone.value));
      setFieldState(phone, bookingField('bookingPhoneError'), phoneValid ? '' : 'Please enter a phone number we can reach you on.');
      if (!phoneValid) { ok = false; firstInvalid = firstInvalid || phone; }

      var consentValid = !!(consent && consent.checked);
      setFieldState(consent, bookingField('bookingConsentError'), consentValid ? '' : 'Please confirm you understand this before sending.');
      if (!consentValid) { ok = false; firstInvalid = firstInvalid || consent; }
    }

    if (!ok && firstInvalid) {
      setTimeout(function () { firstInvalid.focus({ preventScroll: false }); }, 20);
    }

    return ok;
  }

  function paintStep() {
    if (!bookingForm) return;

    $$('.step', bookingForm).forEach(function (panel) {
      var panelStep = parseInt(panel.getAttribute('data-step'), 10);
      panel.hidden = panelStep !== step;
    });

    if (bookingStepper) {
      $$('.stepper__item', bookingStepper).forEach(function (item) {
        var itemStep = parseInt(item.getAttribute('data-step-indicator'), 10);
        var state = itemStep === step ? 'current' : (itemStep < step ? 'done' : '');
        if (state) {
          item.setAttribute('data-state', state);
        } else {
          item.removeAttribute('data-state');
        }
        if (itemStep === step) {
          item.setAttribute('aria-current', 'step');
        } else {
          item.removeAttribute('aria-current');
        }
        var num = $('.stepper__num', item);
        if (num) num.textContent = itemStep < step ? '\u2713' : String(itemStep);
      });
    }

    if (bookingBack) bookingBack.hidden = step === 1;
    if (bookingNext) bookingNext.hidden = step === totalSteps;
    if (bookingSubmit) bookingSubmit.hidden = step !== totalSteps;

    if (bookingError) {
      bookingError.classList.remove('is-visible');
      bookingError.textContent = '';
    }

    var focusTarget = $('.step[data-step="' + step + '"] input:not([type="radio"]), .step[data-step="' + step + '"] select', bookingForm);
    if (focusTarget && dialogIsOpen(bookingDialog)) {
      setTimeout(function () { focusTarget.focus({ preventScroll: true }); }, 40);
    }
  }

  function dialogIsOpen(dialog) {
    return !!(dialog && dialog.open);
  }

  function goToStep(nextStep) {
    step = Math.min(totalSteps, Math.max(1, nextStep));
    paintStep();
  }

  function resetBooking() {
    if (!bookingForm) return;
    bookingForm.reset();
    lastBooking = null;
    goToStep(1);
    if (bookingSuccess) bookingSuccess.hidden = true;
    if (bookingStepper) bookingStepper.hidden = false;
    if (bookingForm) bookingForm.hidden = false;
    if (bookingBack) bookingBack.hidden = true;
    if (bookingSubmit) bookingSubmit.hidden = true;
    if (bookingNext) bookingNext.hidden = false;

    $$('.field__error', bookingForm).forEach(function (el) { el.classList.remove('is-visible'); });
    $$('[aria-invalid]', bookingForm).forEach(function (el) { el.removeAttribute('aria-invalid'); });

    var date = bookingField('booking-date');
    if (date) {
      date.min = todayISO();
      date.value = '';
    }
  }

  function prefillBooking(area, attorney) {
    var areaSelect = bookingField('booking-area');
    var attorneySelect = bookingField('booking-attorney');

    if (area && areaSelect) {
      var match = Array.prototype.slice.call(areaSelect.options).some(function (option) {
        if (option.value === area) {
          areaSelect.value = area;
          return true;
        }
        return false;
      });
      if (!match) areaSelect.value = '';
    }

    if (attorney && attorneySelect) {
      var exists = Array.prototype.slice.call(attorneySelect.options).some(function (option) {
        return option.value === attorney;
      });
      attorneySelect.value = exists ? attorney : '';
    }
  }

  function openBooking(prefill) {
    if (!bookingDialog) return;
    resetBooking();
    prefillBooking(prefill && prefill.area, prefill && prefill.attorney);
    openDialog(bookingDialog);
    var firstField = bookingField('booking-area');
    if (firstField) setTimeout(function () { firstField.focus({ preventScroll: true }); }, 60);
  }

  on(document, 'click', function (event) {
    var trigger = event.target.closest('[data-book]');
    if (!trigger) return;

    var prefill = {
      area: trigger.getAttribute('data-area') || '',
      attorney: trigger.getAttribute('data-attorney') || ''
    };

    if (mobileNav && mobileNav.open) closeDialog(mobileNav);
    if (detailDialog && detailDialog.open) closeDialog(detailDialog);

    setTimeout(function () { openBooking(prefill); }, mobileNav ? 30 : 0);
  });

  $$('[data-booking-close]').forEach(function (button) {
    on(button, 'click', function () { closeDialog(bookingDialog); });
  });

  on(bookingNext, 'click', function () {
    if (!validateBookingStep(step)) return;
    goToStep(step + 1);
  });

  on(bookingBack, 'click', function () {
    goToStep(step - 1);
  });

  // Clear an error as soon as the user corrects the field.
  if (bookingForm) {
    on(bookingForm, 'input', function (event) {
      var input = event.target;
      if (input.getAttribute('aria-invalid') === 'true') {
        input.removeAttribute('aria-invalid');
        var describedBy = input.getAttribute('aria-describedby');
        if (describedBy) {
          var errorEl = document.getElementById(describedBy);
          if (errorEl && errorEl.classList.contains('field__error')) {
            errorEl.classList.remove('is-visible');
          }
        }
      }

      var legend = input.closest('fieldset');
      if (legend && input.name === 'time') {
        var timeError = bookingField('bookingTimeError');
        if (timeError) timeError.classList.remove('is-visible');
      }
    });

    on(bookingForm, 'change', function (event) {
      var input = event.target;
      if (input.id === 'booking-date' && input.value) {
        var dateError = bookingField('bookingDateError');
        if (isSunday(input.value)) {
          setFieldState(input, dateError, 'Our office is closed on Sundays — please choose another day.');
        } else if (!isValidDate(input.value)) {
          setFieldState(input, dateError, 'Please choose today or a future date.');
        } else {
          setFieldState(input, dateError, '');
        }
      }
    });
  }

  /* ------------------------------------------------------ transport layer */
  function buildMailto(subject, lines) {
    var body = lines.join('\r\n');
    return 'mailto:' + CONFIG.email +
      '?subject=' + encodeURIComponent(subject) +
      '&body=' + encodeURIComponent(body);
  }

  function sendToEndpoint(payload) {
    var controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = null;

    if (controller) {
      timer = setTimeout(function () { controller.abort(); }, CONFIG.requestTimeout);
    }

    return fetch(CONFIG.endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json'
      },
      body: JSON.stringify(payload),
      signal: controller ? controller.signal : undefined
    }).then(function (response) {
      if (timer) clearTimeout(timer);
      if (!response.ok) {
        throw new Error('Request failed with status ' + response.status);
      }
      return { via: 'endpoint' };
    }).catch(function (error) {
      if (timer) clearTimeout(timer);
      throw error;
    });
  }

  function deliver(payload, subject, lines) {
    if (CONFIG.endpoint) {
      return sendToEndpoint(payload);
    }

    // No backend configured: hand the message to the visitor's email client
    // instead of pretending a submission succeeded.
    try {
      window.location.href = buildMailto(subject, lines);
      return Promise.resolve({ via: 'email' });
    } catch (error) {
      return Promise.reject(error);
    }
  }

  function setBusy(button, busy, busyLabel) {
    if (!button) return;
    var label = $('[data-submit-label]', button);

    if (busy) {
      button.setAttribute('aria-busy', 'true');
      button.disabled = true;
      if (label) {
        button.dataset.originalLabel = label.textContent;
        label.textContent = busyLabel || 'Sending…';
      }
    } else {
      button.removeAttribute('aria-busy');
      button.disabled = false;
      if (label && button.dataset.originalLabel) {
        label.textContent = button.dataset.originalLabel;
      }
    }
  }

  function showInlineError(el, message) {
    if (!el) {
      toast(message, 'error');
      return;
    }
    el.textContent = message;
    el.classList.add('is-visible');
  }

  /* ---------------------------------------------------- booking submission */
  if (bookingForm) {
    on(bookingForm, 'submit', function (event) {
      event.preventDefault();

      var allValid = true;
      [1, 2, 3].forEach(function (s) {
        if (!validateBookingStep(s)) {
          if (allValid) goToStep(s);
          allValid = false;
        }
      });

      if (!allValid) {
        if (bookingError) {
          bookingError.textContent = 'Please check the highlighted fields before sending.';
          bookingError.classList.add('is-visible');
        }
        return;
      }

      var data = {
        area: (bookingField('booking-area') || {}).value || '',
        attorney: (bookingField('booking-attorney') || {}).value || 'Any available attorney',
        urgency: (bookingForm.querySelector('input[name="urgency"]:checked') || {}).value || 'Standard',
        date: (bookingField('booking-date') || {}).value || '',
        time: (bookingForm.querySelector('input[name="time"]:checked') || {}).value || '',
        mode: (bookingForm.querySelector('input[name="mode"]:checked') || {}).value || 'In person',
        name: (bookingField('booking-name') || {}).value || '',
        email: (bookingField('booking-email') || {}).value || '',
        phone: (bookingField('booking-phone') || {}).value || '',
        notes: (bookingField('booking-notes') || {}).value || ''
      };

      var lines = [
        'New consultation request',
        '',
        'Practice area: ' + data.area,
        'Preferred attorney: ' + data.attorney,
        'Urgency: ' + data.urgency,
        'Preferred date: ' + formatDate(data.date),
        'Preferred time: ' + data.time,
        'Meeting type: ' + data.mode,
        '',
        'Name: ' + data.name,
        'Email: ' + data.email,
        'Phone: ' + data.phone,
        '',
        'Notes: ' + (data.notes || '—'),
        '',
        'Sent from the LexPrime Legal Group website.'
      ];

      var payload = {
        type: 'consultation',
        ...data,
        submittedAt: new Date().toISOString(),
        page: window.location.href
      };

      setBusy(bookingSubmit, true, 'Sending…');
      if (bookingError) bookingError.classList.remove('is-visible');

      deliver(payload, 'Consultation request — ' + data.name, lines)
        .then(function (result) {
          lastBooking = data;
          paintBookingSuccess(data, result.via);
          toast(result.via === 'email'
            ? 'Your email app should open with the request ready to send.'
            : 'Consultation request sent — we\u2019ll confirm within one business day.');
        })
        .catch(function (error) {
          showInlineError(bookingError,
            'We could not send your request right now. Please try again, or email ' + CONFIG.email + '.');
          if (window.console && console.error) console.error('[LexPrime] booking failed:', error);
          toast('Request not sent — please try again.', 'error');
        })
        .finally(function () {
          setBusy(bookingSubmit, false);
        });
    });
  }

  function paintBookingSuccess(data, via) {
    if (!bookingSuccess || !bookingForm) return;

    bookingForm.hidden = true;
    bookingSuccess.hidden = false;
    if (bookingStepper) bookingStepper.hidden = true;

    var successText = $('#bookingSuccessText');
    if (successText) {
      successText.textContent = via === 'email'
        ? 'Your request has been prepared in your email app. If it did not open, send us the same details at ' + CONFIG.email + ' and we will confirm within one business day.'
        : 'Thank you — a member of our team will confirm your appointment within one business day.';
    }

    var successHeading = $('#bookingSuccessTitle', bookingSuccess);
    if (successHeading) {
      successHeading.textContent = via === 'email' ? 'Request prepared' : 'Request received';
      successHeading.setAttribute('tabindex', '-1');
      setTimeout(function () { successHeading.focus({ preventScroll: true }); }, 60);
    }

    if (bookingSummary) {
      var rows = [
        ['Practice area', data.area],
        ['Attorney', data.attorney],
        ['Date', formatDate(data.date)],
        ['Time', data.time],
        ['Format', data.mode]
      ];

      bookingSummary.innerHTML = rows.map(function (row) {
        return '<div><dt>' + escapeHtml(row[0]) + '</dt><dd>' + escapeHtml(row[1]) + '</dd></div>';
      }).join('');
    }

    if (bookingIcs) bookingIcs.disabled = !data.date || !data.time;
  }

  /* ----------------------------------------------------------- .ics export */
  function parseLocalTime(timeLabel) {
    var match = /^(\d{1,2}):(\d{2})\s*(AM|PM)$/i.exec(String(timeLabel || '').trim());
    if (!match) return null;
    var hours = parseInt(match[1], 10) % 12;
    if (/PM/i.test(match[3])) hours += 12;
    return { hours: hours, minutes: parseInt(match[2], 10) };
  }

  function icsStamp(date) {
    var pad = function (n) { return String(n).padStart(2, '0'); };
    return date.getFullYear() + pad(date.getMonth() + 1) + pad(date.getDate()) + 'T' +
      pad(date.getHours()) + pad(date.getMinutes()) + '00';
  }

  on(bookingIcs, 'click', function () {
    if (!lastBooking || !lastBooking.date || !lastBooking.time) return;

    var start = new Date(lastBooking.date + 'T00:00:00');
    var time = parseLocalTime(lastBooking.time);
    if (isNaN(start.getTime()) || !time) {
      toast('We could not build a calendar file for that date.', 'error');
      return;
    }

    start.setHours(time.hours, time.minutes, 0, 0);
    var end = new Date(start.getTime() + 60 * 60 * 1000);

    var uid = 'lexprime-' + Date.now() + '@lexprimelegal.com';
    var lines = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//LexPrime Legal Group//Consultation//EN',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH',
      'BEGIN:VEVENT',
      'UID:' + uid,
      'DTSTAMP:' + icsStamp(new Date()),
      'DTSTART:' + icsStamp(start),
      'DTEND:' + icsStamp(end),
      'SUMMARY:' + 'LexPrime consultation — ' + lastBooking.area,
      'LOCATION:' + (lastBooking.mode === 'In person' ? CONFIG.address : lastBooking.mode),
      'DESCRIPTION:' + 'Requested consultation with ' + lastBooking.attorney + '. Pending confirmation from the firm.',
      'STATUS:TENTATIVE',
      'END:VEVENT',
      'END:VCALENDAR'
    ];

    try {
      var blob = new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
      var url = URL.createObjectURL(blob);
      var link = document.createElement('a');
      link.href = url;
      link.download = 'lexprime-consultation.ics';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
      toast('Calendar file downloaded.');
    } catch (error) {
      if (window.console && console.error) console.error('[LexPrime] calendar export failed:', error);
      toast('Could not create the calendar file in this browser.', 'error');
    }
  });

  /* -------------------------------------------------------- contact form */
  var contactForm = $('#contactForm');

  if (contactForm) {
    var contactRules = [
      {
        id: 'name', errorId: 'nameError',
        test: function (el) { return el.value.trim().length >= 2; },
        message: 'Please enter your full name.'
      },
      {
        id: 'email', errorId: 'emailError',
        test: function (el) { return isValidEmail(el.value); },
        message: 'Please enter a valid email address.'
      },
      {
        id: 'phone', errorId: 'phoneError',
        test: function (el) { return isValidPhone(el.value) && (el.value.trim() === '' || el.value.trim().length >= 7); },
        message: 'Please enter a phone number we can reach you on.'
      },
      {
        id: 'subject', errorId: 'subjectError',
        test: function (el) { return el.value.trim().length >= 2; },
        message: 'Please enter a subject.'
      },
      {
        id: 'message', errorId: 'messageError',
        test: function (el) { return el.value.trim().length >= 10; },
        message: 'Please add a little more detail (at least 10 characters).'
      },
      {
        id: 'contact-consent', errorId: 'consentError',
        test: function (el) { return el.checked; },
        message: 'Please confirm you understand this before sending.'
      }
    ];

    function validateContact(showErrors) {
      var firstInvalid = null;

      contactRules.forEach(function (rule) {
        var input = document.getElementById(rule.id);
        var error = document.getElementById(rule.errorId);
        if (!input) return;

        var valid = rule.test(input);
        if (!valid && !firstInvalid) firstInvalid = input;

        if (showErrors || !valid) {
          setFieldState(input, error, valid ? '' : rule.message);
        }
      });

      if (firstInvalid) {
        firstInvalid.focus({ preventScroll: false });
        return false;
      }
      return true;
    }

    // Validate individual fields on blur; clear messages while typing.
    $$('input, select, textarea', contactForm).forEach(function (input) {
      on(input, 'blur', function () {
        var rule = contactRules.filter(function (item) { return item.id === input.id; })[0];
        if (!rule) return;
        if (input.value === '' && input.type !== 'checkbox') return;
        var valid = rule.test(input);
        setFieldState(input, document.getElementById(rule.errorId), valid ? '' : rule.message);
      });

      on(input, 'input', function () {
        if (input.getAttribute('aria-invalid') === 'true') {
          var rule = contactRules.filter(function (item) { return item.id === input.id; })[0];
          if (rule && rule.test(input)) {
            setFieldState(input, document.getElementById(rule.errorId), '');
          }
        }
      });

      on(input, 'change', function () {
        if (input.type === 'checkbox' && input.checked) {
          setFieldState(input, document.getElementById('consentError'), '');
        }
      });
    });

    on(contactForm, 'submit', function (event) {
      event.preventDefault();

      if (!validateContact(true)) {
        toast('Please check the highlighted fields.', 'error');
        return;
      }

      var practiceSelect = document.getElementById('practice-area');
      var data = {
        name: document.getElementById('name').value.trim(),
        email: document.getElementById('email').value.trim(),
        phone: document.getElementById('phone').value.trim(),
        subject: document.getElementById('subject').value.trim(),
        practiceArea: practiceSelect ? practiceSelect.value : '',
        message: document.getElementById('message').value.trim(),
        consent: true
      };

      var lines = [
        'Website inquiry',
        '',
        'Name: ' + data.name,
        'Email: ' + data.email,
        'Phone: ' + (data.phone || '—'),
        'Subject: ' + data.subject,
        'Practice area: ' + (data.practiceArea || 'Not specified'),
        '',
        data.message,
        '',
        'Sent from the LexPrime Legal Group website.'
      ];

      var payload = {
        type: 'inquiry',
        ...data,
        submittedAt: new Date().toISOString(),
        page: window.location.href
      };

      var submit = $('#contactSubmit');
      setBusy(submit, true, 'Sending…');

      deliver(payload, 'Website inquiry — ' + data.subject, lines)
        .then(function (result) {
          var card = contactForm.parentNode;
          var panel = document.createElement('div');
          panel.className = 'booking-success';

          var delivered = result.via !== 'email';
          panel.innerHTML =
            '<div class="success-mark"><svg class="icon" aria-hidden="true"><use href="#i-check"/></svg></div>' +
            '<h3>' + (delivered ? 'Message sent' : 'Message prepared') + '</h3>' +
            '<p>' + (result.via === 'email'
              ? 'Your email app should open with the message ready to send. If it did not open, email us directly at ' + escapeHtml(CONFIG.email) + '.'
              : 'Thank you — we\u2019ve received your inquiry and will reply within one business day.') +
            '</p>' +
            '<div style="display:flex;gap:.6rem;flex-wrap:wrap;justify-content:center">' +
            '<button class="btn btn--ghost" type="button" data-contact-reset>Send another</button>' +
            '<a class="btn btn--primary" href="tel:' + CONFIG.phone + '">Call the office</a>' +
            '</div>';

          contactForm.hidden = true;
          var formNote = document.getElementById('contactFormNote');
          if (formNote) formNote.hidden = true;
          card.insertBefore(panel, contactForm);
          panel.setAttribute('tabindex', '-1');
          panel.focus({ preventScroll: true });

          var resetButton = $('[data-contact-reset]', panel);
          on(resetButton, 'click', function () {
            panel.remove();
            contactForm.hidden = false;
            var note = document.getElementById('contactFormNote');
            if (note) note.hidden = false;
            contactForm.reset();
            $$('.field__error', contactForm).forEach(function (el) { el.classList.remove('is-visible'); });
            var name = document.getElementById('name');
            if (name) name.focus();
          });

          toast(result.via === 'email'
            ? 'Your email app should open with the inquiry ready to send.'
            : 'Inquiry sent — we\u2019ll reply within one business day.');
        })
        .catch(function (error) {
          if (window.console && console.error) console.error('[LexPrime] inquiry failed:', error);
          var card = contactForm.parentNode;
          var alert = $('.contact-form-error', card);
          if (!alert) {
            alert = document.createElement('p');
            alert.className = 'dialog__error contact-form-error';
            alert.setAttribute('role', 'alert');
            contactForm.insertBefore(alert, contactForm.firstChild);
          }
          alert.textContent = 'We could not send your message right now. Please try again or email ' + CONFIG.email + '.';
          alert.classList.add('is-visible');
          toast('Message not sent — please try again.', 'error');
        })
        .finally(function () {
          setBusy(submit, false);
        });
    });
  }

  /* ------------------------------------------------------------- misc bits */
  var yearEl = $('#year');
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  // Reflect radio state for browsers without :has() support.
  $$('.choice input').forEach(function (input) {
    var initialLabel = input.closest('.choice');
    if (initialLabel) initialLabel.setAttribute('data-checked', input.checked ? 'true' : 'false');
    on(input, 'change', function () {
      var group = document.getElementsByName(input.name);
      Array.prototype.forEach.call(group, function (peer) {
        var label = peer.closest('.choice');
        if (label) label.setAttribute('data-checked', peer.checked ? 'true' : 'false');
      });
    });
  });

  // Keep the booking date input honest if the dialog stays open past midnight.
  on(document, 'visibilitychange', function () {
    var date = document.getElementById('booking-date');
    if (date && !date.value) date.min = todayISO();
  });
})();
