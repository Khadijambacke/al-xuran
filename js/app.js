/* =========================================================
   Concours Nafar Al Qur'aan – Billetterie (logique)
   Données stockées localement (localStorage) : à brancher
   sur un serveur / Google Sheets pour la production.
   ========================================================= */
(() => {
  "use strict";

  const EVENT = window.EVENT;
  const BUSES = window.BUSES;
  const CANDIDATES = window.CANDIDATES;
  const POSTERS = window.POSTERS || [];
  const STORE_TICKETS = "nafar26_tickets";
  const STORE_DRAFT = "nafar26_draft";
  const STORE_FEEDBACK = "nafar26_feedback";
  const TOTAL_STEPS = 4;
  const STEP_NAMES = ["Vos informations", "Votre photo", "Transport", "Vérification"];

  const $ = (s, root = document) => root.querySelector(s);
  const $$ = (s, root = document) => [...root.querySelectorAll(s)];
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const norm = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const fmtNum = (n) => Math.round(n).toLocaleString("fr-FR");
  const ico = (name, cls = "") => `<svg class="ico ${cls}"><use href="#i-${name}"/></svg>`;

  /* ---------------- Stockage ---------------- */
  const store = {
    get(key, fallback) {
      try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
    },
    set(key, value) {
      try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; }
    },
    del(key) { try { localStorage.removeItem(key); } catch { /* ignore */ } },
  };
  const getTickets = () => store.get(STORE_TICKETS, []);

  /* ---------------- État ---------------- */
  let booting = true;
  const state = {
    busy: false,
    step: 1,
    prenom: "",
    nom: "",
    phone: "",
    withPhoto: "yes",
    photo: null,
    photoName: "",
    transport: "bus",
    busId: null,
    lastTicket: null,
  };

  /* ---------------- Téléphone ---------------- */
  const phoneDigits = (v) => {
    let d = String(v).replace(/\D/g, "");
    if (d.startsWith("00221")) d = d.slice(5);
    else if (d.startsWith("221") && d.length > 9) d = d.slice(3);
    return d.slice(0, 9);
  };
  const formatPhone = (d) => [d.slice(0, 2), d.slice(2, 5), d.slice(5, 7), d.slice(7, 9)].filter(Boolean).join(" ");
  const maskPhone = (d) => `${d.slice(0, 2)} ••• •• ${d.slice(7, 9)}`;
  const PHONE_RE = /^7[05678]\d{7}$/;
  const NAME_RE = /^[A-Za-zÀ-ÖØ-öø-ÿ][A-Za-zÀ-ÖØ-öø-ÿ' .-]{1,39}$/u;

  /* ---------------- Toasts ---------------- */
  function toast(type, title, msg = "", duration = 3800) {
    const icons = { success: "✓", error: "!", info: "i" };
    const el = document.createElement("div");
    el.className = `toast is-${type}`;
    el.setAttribute("role", type === "error" ? "alert" : "status");
    el.innerHTML = `<span class="toast__icon">${icons[type] || "i"}</span><div><b>${esc(title)}</b>${msg ? `<small>${esc(msg)}</small>` : ""}</div><span class="toast__timer" style="animation-duration:${duration}ms"></span>`;
    $("#toasts").appendChild(el);
    const close = () => { el.classList.add("is-out"); setTimeout(() => el.remove(), 300); };
    el.addEventListener("click", close);
    setTimeout(close, duration);
  }

  /* ---------------- Confettis ---------------- */
  function confetti() {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const colors = ["#f2b705", "#ffe27a", "#13a058", "#0a6b38", "#ffffff"];
    for (let i = 0; i < 90; i++) {
      const c = document.createElement("span");
      c.className = "confetti";
      c.style.left = Math.random() * 100 + "vw";
      c.style.background = colors[i % colors.length];
      c.style.animationDuration = 2 + Math.random() * 2.5 + "s";
      c.style.animationDelay = Math.random() * 0.6 + "s";
      c.style.borderRadius = Math.random() > 0.5 ? "50%" : "2px";
      c.style.transform = `rotate(${Math.random() * 360}deg)`;
      document.body.appendChild(c);
      setTimeout(() => c.remove(), 5500);
    }
  }

  /* =========================================================
     AGENDA (.ics) POUR LA CARTE DATE RÉACTIVE
     ========================================================= */
  function downloadCalendarEvent() {
    const ics = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//Al Badri//Nafar Al Quraan 2026//FR",
      "BEGIN:VEVENT",
      "UID:nafar-2026@dakar-arena",
      "DTSTAMP:20260101T000000Z",
      "DTSTART:20261231T090000Z",
      "DTEND:20261231T180000Z",
      `SUMMARY:${EVENT.name} (${EVENT.edition})`,
      `LOCATION:${EVENT.venue}`,
      `DESCRIPTION:Finale nationale du Concours Nafar Al Qur'aan organisé par ${EVENT.organizer}. Bus gratuits disponibles.`,
      "END:VEVENT",
      "END:VCALENDAR",
    ].join("\r\n");
    const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "concours-nafar-2026.ics";
    document.body.appendChild(a);
    a.click();
    a.remove();
    toast("success", "Événement ajouté à votre agenda", "Jeudi 31 décembre 2026 · Stade Léopold Sédar Senghor");
  }
  $("#addCalBtn")?.addEventListener("click", downloadCalendarEvent);

  /* =========================================================
     EXPÉRIENCE 3D AUDIO-VISUELLE (4 ÉTAPES)
     ========================================================= */
  function initShowcase3D() {
    const ticket3d = $("#ticket3d");
    const stage = $("#stage3d");
    const caption = $("#caption3d");
    const listenAllBtn = $("#listenAllBtn");
    const listenAllLabel = $("#listenAllLabel");
    if (!ticket3d) return;

    const data = {
      1: {
        caption: "1 · Bindal sa tur, sa sant ak sa nimero telefon (Nom & Téléphone).",
        speech: "Bénn : bindal sa tour, sa sant, ak sa niméro téléphone.",
        audio: "assets/audio/wolof-1.mp3",
      },
      2: {
        caption: "2 · Yokkal sa foto bu la neexee (Photo optionnelle).",
        speech: "Niaar : mënguey yokk sa foto bu la nékhé, walla nga jall.",
        audio: "assets/audio/wolof-2.mp3",
      },
      3: {
        caption: "3 · Tànnal sa gox ngir am kaar bi dem ak dikk (Bus gratuit).",
        speech: "Niett : tànnal sa gox nguir am kaar bi dem ak dikk ci Stade Léopold Sédar Senghor, té fayoo dara.",
        audio: "assets/audio/wolof-3.mp3",
      },
      4: {
        caption: "4 · Sa biye ak QR Code bi pare na (Téléchargement & WhatsApp).",
        speech: "Nient : sa biyé ak code QR bi paré na. Mën nga ko téléchargé walla yónné ko ci WhatsApp.",
        audio: "assets/audio/wolof-4.mp3",
      },
    };

    let current = 1;
    let playingAll = false;
    let activeAudio = null;

    const setStep = (n) => {
      current = Number(n);
      ticket3d.dataset.active = String(current);
      caption.textContent = data[current].caption;
      $$(".s3d-step").forEach((b) => {
        const on = Number(b.dataset.s3d) === current;
        b.classList.toggle("is-active", on);
        b.setAttribute("aria-selected", on);
      });
    };

    const stopSpeech = () => {
      playingAll = false;
      if (activeAudio) { activeAudio.pause(); activeAudio.currentTime = 0; activeAudio = null; }
      listenAllBtn?.classList.remove("is-speaking");
      if (listenAllLabel) listenAllLabel.textContent = "Déglul ci Wolof (Écouter)";
      if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    };

    const speakFallback = (text, onEnd) => {
      if (!("speechSynthesis" in window)) {
        toast("info", "Wolof", text, 3500);
        if (onEnd) setTimeout(onEnd, 1800);
        return;
      }
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = "fr-FR";
      u.rate = 0.92;
      const voices = window.speechSynthesis.getVoices();
      const fr = voices.find((v) => v.lang.startsWith("fr"));
      if (fr) u.voice = fr;
      u.onend = () => onEnd && onEnd();
      u.onerror = () => stopSpeech();
      window.speechSynthesis.speak(u);
    };

    const playStepAudio = (n, onEnd) => {
      const stepData = data[n];
      if (!stepData) return;
      if (activeAudio) { activeAudio.pause(); activeAudio = null; }
      const audio = new Audio(stepData.audio);
      activeAudio = audio;
      audio.onended = () => { activeAudio = null; onEnd && onEnd(); };
      audio.onerror = () => { activeAudio = null; speakFallback(stepData.speech, onEnd); };
      audio.play().catch(() => { activeAudio = null; speakFallback(stepData.speech, onEnd); });
    };

    $$(".s3d-step").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        const n = Number(btn.dataset.s3d);
        setStep(n);
        if (e.target.closest("[data-speak]")) {
          stopSpeech();
          playStepAudio(n);
        }
      });
    });

    listenAllBtn?.addEventListener("click", () => {
      if (playingAll) return stopSpeech();
      playingAll = true;
      listenAllBtn.classList.add("is-speaking");
      listenAllLabel.textContent = "Taxawal (Arrêter)";
      const playNext = (n) => {
        if (!playingAll || n > 4) return stopSpeech();
        setStep(n);
        playStepAudio(n, () => {
          if (playingAll) playNext(n + 1);
        });
      };
      playNext(1);
    });

    // Inclinaison 3D réactive au survol
    stage?.addEventListener("mousemove", (e) => {
      const r = stage.getBoundingClientRect();
      const x = ((e.clientX - r.left) / r.width - 0.5) * 18;
      const y = ((e.clientY - r.top) / r.height - 0.5) * -14;
      ticket3d.style.transform = `rotateY(${x}deg) rotateX(${y}deg)`;
    });
    stage?.addEventListener("mouseleave", () => {
      ticket3d.style.transform = "";
    });
  }

  /* =========================================================
     COMPTEURS & PLACES
     ========================================================= */
  const busLocalCount = (busId) => getTickets().filter((t) => t.transport === "bus" && t.busId === busId).length;
  const busRemaining = (bus) => Math.max(0, EVENT.busCapacity - bus.reserved - busLocalCount(bus.id));
  const barClass = (ratio) => (ratio >= 1 ? "is-full" : ratio >= 0.85 ? "is-warn" : "");

  function animateNumber(el, to, duration = 1200, suffix = "") {
    const from = Number(el.dataset.current || 0);
    const start = performance.now();
    const tick = (now) => {
      const p = Math.min(1, (now - start) / duration);
      const v = from + (to - from) * (1 - Math.pow(1 - p, 3));
      el.textContent = fmtNum(v) + suffix;
      if (p < 1) requestAnimationFrame(tick);
      else el.dataset.current = to;
    };
    requestAnimationFrame(tick);
  }

  function updateGlobalCapacity() {
    const reserved = EVENT.baseReserved + getTickets().length;
    const ratio = Math.min(1, reserved / EVENT.capacity);
    animateNumber($("#globalCount"), reserved);
    const bar = $("#globalBar");
    bar.style.width = ratio * 100 + "%";
    bar.className = "progress__bar " + barClass(ratio);
    const left = Math.max(0, EVENT.capacity - reserved);
    $("#globalHint").textContent = left > 0
      ? `${Math.round(ratio * 100)} % des places réservées · encore ${fmtNum(left)} places disponibles`
      : "Complet – contactez l'organisation";
  }

  /* =========================================================
     COMPTE À REBOURS
     ========================================================= */
  function initCountdown() {
    const start = new Date(EVENT.start).getTime();
    const boxes = $("#countdown");
    if (!boxes) return;
    const pad = (n) => String(n).padStart(2, "0");

    const tick = () => {
      const diff = start - Date.now();
      if (diff <= 0) {
        boxes.classList.add("hidden");
        return;
      }
      const s = Math.floor(diff / 1000);
      $("#cdDays").textContent = pad(Math.floor(s / 86400));
      $("#cdHours").textContent = pad(Math.floor((s % 86400) / 3600));
      $("#cdMin").textContent = pad(Math.floor((s % 3600) / 60));
      $("#cdSec").textContent = pad(s % 60);
    };
    tick();
    setInterval(tick, 1000);
  }

  /* =========================================================
     CANDIDATS (CLIC = MODAL PROFIL COMPLET)
     ========================================================= */
  function renderCandidates() {
    $("#candidates").innerHTML = CANDIDATES.map((c, idx) => `
      <button type="button" class="candidate reveal" data-cand="${c.id ?? idx + 1}" aria-label="Voir le profil de ${esc(c.name)}">
        <div class="candidate__photo">
          <img src="${esc(c.photo)}" alt="${esc(c.name)}" loading="lazy" />
          <span class="candidate__more">Voir profil</span>
        </div>
        <b>${esc(c.name)}</b>
        <small>${esc(c.region)}</small>
      </button>`).join("");
  }

  function openCandidateModal(cand) {
    const milestones = (cand.milestones || []).map((m) => `<li>${ico("check")}<span>${esc(m)}</span></li>`).join("");
    $("#candModalBody").innerHTML = `
      <div class="cand-modal__head">
        <img src="${esc(cand.photo)}" alt="${esc(cand.name)}" />
        <div>
          <h3 id="candModalName">${esc(cand.name)}</h3>
          <div class="cand-modal__tags">
            <span class="cand-modal__tag">${ico("pin")} ${esc(cand.region)}</span>
            ${cand.age ? `<span class="cand-modal__tag">${esc(cand.age)}</span>` : ""}
            ${cand.riwaya ? `<span class="cand-modal__tag">${esc(cand.riwaya)}</span>` : ""}
          </div>
        </div>
      </div>
      <p class="cand-modal__bio">${esc(cand.bio || "")}</p>
      ${milestones ? `<h4 class="sub">Historique &amp; Parcours</h4><ul class="cand-modal__list">${milestones}</ul>` : ""}
      <div class="cand-modal__actions">
        <a href="#inscription" class="btn btn--gold btn--sm" data-close-cand>${ico("ticket")} Réserver pour l'encourager</a>
        <button type="button" class="btn btn--light btn--sm" id="shareCandBtn">${ico("share")} Partager ce profil</button>
      </div>`;
    $("#candidateModal").classList.remove("hidden");

    $("#shareCandBtn")?.addEventListener("click", () => {
      const text = `Soutenez ${cand.name} (${cand.region}) en finale du ${EVENT.name} le 31 décembre 2026 au Stade Léopold Sédar Senghor ! ${location.href.split("#")[0]}#candidats`;
      if (navigator.share) navigator.share({ title: cand.name, text }).catch(() => {});
      else {
        navigator.clipboard?.writeText(text);
        toast("success", "Profil copié", "Partagez-le avec vos proches !");
      }
    });
  }

  $("#candidates").addEventListener("click", (e) => {
    const btn = e.target.closest("[data-cand]");
    if (!btn) return;
    const id = Number(btn.dataset.cand);
    const cand = CANDIDATES.find((c, i) => (c.id ?? i + 1) === id);
    if (cand) openCandidateModal(cand);
  });

  $("#candidateModal")?.addEventListener("click", (e) => {
    if (e.target === e.currentTarget || e.target.closest("[data-close]") || e.target.closest("[data-close-cand]")) {
      $("#candidateModal").classList.add("hidden");
    }
  });

  /* =========================================================
     BUS (TABLEAU)
     ========================================================= */
  function busWaUrl(b, code = "") {
    const msg = `Salam aleykoum ${b.contact}, je souhaite réserver / confirmer ma place dans le bus gratuit depuis ${b.locality} (départ ${b.departure} – ${b.meetingPoint}) pour le Concours Nafar Al Qur'aan au Stade Léopold Sédar Senghor.${code ? ` Mon code billet : ${code}` : ""}`;
    return `https://wa.me/221${b.phone}?text=${encodeURIComponent(msg)}`;
  }

  function renderBusTable() {
    $("#busTable").innerHTML = BUSES.map((b) => {
      const left = busRemaining(b);
      const ratio = 1 - left / EVENT.busCapacity;
      return `
      <div class="bus-row reveal">
        <div class="bus-row__head">
          <span class="bus-row__num">${b.id}</span>
          <b>${esc(b.locality)}</b>
          <span class="bus-time">${esc(b.departure)}</span>
        </div>
        <div class="bus-row__meta">
          <span>${ico("pin")} ${esc(b.meetingPoint)}</span>
          <span>${ico("user")} ${esc(b.contact)} · ${formatPhone(b.phone)}</span>
        </div>
        <div class="bus-row__cap">
          <div class="progress progress--sm"><div class="progress__bar ${barClass(ratio)}" style="width:${ratio * 100}%"></div></div>
          <span>${left > 0 ? `${left} place${left > 1 ? "s" : ""} libre${left > 1 ? "s" : ""} sur ${EVENT.busCapacity}` : "Bus complet"}</span>
        </div>
        <div class="bus-row__actions">
          <a class="btn btn--light btn--sm" href="tel:+221${b.phone}" title="Appeler">${ico("phone")} Appeler</a>
          <a class="btn btn--whatsapp btn--sm" href="${busWaUrl(b)}" target="_blank" rel="noopener" title="WhatsApp">${ico("whatsapp")} WhatsApp</a>
          <button type="button" class="btn btn--gold btn--sm bus-row__cta" data-reserve-bus="${b.id}" ${left ? "" : "disabled"}>Réserver</button>
        </div>
      </div>`;
    }).join("");
    observeReveal($$("#busTable .reveal"));
  }

  /* =========================================================
     AFFICHES OFFICIELLES + PARTAGE SOCIAL
     ========================================================= */
  function shareButtonsHTML(index) {
    return `
      <button type="button" class="share-btn share-btn--wa" data-share="wa" data-poster="${index}" title="Partager sur WhatsApp" aria-label="Partager sur WhatsApp">${ico("whatsapp")}</button>
      <button type="button" class="share-btn share-btn--fb" data-share="fb" data-poster="${index}" title="Partager sur Facebook" aria-label="Partager sur Facebook">${ico("facebook")}</button>
      <button type="button" class="share-btn share-btn--x" data-share="x" data-poster="${index}" title="Partager sur X" aria-label="Partager sur X">${ico("x")}</button>
      <button type="button" class="share-btn share-btn--tg" data-share="tg" data-poster="${index}" title="Partager sur Telegram" aria-label="Partager sur Telegram">${ico("telegram")}</button>
      <button type="button" class="share-btn" data-share="copy" data-poster="${index}" title="Copier le lien" aria-label="Copier le lien">${ico("copy")}</button>
      <button type="button" class="btn btn--light btn--sm share-bar__dl" data-share="dl" data-poster="${index}">${ico("download")} Télécharger</button>`;
  }

  function renderGallery() {
    $("#gallery").innerHTML = POSTERS.map((p, idx) => `
      <article class="poster-card reveal">
        <button class="poster-card__img" data-poster-open="${idx}" type="button" aria-label="Agrandir : ${esc(p.title)}">
          <img src="${esc(p.src)}" alt="${esc(p.title)}" loading="lazy" />
        </button>
        <div class="poster-card__foot">
          <b>${esc(p.title)}</b>
          <div class="share-bar">${shareButtonsHTML(idx)}</div>
        </div>
      </article>`).join("");
  }

  async function handlePosterAction(action, idx) {
    const p = POSTERS[idx];
    if (!p) return;
    const url = location.href.split("#")[0] + "#affiches";
    const text = `${p.title} – Jeudi 31 décembre 2026 au Stade Léopold Sédar Senghor. Réservez votre place :`;

    if (action === "dl") {
      const a = document.createElement("a");
      a.href = p.src;
      a.download = `affiche-nafar-${p.id}.jpg`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      toast("success", "Affiche téléchargée", p.title);
      return;
    }
    if (action === "copy") {
      try {
        await navigator.clipboard.writeText(`${text} ${url}`);
        toast("success", "Lien copié", "Vous pouvez le coller sur vos réseaux sociaux.");
      } catch {
        toast("info", "Lien prêt", url);
      }
      return;
    }
    if (action === "wa") {
      if (navigator.canShare) {
        try {
          const blob = await (await fetch(p.src)).blob();
          const file = new File([blob], `nafar-${p.id}.jpg`, { type: blob.type || "image/jpeg" });
          if (navigator.canShare({ files: [file] })) {
            await navigator.share({ files: [file], title: p.title, text: `${text} ${url}` });
            return;
          }
        } catch { /* repli sur wa.me */ }
      }
      window.open(`https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`, "_blank", "noopener");
      return;
    }
    if (action === "fb") {
      window.open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}&quote=${encodeURIComponent(text)}`, "_blank", "noopener");
      return;
    }
    if (action === "x") {
      window.open(`https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`, "_blank", "noopener");
      return;
    }
    if (action === "tg") {
      window.open(`https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`, "_blank", "noopener");
    }
  }

  $("#gallery")?.addEventListener("click", (e) => {
    const open = e.target.closest("[data-poster-open]");
    if (open) {
      const idx = Number(open.dataset.posterOpen);
      openLightbox(POSTERS[idx].src, null, idx);
      return;
    }
    const act = e.target.closest("[data-share]");
    if (act) handlePosterAction(act.dataset.share, Number(act.dataset.poster));
  });

  /* =========================================================
     WIZARD
     ========================================================= */
  const form = $("#ticketForm");
  const prevBtn = $("#prevBtn");
  const nextBtn = $("#nextBtn");
  const skipBtn = $("#skipBtn");

  function stepCompletion(step) {
    switch (step) {
      case 1: return validCount() / 3;
      case 2: return state.withPhoto === "no" || state.photo ? 1 : 0;
      case 3: return state.transport === "self" || state.busId ? 1 : 0;
      case 4: return $("#consent").checked ? 1 : 0.5;
      default: return 1;
    }
  }

  function updateProgress(done = false) {
    const pct = done ? 100 : Math.round(((state.step - 1) + stepCompletion(state.step) * 0.9) / TOTAL_STEPS * 100);
    $("#wizardBar").style.width = pct + "%";
    $("#stepPercent").textContent = pct + "%";
    $("#stepLabel").textContent = done ? "Terminé · Votre billet est prêt" : `Étape ${state.step} sur ${TOTAL_STEPS} · ${STEP_NAMES[state.step - 1]}`;
    $$("#stepper li").forEach((li) => {
      const n = Number(li.dataset.step);
      li.classList.toggle("is-active", !done && n === state.step);
      li.classList.toggle("is-done", done || n < state.step);
    });
  }

  function goTo(step, { back = false, scroll = true } = {}) {
    state.step = step;
    $$(".panel").forEach((p) => {
      const active = Number(p.dataset.panel) === step;
      p.classList.toggle("is-active", active);
      p.classList.toggle("is-back", active && back);
    });
    prevBtn.disabled = step === 1;
    skipBtn.classList.add("hidden");
    nextBtn.innerHTML = step === TOTAL_STEPS
      ? `${ico("ticket")} Générer mon billet`
      : (step === 2 && !state.photo ? "Continuer sans photo →" : "Continuer →");
    if (step === 3) renderBusGrid();
    if (step === 4) renderRecap();
    updateProgress();
    if (scroll) {
      const top = $("#wizard").getBoundingClientRect().top;
      if (top < 0 || top > innerHeight * 0.5) $("#wizard").scrollIntoView({ behavior: "smooth", block: "start" });
    }
    const focusable = $(`.panel[data-panel="${step}"] input:not([type=radio]):not([type=hidden])`);
    if (focusable && step === 1 && scroll) setTimeout(() => focusable.focus({ preventScroll: true }), 350);
  }

  /* ---------- Étape 1 : champs ---------- */
  const fields = {
    prenom: { el: $("#prenom"), help: "Votre prénom tel qu'il apparaîtra sur le billet.", touched: false },
    nom: { el: $("#nom"), help: "Votre nom de famille.", touched: false },
    telephone: { el: $("#telephone"), help: "9 chiffres, commençant par 70, 75, 76, 77 ou 78.", touched: false },
  };

  function checkField(key) {
    const v = fields[key].el.value.trim();
    if (key === "telephone") {
      const d = phoneDigits(v);
      if (!d) return { ok: false, msg: "Le numéro de téléphone est obligatoire." };
      if (d.length < 9) return { ok: false, msg: `Encore ${9 - d.length} chiffre${9 - d.length > 1 ? "s" : ""}…`, partial: true };
      if (!PHONE_RE.test(d)) return { ok: false, msg: "Numéro non valide : il doit commencer par 70, 75, 76, 77 ou 78." };
      const existing = getTickets().filter((t) => t.phone === d).length;
      return { ok: true, msg: existing ? `Ce numéro a déjà ${existing} billet${existing > 1 ? "s" : ""}. Vous pouvez continuer pour inscrire une autre personne.` : "Numéro valide" };
    }
    const label = key === "prenom" ? "prénom" : "nom";
    if (!v) return { ok: false, msg: `Le ${label} est obligatoire.` };
    if (v.length < 2) return { ok: false, msg: `Le ${label} doit contenir au moins 2 lettres.`, partial: true };
    if (!NAME_RE.test(v)) return { ok: false, msg: "Utilisez uniquement des lettres, espaces, tirets ou apostrophes." };
    return { ok: true, msg: key === "prenom" ? `Enchanté, ${v} !` : "Parfait" };
  }

  function paintField(key, force = false) {
    const f = fields[key];
    const wrap = f.el.closest(".field");
    const res = checkField(key);
    const showMsg = force || f.touched || res.ok || res.partial;
    const invalid = !res.ok && (force || f.touched);
    wrap.classList.toggle("is-valid", res.ok);
    if (force && invalid) { wrap.classList.remove("is-invalid"); void wrap.offsetWidth; }
    wrap.classList.toggle("is-invalid", invalid);
    $(".field__msg", wrap).textContent = showMsg ? res.msg : f.help;
    return res.ok;
  }

  const validCount = () => Object.keys(fields).filter((k) => checkField(k).ok).length;

  function updateFieldsBar() {
    const n = validCount();
    $("#fieldsBar").style.width = (n / 3) * 100 + "%";
    $("#fieldsCount").textContent = `${n}/3`;
  }

  Object.entries(fields).forEach(([key, f]) => {
    f.el.addEventListener("input", () => {
      if (key === "telephone") f.el.value = formatPhone(phoneDigits(f.el.value));
      paintField(key);
      updateFieldsBar();
      updateProgress();
      saveDraft();
    });
    f.el.addEventListener("blur", () => {
      if (f.el.value.trim()) { f.touched = true; paintField(key); }
    });
    f.el.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { e.preventDefault(); next(); }
    });
  });

  function validateStep1() {
    let firstBad = null;
    Object.keys(fields).forEach((k) => {
      fields[k].touched = true;
      if (!paintField(k, true) && !firstBad) firstBad = fields[k].el;
    });
    if (firstBad) {
      firstBad.focus();
      toast("error", "Quelques informations manquent", "Vérifiez les champs en rouge.");
      return false;
    }
    state.prenom = cap(fields.prenom.el.value.trim());
    state.nom = cap(fields.nom.el.value.trim());
    state.phone = phoneDigits(fields.telephone.el.value);
    return true;
  }
  const cap = (s) => s.replace(/\s+/g, " ").toLowerCase().replace(/(^|[\s'-])(\p{L})/gu, (m, a, b) => a + b.toUpperCase());

  /* ---------- Étape 2 : photo ---------- */
  const photoInput = $("#photoInput");
  const dropzone = $("#dropzone");

  function setWithPhoto(v) {
    state.withPhoto = v;
    if (state.step === 2) {
      nextBtn.innerHTML = state.photo ? "Continuer →" : "Continuer sans photo →";
    }
    updateProgress();
    saveDraft();
  }

  const openPicker = (camera) => {
    if (camera) photoInput.setAttribute("capture", "user"); else photoInput.removeAttribute("capture");
    photoInput.click();
  };
  $("#pickGallery").addEventListener("click", (e) => { e.stopPropagation(); openPicker(false); });
  $("#pickCamera").addEventListener("click", (e) => { e.stopPropagation(); openPicker(true); });
  $("#changePhoto").addEventListener("click", (e) => { e.stopPropagation(); openPicker(false); });
  $("#removePhoto").addEventListener("click", (e) => {
    e.stopPropagation();
    state.photo = null;
    photoInput.value = "";
    $("#dropPreview").classList.add("hidden");
    $("#dropEmpty").classList.remove("hidden");
    setWithPhoto("no");
    toast("info", "Photo retirée");
  });
  dropzone.addEventListener("click", () => { if (!state.photo) openPicker(false); });
  dropzone.addEventListener("keydown", (e) => { if ((e.key === "Enter" || e.key === " ") && !state.photo) { e.preventDefault(); openPicker(false); } });
  ["dragenter", "dragover"].forEach((ev) => dropzone.addEventListener(ev, (e) => { e.preventDefault(); dropzone.classList.add("is-drag"); }));
  ["dragleave", "drop"].forEach((ev) => dropzone.addEventListener(ev, (e) => { e.preventDefault(); dropzone.classList.remove("is-drag"); }));
  dropzone.addEventListener("drop", (e) => { const f = e.dataTransfer.files[0]; if (f) handlePhoto(f); });
  photoInput.addEventListener("change", () => { const f = photoInput.files[0]; if (f) handlePhoto(f); });

  async function handlePhoto(file) {
    if (!file.type.startsWith("image/")) return toast("error", "Format non pris en charge", "Choisissez une image JPG ou PNG.");
    if (file.size > 8 * 1024 * 1024) return toast("error", "Photo trop lourde", "La taille maximale est de 8 Mo.");
    setWithPhoto("yes");
    const bar = $("#uploadBar");
    const status = $("#uploadStatus");
    $("#dropEmpty").classList.add("hidden");
    $("#dropPreview").classList.remove("hidden");
    $("#photoName").textContent = file.name;
    $("#photoSize").textContent = (file.size / 1024 / 1024).toFixed(2) + " Mo";
    $("#photoPreview").src = "";
    bar.style.width = "0%";
    bar.className = "progress__bar progress__bar--striped";
    status.textContent = "Chargement de la photo…";

    try {
      const dataUrl = await new Promise((resolve, reject) => {
        const r = new FileReader();
        r.onprogress = (e) => { if (e.lengthComputable) bar.style.width = (e.loaded / e.total) * 60 + "%"; };
        r.onload = () => resolve(r.result);
        r.onerror = reject;
        r.readAsDataURL(file);
      });
      bar.style.width = "70%";
      status.textContent = "Optimisation pour le billet…";
      const img = await loadImage(dataUrl);
      const size = 420;
      const c = document.createElement("canvas");
      c.width = c.height = size;
      const s = Math.min(img.width, img.height);
      c.getContext("2d").drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, size, size);
      state.photo = c.toDataURL("image/jpeg", 0.82);
      state.photoName = file.name;
      await sleep(350);
      bar.style.width = "100%";
      bar.className = "progress__bar";
      $("#photoPreview").src = state.photo;
      status.textContent = "Photo prête pour votre billet";
      setWithPhoto("yes");
      toast("success", "Superbe photo !", "Elle sera affichée sur votre billet.");
    } catch {
      bar.className = "progress__bar is-full";
      status.textContent = "Impossible de lire cette image.";
      toast("error", "Échec du chargement", "Essayez une autre photo.");
    }
  }
  const loadImage = (src) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });

  /* ---------- Étape 3 : transport ---------- */
  function setTransport(v) {
    state.transport = v;
    $$('input[name="transport"]').forEach((r) => (r.checked = r.value === v));
    $("#busPicker").classList.toggle("hidden", v !== "bus");
    $("#selfInfo").classList.toggle("hidden", v !== "self");
    updateProgress();
    saveDraft();
  }
  $$('input[name="transport"]').forEach((r) => r.addEventListener("change", () => setTransport(r.value)));

  function renderBusGrid() {
    const q = norm($("#busSearch").value.trim());
    const list = BUSES.filter((b) => !q || norm(`${b.locality} ${b.contact}`).includes(q));
    $("#busEmpty").classList.toggle("hidden", list.length > 0);
    $("#busGrid").innerHTML = list.map((b) => {
      const left = busRemaining(b);
      const ratio = 1 - left / EVENT.busCapacity;
      const sel = state.busId === b.id;
      return `
        <button type="button" class="bus-card ${sel ? "is-selected" : ""}" role="radio" aria-checked="${sel}" data-bus="${b.id}" ${left ? "" : "disabled"}>
          <span class="bus-card__top"><b>${esc(b.locality)}</b><span class="bus-card__num">${b.id}</span></span>
          <small>${ico("pin")} ${esc(b.meetingPoint)} · <b>${esc(b.departure)}</b></small>
          <small>${ico("user")} ${esc(b.contact)}</small>
          <div class="progress progress--sm"><div class="progress__bar ${barClass(ratio)}" style="width:${ratio * 100}%"></div></div>
          <span class="seats"><span>Places libres</span><b class="${left <= 9 ? "warn" : ""}">${left ? `${left}/${EVENT.busCapacity}` : "Complet"}</b></span>
        </button>`;
    }).join("");
    renderBusSelected();
  }

  function renderBusSelected() {
    const box = $("#busSelected");
    const b = BUSES.find((x) => x.id === state.busId);
    if (!b || state.transport !== "bus") { box.classList.add("hidden"); return; }
    box.classList.remove("hidden");
    box.innerHTML = `
      <span class="bus-selected__icon">${ico("bus")}</span>
      <div><small>Ligne ${b.id} · Départ ${esc(b.departure)}</small><b>${esc(b.locality)} → Stade L. S. Senghor</b><small>${esc(b.meetingPoint)} · Resp. : ${esc(b.contact)} (${formatPhone(b.phone)})</small></div>
      <div class="bus-selected__btns">
        <a class="btn btn--gold btn--sm" href="tel:+221${b.phone}">${ico("phone")} Appeler</a>
        <a class="btn btn--whatsapp btn--sm" href="${busWaUrl(b)}" target="_blank" rel="noopener">${ico("whatsapp")} WhatsApp</a>
      </div>`;
  }

  $("#busSearch").addEventListener("input", renderBusGrid);
  $("#busGrid").addEventListener("click", (e) => {
    const card = e.target.closest("[data-bus]");
    if (!card || card.disabled) return;
    selectBus(Number(card.dataset.bus));
  });

  function selectBus(id, silent = false) {
    state.busId = id;
    setTransport("bus");
    $$("#busGrid .bus-card").forEach((c) => {
      const on = Number(c.dataset.bus) === id;
      c.classList.toggle("is-selected", on);
      c.setAttribute("aria-checked", on);
    });
    renderBusSelected();
    updateProgress();
    saveDraft();
    const b = BUSES.find((x) => x.id === id);
    if (!silent && b) toast("success", `Bus de ${b.locality} sélectionné`, `${busRemaining(b)} places encore libres.`, 2600);
  }

  /* ---------- Étape 4 : récapitulatif ---------- */
  function renderRecap() {
    const bus = BUSES.find((b) => b.id === state.busId);
    const hasPhoto = state.withPhoto === "yes" && state.photo;
    $("#recap").innerHTML = `
      <div class="recap__row">
        <span class="recap__icon">${ico("user")}</span>
        <div><small>Participant</small><b>${esc(state.prenom)} ${esc(state.nom)}</b><small>+221 ${formatPhone(state.phone)}</small></div>
        <button type="button" class="recap__edit" data-goto="1">Modifier</button>
      </div>
      <div class="recap__row">
        ${hasPhoto ? `<img src="${state.photo}" alt="" />` : `<span class="recap__icon">${ico("camera")}</span>`}
        <div><small>Photo</small><b>${hasPhoto ? "Photo ajoutée" : "Sans photo"}</b></div>
        <button type="button" class="recap__edit" data-goto="2">${hasPhoto ? "Modifier" : "Ajouter"}</button>
      </div>
      <div class="recap__row">
        <span class="recap__icon">${ico(state.transport === "bus" ? "bus" : "car")}</span>
        <div><small>Transport</small><b>${state.transport === "bus" && bus ? `Bus gratuit · ${esc(bus.locality)} (ligne ${bus.id})` : "Par mes propres moyens"}</b>${state.transport === "bus" && bus ? `<small>Responsable : ${esc(bus.contact)} · ${formatPhone(bus.phone)}</small>` : ""}</div>
        <button type="button" class="recap__edit" data-goto="3">Modifier</button>
      </div>`;
    const optPhoto = $("#optPhoto");
    if (hasPhoto && optPhoto.disabled) optPhoto.checked = true;
    optPhoto.disabled = !hasPhoto;
    if (!hasPhoto) optPhoto.checked = false;
    const optBus = $("#optBus");
    const isBus = state.transport === "bus";
    if (isBus && optBus.disabled) optBus.checked = true;
    optBus.disabled = !isBus;
    if (!isBus) optBus.checked = false;
  }
  $("#recap").addEventListener("click", (e) => {
    const b = e.target.closest("[data-goto]");
    if (b) goTo(Number(b.dataset.goto), { back: true });
  });
  $("#consent").addEventListener("change", () => {
    $(".consent").classList.remove("is-invalid");
    updateProgress();
  });
  $$(".toggles input").forEach((t) => t.addEventListener("change", () => {
    const label = t.closest(".toggle").querySelector("b").textContent;
    toast("info", `${label} : ${t.checked ? "inclus" : "non inclus"}`, "", 1600);
  }));

  /* ---------- Navigation ---------- */
  function next() {
    if (state.step === 1 && !validateStep1()) return;
    if (state.step === 2 && !state.photo) {
      setWithPhoto("no");
    }
    if (state.step === 3 && state.transport === "bus" && !state.busId) {
      toast("error", "Choisissez votre localité", "Sélectionnez une ligne de bus ou « Par mes propres moyens ».");
      return;
    }
    if (state.step === 4) return submit();
    if (state.step === 1) toast("success", `Merci ${state.prenom} !`, "Étape suivante : votre photo.", 2200);
    goTo(state.step + 1);
  }
  nextBtn.addEventListener("click", next);
  prevBtn.addEventListener("click", () => state.step > 1 && goTo(state.step - 1, { back: true }));
  skipBtn.addEventListener("click", () => { setWithPhoto("no"); goTo(3); });
  form.addEventListener("submit", (e) => e.preventDefault());
  $("#stepper").addEventListener("click", (e) => {
    const li = e.target.closest("li.is-done");
    if (li && !state.busy && $("#success").classList.contains("hidden")) goTo(Number(li.dataset.step), { back: true });
  });

  /* ---------- Brouillon ---------- */
  function saveDraft() {
    if (booting) return;
    store.set(STORE_DRAFT, {
      prenom: fields.prenom.el.value, nom: fields.nom.el.value, telephone: fields.telephone.el.value,
      withPhoto: state.withPhoto, transport: state.transport, busId: state.busId,
    });
  }
  function restoreDraft() {
    const d = store.get(STORE_DRAFT, null);
    if (!d || !(d.prenom || d.nom || d.telephone)) return;
    fields.prenom.el.value = d.prenom || "";
    fields.nom.el.value = d.nom || "";
    fields.telephone.el.value = d.telephone || "";
    Object.keys(fields).forEach((k) => fields[k].el.value && paintField(k));
    if (d.withPhoto) setWithPhoto(d.withPhoto);
    if (d.transport) setTransport(d.transport);
    if (d.busId) state.busId = d.busId;
    updateFieldsBar();
    toast("info", "Saisie restaurée", "Nous avons gardé ce que vous aviez commencé.");
  }

  /* =========================================================
     SOUMISSION & BILLET
     ========================================================= */
  function makeCode() {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    const existing = new Set(getTickets().map((t) => t.code));
    let code;
    do {
      const r = crypto.getRandomValues(new Uint32Array(6));
      const s = [...r].map((n) => chars[n % chars.length]).join("");
      code = `NAF26-${s.slice(0, 3)}-${s.slice(3)}`;
    } while (existing.has(code));
    return code;
  }

  async function submit() {
    if (!$("#consent").checked) {
      const c = $(".consent");
      c.classList.remove("is-invalid"); void c.offsetWidth; c.classList.add("is-invalid");
      toast("error", "Accord requis", "Cochez la case pour confirmer votre réservation.");
      return;
    }
    if (state.transport === "bus") {
      const bus = BUSES.find((b) => b.id === state.busId);
      if (!bus || busRemaining(bus) <= 0) { toast("error", "Ce bus est complet", "Choisissez une autre ligne."); return goTo(3, { back: true }); }
    }

    state.busy = true;
    form.classList.add("hidden");
    const gen = $("#generating");
    gen.classList.remove("hidden");
    const items = $$("#genSteps li");
    items.forEach((li) => li.classList.remove("is-done"));
    const bar = $("#genBar");
    bar.style.width = "0%";
    $("#wizardBar").style.width = "95%";
    $("#stepPercent").textContent = "95%";

    const ticket = {
      code: makeCode(),
      prenom: state.prenom,
      nom: state.nom,
      phone: state.phone,
      photo: state.withPhoto === "yes" ? state.photo : null,
      transport: state.transport,
      busId: state.transport === "bus" ? state.busId : null,
      opts: {
        photo: $("#optPhoto").checked,
        bus: $("#optBus").checked,
        phone: $("#optPhone").checked,
        reminder: $("#optReminder").checked,
      },
      createdAt: new Date().toISOString(),
    };

    for (let i = 0; i < items.length; i++) {
      await sleep(450 + Math.random() * 350);
      items[i].classList.add("is-done");
      bar.style.width = ((i + 1) / items.length) * 100 + "%";
    }

    const tickets = getTickets();
    tickets.push(ticket);
    if (!store.set(STORE_TICKETS, tickets)) {
      tickets.forEach((t, i) => { if (i < tickets.length - 1) t.photo = null; });
      store.set(STORE_TICKETS, tickets);
    }
    store.del(STORE_DRAFT);

    if (EVENT.webhookUrl) {
      fetch(EVENT.webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "ticket", ...ticket, photo: undefined }),
      }).catch(() => {});
    }

    const url = await drawTicket(ticket);
    state.lastTicket = { ticket, url, file: null };
    try {
      const blob = await new Promise((r) => $("#ticketCanvas").toBlob(r, "image/png"));
      if (blob) state.lastTicket.file = new File([blob], `billet-nafar-${ticket.code}.png`, { type: "image/png" });
    } catch { /* partage de fichier indisponible */ }
    $("#ticketImg").src = url;
    $("#successName").textContent = ticket.prenom;
    const shareText = buildShareText(ticket);
    $("#whatsappBtn").href = `https://wa.me/?text=${encodeURIComponent(shareText)}`;

    await sleep(250);
    state.busy = false;
    gen.classList.add("hidden");
    $("#success").classList.remove("hidden");
    resetFeedback();
    updateProgress(true);
    $("#wizard").scrollIntoView({ behavior: "smooth", block: "start" });
    confetti();
    toast("success", "Billet confirmé !", `Code : ${ticket.code}`, 5000);
    if (ticket.opts.reminder) setTimeout(() => toast("info", "Rappel activé", `Nous vous rappellerons la veille au ${formatPhone(ticket.phone)}.`), 1200);

    updateGlobalCapacity();
    renderBusTable();
    refreshMyTicketsBtn();
  }

  function buildShareText(t) {
    const bus = BUSES.find((b) => b.id === t.busId);
    return [
      `J'ai réservé ma place au ${EVENT.name} (${EVENT.edition}) !`,
      `Date : ${EVENT.dateLabel}`,
      `Lieu : ${EVENT.venue}`,
      bus ? `Bus gratuit depuis ${bus.locality} – ${bus.contact} (${formatPhone(bus.phone)})` : "",
      `Code billet : ${t.code}`,
      "",
      `Réserve aussi ta place : ${location.href.split("#")[0]}`,
    ].filter((l) => l !== null).join("\n").replace(/\n{3,}/g, "\n\n");
  }

  /* ---------- Dessin du billet (canvas) ---------- */
  async function ensureFonts() {
    if (!document.fonts) return;
    try {
      await Promise.race([
        Promise.all(["800 40px Poppins", "600 20px Poppins", "400 20px Poppins", "700 40px Amiri"].map((f) => document.fonts.load(f, "Aaالقرآن"))),
        sleep(1500),
      ]);
    } catch { /* polices système */ }
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function fitText(ctx, text, maxW, size, weight = 700, family = "Poppins") {
    let s = size;
    do { ctx.font = `${weight} ${s}px ${family}, system-ui, sans-serif`; s -= 2; } while (ctx.measureText(text).width > maxW && s > 12);
  }

  async function drawTicket(t) {
    await ensureFonts();
    const W = 720, H = 1220, R = 36;
    const c = $("#ticketCanvas");
    c.width = W; c.height = H;
    const ctx = c.getContext("2d");
    ctx.clearRect(0, 0, W, H);
    const bus = BUSES.find((b) => b.id === t.busId);
    const opts = t.opts || { photo: true, bus: true, phone: false, reminder: false };
    const F = (w, s, fam = "Poppins") => `${w} ${s}px ${fam}, system-ui, sans-serif`;

    // Fond vert allongé et élégant
    ctx.save();
    roundRect(ctx, 0, 0, W, H, R);
    ctx.clip();
    const g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, "#0a6b38"); g.addColorStop(1, "#043a1f");
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = "rgba(255,255,255,.045)"; ctx.lineWidth = 2;
    for (let i = -H; i < W + H; i += 44) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + H, H); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i - H, H); ctx.stroke();
    }
    ctx.restore();

    // En-tête
    ctx.textAlign = "center";
    roundRect(ctx, (W - 380) / 2, 34, 380, 34, 17);
    ctx.fillStyle = "rgba(242,183,5,.16)"; ctx.fill();
    ctx.strokeStyle = "rgba(242,183,5,.45)"; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = "#ffe27a";
    ctx.font = F(600, 15);
    ctx.fillText("CONCOURS NATIONAL · " + EVENT.edition.toUpperCase(), W / 2, 56);

    ctx.font = F(800, 48);
    const w1 = ctx.measureText("NAFAR").width;
    ctx.font = F(700, 60, "Amiri");
    const w2 = ctx.measureText("القرآن").width;
    const gap = 18, sx = (W - (w1 + gap + w2)) / 2;
    ctx.textAlign = "left";
    ctx.fillStyle = "#ffffff";
    ctx.font = F(800, 48);
    ctx.fillText("NAFAR", sx, 126);
    ctx.fillStyle = "#f2b705";
    ctx.font = F(700, 60, "Amiri");
    ctx.fillText("القرآن", sx + w1 + gap, 128);
    ctx.textAlign = "center";

    // Portrait circulaire
    const cx = W / 2, cy = 262, pr = 94;
    ctx.beginPath(); ctx.arc(cx, cy, pr + 7, 0, Math.PI * 2); ctx.fillStyle = "#f2b705"; ctx.fill();
    ctx.save();
    ctx.beginPath(); ctx.arc(cx, cy, pr, 0, Math.PI * 2); ctx.clip();
    if (opts.photo && t.photo) {
      const img = await loadImage(t.photo);
      ctx.drawImage(img, cx - pr, cy - pr, pr * 2, pr * 2);
    } else {
      ctx.fillStyle = "#e6f5ec"; ctx.fillRect(cx - pr, cy - pr, pr * 2, pr * 2);
      ctx.fillStyle = "#0a6b38"; ctx.font = F(800, 72);
      ctx.textBaseline = "middle";
      ctx.fillText((t.prenom[0] || "") + (t.nom[0] || ""), cx, cy + 5);
      ctx.textBaseline = "alphabetic";
    }
    ctx.restore();

    // Nom
    ctx.fillStyle = "#ffffff";
    fitText(ctx, `${t.prenom} ${t.nom}`, W - 88, 44, 800);
    ctx.fillText(`${t.prenom} ${t.nom}`, W / 2, 418);

    // Bandeau date & heure de début
    roundRect(ctx, 42, 448, W - 84, 64, 18);
    ctx.fillStyle = "#f2b705"; ctx.fill();
    ctx.fillStyle = "#043a1f";
    ctx.font = F(800, 22);
    ctx.fillText("JEUDI 31 DÉCEMBRE 2026 · DÉBUT 09H00", W / 2, 488);

    // Cartes infos empilées proprement (format vertical)
    const box = (x, y, w, h, label, value, sub, sub2) => {
      roundRect(ctx, x, y, w, h, 18);
      ctx.fillStyle = "rgba(255,255,255,.08)"; ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,.16)"; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.textAlign = "left";
      ctx.fillStyle = "#f2b705"; ctx.font = F(700, 15);
      ctx.fillText(label, x + 20, y + 32);
      ctx.fillStyle = "#ffffff"; fitText(ctx, value, w - 40, 24, 700);
      ctx.fillText(value, x + 20, y + 66);
      if (sub) { ctx.fillStyle = "rgba(255,255,255,.8)"; fitText(ctx, sub, w - 40, 17, 500); ctx.fillText(sub, x + 20, y + 96); }
      if (sub2) { ctx.fillStyle = "rgba(255,255,255,.68)"; fitText(ctx, sub2, w - 40, 16, 500); ctx.fillText(sub2, x + 20, y + 122); }
      ctx.textAlign = "center";
    };

    box(42, 532, W - 84, 128, "LIEU & ACCÈS", "Stade Léopold Sédar Senghor", "Dakar · Entrée gratuite · Portes 08h30");
    box(42, 678, W - 84, 144, "PROGRAMME DE LA JOURNÉE", "09h00 – 18h00", "09h00 Accueil · 10h00 Récitations", "15h30 Grande Finale · 17h00 Remise des prix");

    // Bas de carte : Transport à gauche + Petit QR Code dans le coin droit
    const row3Y = 842;
    const qrBoxW = 180, trH = 220;
    const trW = W - 84 - qrBoxW - 18;

    if (t.transport === "bus" && bus && opts.bus) {
      box(42, row3Y, trW, trH, `BUS GRATUIT · LIGNE ${bus.id} · ${bus.departure}`, `${bus.locality} → Stade L. S. Senghor`, bus.meetingPoint, `Resp. : ${bus.contact} · ${formatPhone(bus.phone)}`);
    } else if (t.transport === "bus" && bus) {
      box(42, row3Y, trW, trH, "TRANSPORT", "Bus gratuit", "Aller-retour · Stade L. S. Senghor");
    } else {
      box(42, row3Y, trW, trH, "TRANSPORT", "Par mes propres moyens", "Stade Léopold Sédar Senghor", "Route de l'Aéroport · Dakar");
    }

    // Petit QR Code dans le coin inférieur droit
    const qrBoxX = W - 42 - qrBoxW, qrBoxY = row3Y;
    roundRect(ctx, qrBoxX, qrBoxY, qrBoxW, trH, 18);
    ctx.fillStyle = "#fffaf0"; ctx.fill();
    ctx.strokeStyle = "#f2b705"; ctx.lineWidth = 2; ctx.stroke();

    const qrSize = 132;
    const qx = qrBoxX + (qrBoxW - qrSize) / 2;
    const qy = qrBoxY + 18;
    const payload = `NAFAR2026|${t.code}|${t.prenom} ${t.nom}|${t.busId ? "BUS" + t.busId : "SELF"}`;

    if (typeof window.qrcode === "function") {
      const qr = window.qrcode(0, "M");
      qr.addData(payload);
      qr.make();
      const n = qr.getModuleCount();
      const cell = qrSize / n;
      ctx.fillStyle = "#043a1f";
      for (let r = 0; r < n; r++) for (let col = 0; col < n; col++) {
        if (qr.isDark(r, col)) ctx.fillRect(qx + col * cell, qy + r * cell, Math.ceil(cell), Math.ceil(cell));
      }
    } else {
      ctx.fillStyle = "#e6f5ec"; ctx.fillRect(qx, qy, qrSize, qrSize);
      ctx.fillStyle = "#0a6b38"; ctx.font = F(600, 15);
      ctx.fillText("QR", qrBoxX + qrBoxW / 2, qy + qrSize / 2);
    }

    ctx.fillStyle = "#043a1f";
    ctx.font = F(800, 15);
    ctx.fillText(t.code, qrBoxX + qrBoxW / 2, qrBoxY + trH - 22);

    // Pied de carte discret
    ctx.fillStyle = "rgba(255,255,255,.55)";
    ctx.font = F(500, 15);
    ctx.fillText("Présentez cette carte au Stade Léopold Sédar Senghor · Bonne chance !", W / 2, H - 56);

    return c.toDataURL("image/png");
  }

  /* ---------- Actions succès ---------- */
  function downloadTicket(url, code) {
    const a = document.createElement("a");
    a.href = url;
    a.download = `billet-nafar-${code}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    toast("success", "Billet téléchargé", "Retrouvez-le dans vos téléchargements / galerie.");
  }
  $("#downloadBtn").addEventListener("click", () => {
    const lt = state.lastTicket;
    if (lt) downloadTicket(lt.url, lt.ticket.code);
  });
  $("#whatsappBtn").addEventListener("click", (e) => {
    const lt = state.lastTicket;
    if (!lt || !lt.file || !navigator.canShare) return;
    let ok = false;
    try { ok = navigator.canShare({ files: [lt.file] }); } catch { ok = false; }
    if (!ok) return;
    e.preventDefault();
    navigator.share({ files: [lt.file], text: buildShareText(lt.ticket), title: "Mon billet Nafar Al Qur'aan" }).catch(() => {});
  });
  async function shareTicket(action, lt) {
    if (!lt) return;
    const text = buildShareText(lt.ticket);
    const url = location.href.split("#")[0];
    if (action === "wa") {
      if (lt.file && navigator.canShare) {
        try {
          if (navigator.canShare({ files: [lt.file] })) {
            await navigator.share({ files: [lt.file], text, title: "Mon billet Nafar Al Qur'aan" });
            return;
          }
        } catch { /* repli wa.me */ }
      }
      window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener");
      return;
    }
    if (action === "fb") {
      window.open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}&quote=${encodeURIComponent(text)}`, "_blank", "noopener");
      return;
    }
    if (action === "x") {
      window.open(`https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`, "_blank", "noopener");
      return;
    }
    if (action === "tg") {
      window.open(`https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`, "_blank", "noopener");
      return;
    }
    if (action === "native") {
      if (navigator.share) {
        try {
          if (lt.file && navigator.canShare?.({ files: [lt.file] })) {
            await navigator.share({ files: [lt.file], text, title: "Mon billet Nafar Al Qur'aan" });
          } else {
            await navigator.share({ title: "Mon billet Nafar Al Qur'aan", text, url });
          }
          return;
        } catch { return; }
      }
    }
    try {
      await navigator.clipboard.writeText(text);
      toast("success", "Texte copié", "Collez-le sur WhatsApp ou vos réseaux sociaux.");
    } catch {
      toast("info", "Code du billet", lt.ticket.code);
    }
  }
  $("#ticketShare")?.addEventListener("click", (e) => {
    const b = e.target.closest("[data-ticket-share]");
    if (b) shareTicket(b.dataset.ticketShare, state.lastTicket);
  });
  $("#newBtn").addEventListener("click", resetWizard);

  function resetWizard() {
    Object.assign(state, { step: 1, prenom: "", nom: "", phone: "", withPhoto: "yes", photo: null, photoName: "", busId: null });
    form.reset();
    Object.values(fields).forEach((f) => {
      f.touched = false;
      const w = f.el.closest(".field");
      w.classList.remove("is-valid", "is-invalid");
      $(".field__msg", w).textContent = f.help;
    });
    $("#dropPreview").classList.add("hidden");
    $("#dropEmpty").classList.remove("hidden");
    $("#busSearch").value = "";
    setWithPhoto("yes");
    setTransport("bus");
    $("#optPhoto").checked = true; $("#optBus").checked = true; $("#optPhone").checked = false; $("#optReminder").checked = true;
    $("#success").classList.add("hidden");
    form.classList.remove("hidden");
    updateFieldsBar();
    goTo(1);
    toast("info", "Nouvelle inscription", "Remplissez les informations de la personne.");
  }

  /* ---------- Feedback ---------- */
  let rating = 0;
  function resetFeedback() {
    rating = 0;
    $$(".feedback__ratings button").forEach((b) => b.classList.remove("is-active"));
    $("#feedbackMore").classList.add("hidden");
    $("#feedbackThanks").classList.add("hidden");
    $(".feedback__ratings").classList.remove("hidden");
    $("#feedbackText").value = "";
  }
  $(".feedback__ratings").addEventListener("click", (e) => {
    const b = e.target.closest("[data-rate]");
    if (!b) return;
    rating = Number(b.dataset.rate);
    $$(".feedback__ratings button").forEach((x) => x.classList.toggle("is-active", x === b));
    $("#feedbackMore").classList.remove("hidden");
    $("#feedbackText").placeholder = rating >= 4 ? "Qu'avez-vous aimé ? (optionnel)" : "Qu'est-ce qui vous a gêné ? (optionnel)";
  });
  $("#feedbackSend").addEventListener("click", () => {
    const entry = { rating, text: $("#feedbackText").value.trim(), code: state.lastTicket?.ticket.code, at: new Date().toISOString() };
    const list = store.get(STORE_FEEDBACK, []);
    list.push(entry);
    store.set(STORE_FEEDBACK, list);
    if (EVENT.webhookUrl) {
      fetch(EVENT.webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "feedback", ...entry }),
      }).catch(() => {});
    }
    $("#feedbackMore").classList.add("hidden");
    $(".feedback__ratings").classList.add("hidden");
    $("#feedbackThanks").classList.remove("hidden");
    toast("success", "Merci pour votre avis !", "Il nous aide à améliorer la billetterie.");
  });

  /* ---------- Mes billets ---------- */
  function refreshMyTicketsBtn() {
    const n = getTickets().length;
    const btn = $("#myTicketBtn");
    btn.classList.toggle("hidden", n === 0);
    btn.querySelector("span").textContent = n > 1 ? `Mes billets (${n})` : "Mon billet";
  }
  $("#myTicketBtn").addEventListener("click", openTicketModal);

  function openTicketModal() {
    const tickets = getTickets().slice().reverse();
    $("#ticketList").innerHTML = tickets.length ? tickets.map((t) => {
      const bus = BUSES.find((b) => b.id === t.busId);
      return `
        <div class="t-item">
          <span class="t-item__icon">${t.photo ? `<img src="${t.photo}" alt="" />` : ico("ticket")}</span>
          <div><b>${esc(t.prenom)} ${esc(t.nom)}</b><small>${esc(t.code)} · ${bus ? "Bus " + esc(bus.locality) : "Propres moyens"}</small></div>
          <button type="button" class="btn btn--light btn--sm" data-view="${esc(t.code)}">Voir</button>
        </div>`;
    }).join("") : "<p>Aucun billet sur cet appareil.</p>";
    $("#ticketModal").classList.remove("hidden");
  }
  $("#ticketModal").addEventListener("click", async (e) => {
    if (e.target === e.currentTarget || e.target.closest("[data-close]")) return $("#ticketModal").classList.add("hidden");
    const v = e.target.closest("[data-view]");
    if (!v) return;
    const t = getTickets().find((x) => x.code === v.dataset.view);
    if (!t) return;
    v.disabled = true; v.textContent = "…";
    const url = await drawTicket(t);
    $("#ticketModal").classList.add("hidden");
    openLightbox(url, t);
  });

  /* ---------- Lightbox ---------- */
  let lightboxTicket = null;
  function openLightbox(src, ticket = null, posterIndex = null) {
    lightboxTicket = ticket ? { ticket, url: src } : null;
    $("#lightboxImg").src = src;
    const titleEl = $("#lightboxTitle");
    const actionsEl = $("#lightboxActions");
    actionsEl.innerHTML = "";
    if (posterIndex !== null && POSTERS[posterIndex]) {
      titleEl.textContent = POSTERS[posterIndex].title;
      titleEl.classList.remove("hidden");
      actionsEl.innerHTML = shareButtonsHTML(posterIndex);
    } else if (ticket) {
      titleEl.classList.add("hidden");
      actionsEl.innerHTML = `
        <button type="button" class="btn btn--gold" data-lb-dl>${ico("download")} Télécharger</button>
        <button type="button" class="share-btn share-btn--wa" data-lb-share="wa" title="WhatsApp" aria-label="WhatsApp">${ico("whatsapp")}</button>
        <button type="button" class="share-btn share-btn--fb" data-lb-share="fb" title="Facebook" aria-label="Facebook">${ico("facebook")}</button>
        <button type="button" class="share-btn share-btn--x" data-lb-share="x" title="X" aria-label="X">${ico("x")}</button>
        <button type="button" class="share-btn share-btn--tg" data-lb-share="tg" title="Telegram" aria-label="Telegram">${ico("telegram")}</button>
        <button type="button" class="share-btn" data-lb-share="copy" title="Copier" aria-label="Copier">${ico("copy")}</button>`;
    } else {
      titleEl.classList.add("hidden");
    }
    $("#lightbox").classList.remove("hidden");
  }
  const closeLightbox = () => $("#lightbox").classList.add("hidden");
  $("#lightboxActions").addEventListener("click", (e) => {
    const act = e.target.closest("[data-share]");
    if (act) { e.stopPropagation(); handlePosterAction(act.dataset.share, Number(act.dataset.poster)); return; }
    if (e.target.closest("[data-lb-dl]") && lightboxTicket) {
      e.stopPropagation(); downloadTicket(lightboxTicket.url, lightboxTicket.ticket.code); return;
    }
    const lbShare = e.target.closest("[data-lb-share]");
    if (lbShare && lightboxTicket) { e.stopPropagation(); shareTicket(lbShare.dataset.lbShare, lightboxTicket); }
  });
  $("#lightbox").addEventListener("click", (e) => { if (!e.target.closest("#lightboxImg, #lightboxActions, .lightbox__title")) closeLightbox(); });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      closeLightbox();
      $("#ticketModal").classList.add("hidden");
      $("#candidateModal").classList.add("hidden");
      $("#nav").classList.remove("is-open");
    }
  });

  /* ---------- Réserver depuis la liste des bus ---------- */
  $("#busTable").addEventListener("click", (e) => {
    const b = e.target.closest("[data-reserve-bus]");
    if (!b) return;
    const id = Number(b.dataset.reserveBus);
    const bus = BUSES.find((x) => x.id === id);
    if (!$("#success").classList.contains("hidden")) resetWizard();
    selectBus(id, true);
    $("#inscription").scrollIntoView({ behavior: "smooth" });
    toast("success", `Ligne ${bus.locality} présélectionnée`, "Complétez vos informations pour réserver.");
  });

  /* =========================================================
     UI GÉNÉRALE
     ========================================================= */
  const io = "IntersectionObserver" in window ? new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (!en.isIntersecting) return;
      en.target.classList.add("is-in");
      io.unobserve(en.target);
    });
  }, { threshold: 0.12 }) : null;
  function observeReveal(els) {
    els.forEach((el, i) => {
      el.style.transitionDelay = `${(i % 6) * 60}ms`;
      if (io) io.observe(el); else el.classList.add("is-in");
    });
  }

  function initStats() {
    const statIO = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (!en.isIntersecting) return;
        const el = en.target;
        animateNumber(el, Number(el.dataset.count), 1600, el.dataset.suffix || "");
        statIO.unobserve(el);
      });
    }, { threshold: 0.5 });
    $$("[data-count]").forEach((el) => statIO.observe(el));
  }

  function initScrollUI() {
    const header = $("#header");
    const fab = $("#fab");
    const wizardSection = $("#inscription");
    const onScroll = () => {
      const y = scrollY;
      const max = document.documentElement.scrollHeight - innerHeight;
      $("#scrollProgress").style.width = (max > 0 ? (y / max) * 100 : 0) + "%";
      header.classList.toggle("is-scrolled", y > 30);
      const r = wizardSection.getBoundingClientRect();
      const wizardVisible = r.top < innerHeight && r.bottom > 0;
      fab.classList.toggle("is-visible", y > 500 && !wizardVisible);
    };
    addEventListener("scroll", onScroll, { passive: true });
    onScroll();

    const nav = $("#nav");
    $("#burger").addEventListener("click", () => nav.classList.toggle("is-open"));
    $$("#nav a").forEach((a) => a.addEventListener("click", () => nav.classList.remove("is-open")));
  }

  /* ---------- Démarrage ---------- */
  renderCandidates();
  renderBusTable();
  renderGallery();
  initShowcase3D();
  observeReveal($$(".reveal"));
  initCountdown();
  initStats();
  initScrollUI();
  updateGlobalCapacity();
  refreshMyTicketsBtn();
  setWithPhoto("yes");
  setTransport("bus");
  restoreDraft();
  booting = false;
  updateFieldsBar();
  goTo(1, { scroll: false });

  /* ---------- Langue FR / Wolof ---------- */
  let currentLang = store.get("nafar26_lang", "fr");
  const I18N = {
    fr: {
      nav_event: "L'événement", nav_prizes: "Les prix", nav_candidates: "Candidats", nav_bus: "Bus gratuits", nav_posters: "Affiches",
      my_ticket: "Mon billet", reserve_short: "Réserver",
      hero_pill: "4ème édition · Organisé par Al Badri", hero_nat: "Concours National",
      hero_lead: "Venez vivre une journée de récitation, de foi et de partage. Réservez votre billet en <b>moins d'une minute</b> et profitez des <b>bus gratuits</b> depuis votre localité.",
      lbl_date: "Date", val_date: "Jeudi 31 décembre 2026", lbl_place: "Lieu",
      cd_days: "Jours", cd_hours: "Heures", cd_min: "Min", cd_sec: "Sec",
      cap_label: "Places réservées",
      hero_cta: "Réserver mon billet", hero_bus: "Voir les bus gratuits",
      st_cand: "Candidats en finale", st_cand_cta: "Voir les profils →",
      st_bus: "Lignes de bus gratuites", st_bus_cta: "Choisir ma ligne →",
      st_prize: "Pour le 1er prix", st_prize_cta: "Voir le podium →",
      st_ed: "Édition Al Badri", st_ed_cta: "Voir les affiches →",
      wiz_eyebrow: "Billetterie", wiz_title: "Réservez votre place", wiz_sub: "Remplissez le formulaire ci-dessous. Vos réponses sont vérifiées en direct.",
      step_1: "Infos", step_2: "Photo", step_3: "Transport", step_4: "Billet",
      p1_title: "Qui êtes-vous ?", lbl_prenom: "Prénom", lbl_nom: "Nom", lbl_phone: "Numéro de téléphone", comp_lbl: "Complétion du formulaire",
      p2_title: "Votre photo", opt_tag: "Optionnel", p2_hint: "Ajoutez une photo pour personnaliser votre billet, ou passez directement à l'étape suivante.",
      drop_title: "Touchez pour choisir une photo", drop_sub: "ou glissez-la ici · JPG, PNG · 8 Mo max", btn_gallery: "Galerie", btn_selfie: "Prendre un selfie",
      p3_title: "Comment venez-vous ?", tr_bus: "Bus gratuit", tr_bus_sub: "Aller-retour depuis ma localité", tr_self: "Par mes propres moyens", tr_self_sub: "Voiture, taxi, TER…",
      p4_title: "Vérifiez et personnalisez votre billet", p4_opts: "Que voulez-vous inclure sur votre billet ?",
      opt_photo: "Ma photo", opt_photo_s: "Affichée sur le billet", opt_bus: "Infos du bus", opt_bus_s: "Ligne, responsable et contact",
      opt_phone: "Mon numéro", opt_phone_s: "Masqué par défaut (77 ••• •• 67)", opt_rem: "Rappel la veille", opt_rem_s: "Un rappel par SMS / WhatsApp",
      consent_txt: "J'accepte que mes informations soient utilisées uniquement pour l'organisation du concours.",
      btn_prev: "← Retour", btn_next: "Continuer →", btn_skip_photo: "Continuer sans photo →", btn_gen: "Générer mon billet",
      g3d_eyebrow: "Guide visuel & audio", g3d_title: "Votre billet en 4 gestes simples", g3d_sub: "Touchez une étape ou écoutez l'explication en <b>Wolof</b> pour voir votre billet se construire en 3D.",
      prizes_eyebrow: "Récompenses", prizes_title: "Les prix gagnants", prizes_sub: "Plus de 15 millions de FCFA de récompenses pour honorer les meilleurs récitants.",
      cand_eyebrow: "Finale 2026", cand_title: "Les 12 candidats", cand_sub: "Cliquez sur un candidat pour découvrir sa localité, son parcours et son historique.",
      bus_eyebrow: "Transport gratuit", bus_title: "Bus aller-retour gratuits", bus_sub: "15 lignes vers le Stade Léopold Sédar Senghor (Dakar). Contactez le responsable de votre localité ou réservez directement votre place.",
      post_eyebrow: "Galerie & Partage", post_title: "Les affiches officielles", post_sub: "Téléchargez ou partagez directement les affiches officielles sur vos réseaux sociaux.",
      cta_title: "Ne manquez pas ce grand rendez-vous du Saint Coran", cta_sub: "31 décembre 2026 · Stade Léopold Sédar Senghor, Dakar", cta_btn: "Je réserve maintenant",
      footer_ed: "4ème édition · Organisé par Al Badri", footer_wish: "Bonne chance à tous ! Bon voyage en bus !", footer_admin: "Espace Organisateur",
      bus_search: "Rechercher votre localité (ex : Thiès, Yoff…)"
    },
    wo: {
      nav_event: "Xew mi", nav_prizes: "Neexal yi", nav_candidates: "Jàngkat yi", nav_bus: "Kaar yi teey", nav_posters: "Nataal yi",
      my_ticket: "Sama biye", reserve_short: "Bindu",
      hero_pill: "4eelu yoon · Al Badri moo ko tëgg", hero_nat: "Jongante bu Réew mi",
      hero_lead: "Ñëwleen bokk ci bés bu mag bi ci Alxuraan. Binduleen seen biye ci <b>lu gëna gatt</b> te jot ci <b>kaar yi dem ak dikk te fayoo dara</b>.",
      lbl_date: "Bés bi", val_date: "Alxamis 31 desambar 2026", lbl_place: "Barab bi",
      cd_days: "Fan", cd_hours: "Waxtu", cd_min: "Simili", cd_sec: "Saa",
      cap_label: "Palaas yi ñu jël",
      hero_cta: "Bindu sama biye", hero_bus: "Gis kaar yi teey",
      st_cand: "Jàngkat ci bés bu mujj", st_cand_cta: "Gis jàngkat yi →",
      st_bus: "Yoonu kaar yu teey", st_bus_cta: "Tànn sa yoon →",
      st_prize: "Neexal bu njëkk bi", st_prize_cta: "Gis neexal yi →",
      st_ed: "Yoonu Al Badri", st_ed_cta: "Gis nataal yi →",
      wiz_eyebrow: "Bindu", wiz_title: "Tëralal sa palaas", wiz_sub: "Bindal ci suuf. Sa xibaar yi dañuy seet ci saa si.",
      step_1: "Xibaar", step_2: "Foto", step_3: "Kaar", step_4: "Biye",
      p1_title: "Yan xibaar nga yor ?", lbl_prenom: "Sa tur", lbl_nom: "Sa sant", lbl_phone: "Nimero telefon", comp_lbl: "Nimero yi mat nañu",
      p2_title: "Sa foto", opt_tag: "Bu la neexee", p2_hint: "Yokkal sa foto ngir sa biye rafet, walla nga jàll ci yeneen xët yi.",
      drop_title: "Bësal fii ngir tànn foto", drop_sub: "walla nga diri ko fii · JPG, PNG · 8 Mo max", btn_gallery: "Nataal yi", btn_selfie: "Jël selfie",
      p3_title: "Naka ngay ñëwee ?", tr_bus: "Kaar bi teey", tr_bus_sub: "Dem ak dikk ci sa gox", tr_self: "Sa bopp ngay ñëwee", tr_self_sub: "Oto, taksi, TER…",
      p4_title: "Seetal sa xibaar yi te mottali sa biye", p4_opts: "Lan nga bëgg mu feeñ ci sa biye ?",
      opt_photo: "Sama foto", opt_photo_s: "Dafay feeñ ci biye bi", opt_bus: "Xibaaru kaar bi", opt_bus_s: "Yoon bi ak kilifa gi",
      opt_phone: "Sama nimero", opt_phone_s: "Dafay nëbbu (77 ••• •• 67)", opt_rem: "Fàttali la bés bi", opt_rem_s: "SMS / WhatsApp laata bés bi",
      consent_txt: "Nangu naa ñu jëfandikoo sama xibaar yi ngir tëgg jongante bi rekk.",
      btn_prev: "← Dellu", btn_next: "Jàll →", btn_skip_photo: "Jàll te du foto →", btn_gen: "Sos sama biye",
      g3d_eyebrow: "Wone ak dégg", g3d_title: "Sa biye ci 4 jëf yu yomb", g3d_sub: "Bësal ci benn jëf walla déglul ci <b>Wolof</b> ngir gis sa biye bi.",
      prizes_eyebrow: "Neexal yi", prizes_title: "Li ñuy joxe", prizes_sub: "Lu ëpp 15 milioŋ FCFA ngir gërëm jàngkat yu gën yi.",
      cand_eyebrow: "Bés bu mujj 2026", cand_title: "12 Jàngkat yi", cand_sub: "Bësal ci kenn ku nekk ngir xam dëkkam ak jaar-jaaram.",
      bus_eyebrow: "Kaar yi teey", bus_title: "Kaar yi dem ak dikk te fayoo dara", bus_sub: "15 yoon ngir dem Stade Léopold Sédar Senghor (Ndakaaru). Woo sa kilifa walla nga bindu.",
      post_eyebrow: "Nataal & Séddoo", post_title: "Nataal yi ofisiel", post_sub: "Téléchargél walla séddoo nataal yi ci WhatsApp ak sa xaritu.",
      cta_title: "Bul rëcc bés bu mag bi ci Alxuraan", cta_sub: "31 desambar 2026 · Stade Léopold Sédar Senghor, Ndakaaru", cta_btn: "Bindu léegi",
      footer_ed: "4eelu yoon · Al Badri moo ko tëgg", footer_wish: "Jàmm ak xéewal ci yoon wi !", footer_admin: "Kër kilifa yi",
      bus_search: "Seet sa gox (misaal : Thiès, Yoff…)"
    }
  };

  function setLang(lang) {
    currentLang = lang === "wo" ? "wo" : "fr";
    const dict = I18N[currentLang];
    $$("[data-i18n]").forEach((el) => {
      const k = el.dataset.i18n;
      if (dict[k]) el.innerHTML = dict[k];
    });
    const bs = $("#busSearch");
    if (bs) bs.placeholder = dict.bus_search;
    if (state.step === TOTAL_STEPS) nextBtn.innerHTML = `${ico("ticket")} ${dict.btn_gen}`;
    else if (state.step === 2 && !state.photo) nextBtn.innerHTML = dict.btn_skip_photo;
    else nextBtn.innerHTML = dict.btn_next;
    $$("#langSwitch button").forEach((b) => b.classList.toggle("is-active", b.dataset.lang === currentLang));
    store.set("nafar26_lang", currentLang);
  }
  $("#langSwitch")?.addEventListener("click", (e) => {
    const b = e.target.closest("[data-lang]");
    if (!b) return;
    setLang(b.dataset.lang);
    toast("info", b.dataset.lang === "wo" ? "Làkk wi : Wolof" : "Langue : Français", "", 1800);
  });
  if (currentLang === "wo") setLang("wo");

  if ("serviceWorker" in navigator && (location.protocol === "https:" || location.protocol === "http:")) {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }
})();
