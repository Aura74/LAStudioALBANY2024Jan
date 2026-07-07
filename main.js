/* LA-Studio – main.js
   Tema (ljust/mörkt), effektläge (Essential/Balanced/Cinematic),
   mobilmeny, scroll-länkar, AOS, Swiper, kontaktformulär och PWA.
   Ingen backend – allt sparas i localStorage. */

(function () {
  var root = document.documentElement;
  var PERF_KEY = "lastudio:perfMode";

  function currentPerf() {
    return root.getAttribute("data-perf") || "balanced";
  }

  /* ---------- Tema ---------- */
  var themeBtn = document.getElementById("theme-toggle");
  if (themeBtn) {
    themeBtn.addEventListener("click", function () {
      var dark = root.getAttribute("data-theme") === "dark";
      if (dark) {
        root.removeAttribute("data-theme");
        localStorage.setItem("theme", "light");
      } else {
        root.setAttribute("data-theme", "dark");
        localStorage.setItem("theme", "dark");
      }
    });
  }

  /* ---------- Mobilmeny ---------- */
  var hamburger = document.querySelector(".hamburger-button");
  var menu = document.getElementById("mobile-menu");
  var overlay = document.getElementById("mobile-menu-overlay");
  var closeBtn = menu ? menu.querySelector(".mobile-menu__close") : null;

  function setMenu(open) {
    document.body.classList.toggle("menu-open", open);
    if (menu) menu.setAttribute("aria-hidden", String(!open));
    if (hamburger) hamburger.setAttribute("aria-expanded", String(open));
    document.body.style.overflow = open ? "hidden" : "";
  }

  if (hamburger && menu) {
    hamburger.addEventListener("click", function () {
      setMenu(true);
    });
    if (closeBtn)
      closeBtn.addEventListener("click", function () {
        setMenu(false);
      });
    if (overlay)
      overlay.addEventListener("click", function () {
        setMenu(false);
      });
    menu.querySelectorAll("a, [data-scroll]").forEach(function (el) {
      el.addEventListener("click", function () {
        setMenu(false);
      });
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") setMenu(false);
    });
  }

  /* ---------- Scroll-länkar (knappar med data-scroll) ---------- */
  document.querySelectorAll("[data-scroll]").forEach(function (el) {
    el.addEventListener("click", function () {
      var target = document.querySelector(el.getAttribute("data-scroll"));
      if (target)
        target.scrollIntoView({
          behavior: currentPerf() === "essential" ? "auto" : "smooth",
        });
    });
  });

  /* ---------- AOS (scrollreveals) ---------- */
  if (window.AOS && currentPerf() !== "essential") {
    // aos-ready aktiverar dölj-CSS:en — utan den syns allt direkt (felsäkert)
    root.classList.add("aos-ready");
    AOS.init({ once: true, duration: 600, offset: 80 });
  }

  /* ---------- Swiper (omdömen) ---------- */
  if (window.Swiper && document.querySelector(".testimonial-swiper")) {
    new Swiper(".testimonial-swiper", {
      slidesPerView: 1,
      spaceBetween: 24,
      breakpoints: {
        768: { slidesPerView: 2 },
        1024: { slidesPerView: 3 },
      },
      pagination: { el: ".swiper-pagination", clickable: true },
      autoplay:
        currentPerf() === "essential"
          ? false
          : { delay: 6000, disableOnInteraction: true },
    });
  }

  /* ---------- Kontaktformulär (demo – koppla till Formspree/Web3Forms för skarpt läge) ---------- */
  var form = document.getElementById("contact-form");
  if (form) {
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (!form.checkValidity()) {
        form.reportValidity();
        return;
      }
      form.reset();
      showToast("Tack för ditt meddelande! Jag återkommer inom 24 timmar.");
    });
  }

  window.showToast = showToast;
  function showToast(msg) {
    var t = document.createElement("div");
    t.className = "site-toast";
    t.setAttribute("role", "status");
    t.textContent = msg;
    document.body.appendChild(t);
    requestAnimationFrame(function () {
      t.classList.add("show");
    });
    setTimeout(function () {
      t.classList.remove("show");
      setTimeout(function () {
        t.remove();
      }, 400);
    }, 4200);
  }

  /* ---------- PWA: registrera service worker (bara över http/https) ---------- */
  if ("serviceWorker" in navigator && /^https?:$/.test(location.protocol)) {
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("sw.js").catch(function () {
        /* PWA är trevligt-att-ha – tyst vid fel */
      });
    });
  }

  /* ---------- Effektväljare ---------- */
  var perfBtn = document.getElementById("perf-toggle");
  var perfPanel = document.getElementById("perf-panel");

  function setPerf(mode) {
    localStorage.setItem(PERF_KEY, mode);
    location.reload(); // ren om-init av WebGL-gradienten
  }

  if (perfBtn && perfPanel) {
    perfPanel.querySelectorAll("input[name='perf']").forEach(function (r) {
      r.checked = r.value === currentPerf();
      r.addEventListener("change", function () {
        setPerf(r.value);
      });
    });

    perfBtn.addEventListener("click", function () {
      var open = perfPanel.classList.toggle("open");
      perfBtn.setAttribute("aria-expanded", String(open));
    });

    document.addEventListener("click", function (e) {
      if (!perfPanel.contains(e.target) && !perfBtn.contains(e.target)) {
        perfPanel.classList.remove("open");
        perfBtn.setAttribute("aria-expanded", "false");
      }
    });
  }

  /* ---------- FPS-test: föreslå Balanced om Cinematic hackar ----------
     Körs bara när läget auto-valts till cinematic (inget uttryckligt val). */
  if (root.hasAttribute("data-perf-auto") && currentPerf() === "cinematic") {
    window.addEventListener("load", function () {
      setTimeout(function () {
        var frames = 0;
        var start = performance.now();
        function tick(now) {
          frames++;
          if (now - start < 2000) {
            requestAnimationFrame(tick);
          } else {
            var fps = frames / ((now - start) / 1000);
            if (fps < 45) suggestBalanced(Math.round(fps));
          }
        }
        requestAnimationFrame(tick);
      }, 1500);
    });
  }

  function suggestBalanced(fps) {
    var toast = document.createElement("div");
    toast.className = "perf-toast";
    toast.setAttribute("role", "status");
    toast.innerHTML =
      "<p>Sidan verkar hacka på din dator (" +
      fps +
      " fps). Vill du byta till ett lättare effektläge?</p>" +
      '<div class="perf-toast__buttons">' +
      '<button class="primary-button" id="perf-toast-yes">Byt till Balanced</button>' +
      '<button class="secondary-button" id="perf-toast-no">Nej tack</button>' +
      "</div>";
    document.body.appendChild(toast);
    document
      .getElementById("perf-toast-yes")
      .addEventListener("click", function () {
        setPerf("balanced");
      });
    document
      .getElementById("perf-toast-no")
      .addEventListener("click", function () {
        // spara uttryckligen cinematic så frågan inte återkommer
        localStorage.setItem(PERF_KEY, "cinematic");
        toast.remove();
      });
  }
})();
