(() => {
  "use strict";

  const EVENT = window.EVENT;
  const BUSES = window.BUSES;
  const STORE_TICKETS = "nafar26_tickets";
  const STORE_FEEDBACK = "nafar26_feedback";
  const STORE_CHECKS = "nafar26_checkins";
  const STORE_SCANLOG = "nafar26_scanlog";

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const fmt = (n) => Math.round(n).toLocaleString("fr-FR");
  const fmtPhone = (d) => [d.slice(0, 2), d.slice(2, 5), d.slice(5, 7), d.slice(7, 9)].filter(Boolean).join(" ");

  const store = {
    get: (k, f) => { try { return JSON.parse(localStorage.getItem(k)) ?? f; } catch { return f; } },
    set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
  };

  function toast(msg) {
    const el = document.createElement("div");
    el.className = "toast";
    el.textContent = msg;
    $("#toasts").appendChild(el);
    setTimeout(() => el.remove(), 3200);
  }

  /* ---------- Navigation par onglets & Sidebar mobile ---------- */
  const sidebar = $("#sidebar");
  const backdrop = $("#sidebarBackdrop");
  const setSidebar = (open) => {
    sidebar?.classList.toggle("is-open", open);
    backdrop?.classList.toggle("hidden", !open);
  };
  $("#sidebarToggle")?.addEventListener("click", () => setSidebar(true));
  $("#sidebarClose")?.addEventListener("click", () => setSidebar(false));
  backdrop?.addEventListener("click", () => setSidebar(false));

  function switchTab(name) {
    let title = "";
    $$(".tab").forEach((t) => {
      const on = t.dataset.tab === name;
      t.classList.toggle("is-active", on);
      t.setAttribute("aria-selected", on);
      if (on && t.dataset.title) title = t.dataset.title;
    });
    if (title && $("#pageTitle")) $("#pageTitle").textContent = title;
    $$(".pane").forEach((p) => p.classList.toggle("is-active", p.dataset.pane === name));
    setSidebar(false);
    if (name !== "scanner") stopCamera();
  }
  $$(".tab").forEach((t) => t.addEventListener("click", () => switchTab(t.dataset.tab)));
  $$("[data-jump]").forEach((b) => b.addEventListener("click", () => switchTab(b.dataset.jump)));
  $("#quickScanBtn")?.addEventListener("click", () => switchTab("scanner"));

  /* ---------- Rendu global ---------- */
  function renderAll() {
    const tickets = store.get(STORE_TICKETS, []);
    const feedbacks = store.get(STORE_FEEDBACK, []);
    const checks = store.get(STORE_CHECKS, {});

    $("#tabTicketsCount").textContent = tickets.length;
    $("#tabFeedbackCount").textContent = feedbacks.length;

    const totalReserved = EVENT.baseReserved + tickets.length;
    const pct = Math.min(100, Math.round((totalReserved / EVENT.capacity) * 100));
    const busCount = tickets.filter((t) => t.transport === "bus").length;
    const checkedCount = tickets.filter((t) => checks[t.code]).length;
    const avg = feedbacks.length ? (feedbacks.reduce((s, f) => s + (f.rating || 0), 0) / feedbacks.length).toFixed(1) : "—";

    $("#kpiTotal").textContent = fmt(totalReserved);
    $("#kpiCapacitySub").textContent = `sur ${fmt(EVENT.capacity)} places`;
    $("#kpiLocal").textContent = tickets.length;
    $("#kpiBusShare").textContent = `${busCount} en bus gratuit`;
    $("#kpiChecked").textContent = checkedCount;
    $("#kpiCheckedPct").textContent = tickets.length ? `${Math.round((checkedCount / tickets.length) * 100)}% des inscrits` : "0% des inscrits";
    $("#kpiRating").textContent = avg === "—" ? "—" : `${avg}/5`;
    $("#kpiFeedbackCount").textContent = `${feedbacks.length} avis reçu${feedbacks.length > 1 ? "s" : ""}`;

    $("#globalPct").textContent = `${pct}%`;
    const gBar = $("#globalBar");
    gBar.style.width = `${pct}%`;
    gBar.className = "bar__fill " + (pct >= 100 ? "full" : pct >= 85 ? "warn" : "");

    // Top 5 bus
    const sortedBuses = BUSES.map((b) => {
      const local = tickets.filter((t) => t.transport === "bus" && t.busId === b.id).length;
      const used = Math.min(EVENT.busCapacity, b.reserved + local);
      return { ...b, used, left: Math.max(0, EVENT.busCapacity - used) };
    }).sort((a, b) => b.used - a.used);

    $("#topBuses").innerHTML = sortedBuses.slice(0, 5).map((b) => `
      <div class="mini-row">
        <span class="bus-card__num">${b.id}</span>
        <div>
          <b>${esc(b.locality)} · ${esc(b.departure)}</b>
          <small>${b.used}/${EVENT.busCapacity} places · Resp. ${esc(b.contact)}</small>
        </div>
        <b>${b.left} libres</b>
      </div>`).join("");

    // Dernières réservations
    const recent = tickets.slice().reverse().slice(0, 5);
    $("#recentTickets").innerHTML = recent.length ? recent.map((t) => {
      const bus = BUSES.find((b) => b.id === t.busId);
      return `
      <div class="mini-row">
        <span class="mini-row__avatar">${t.photo ? `<img src="${t.photo}" alt="" />` : esc((t.prenom[0] || "") + (t.nom[0] || ""))}</span>
        <div>
          <b>${esc(t.prenom)} ${esc(t.nom)}</b>
          <small>${esc(t.code)} · ${bus ? "Bus " + esc(bus.locality) : "Propres moyens"}</small>
        </div>
        <span class="pill ${checks[t.code] ? "pill--ok" : "pill--wait"}">${checks[t.code] ? "Validé" : "En attente"}</span>
      </div>`;
    }).join("") : '<p class="empty">Aucune réservation locale. Utilisez « + Données démo » pour tester.</p>';

    renderTicketsTable(tickets, checks);
    renderBusesAdmin(tickets);
    renderFeedbacks(feedbacks);
    renderScanLog();
  }

  /* ---------- Table des inscrits ---------- */
  const busFilter = $("#filterBus");
  BUSES.forEach((b) => {
    const o = document.createElement("option");
    o.value = String(b.id);
    o.textContent = `Bus ${b.id} · ${b.locality}`;
    busFilter.appendChild(o);
  });

  function renderTicketsTable(tickets, checks) {
    const q = ($("#searchTickets").value || "").trim().toLowerCase();
    const bf = $("#filterBus").value;
    const sf = $("#filterStatus").value;

    const list = tickets.slice().reverse().filter((t) => {
      if (q && !`${t.prenom} ${t.nom} ${t.phone} ${t.code}`.toLowerCase().includes(q)) return false;
      if (bf === "self" && t.transport !== "self") return false;
      if (bf && bf !== "self" && String(t.busId) !== bf) return false;
      const isChecked = Boolean(checks[t.code]);
      if (sf === "checked" && !isChecked) return false;
      if (sf === "pending" && isChecked) return false;
      return true;
    });

    $("#ticketsEmpty").classList.toggle("hidden", list.length > 0);
    $("#ticketsTbody").innerHTML = list.map((t) => {
      const bus = BUSES.find((b) => b.id === t.busId);
      const checkedAt = checks[t.code];
      return `
      <tr>
        <td><b>${esc(t.prenom)} ${esc(t.nom)}</b></td>
        <td>+221 ${fmtPhone(t.phone)}</td>
        <td><code>${esc(t.code)}</code></td>
        <td>${bus ? `Bus ${bus.id} · ${esc(bus.locality)}` : "Propres moyens"}</td>
        <td><span class="pill ${checkedAt ? "pill--ok" : "pill--wait"}">${checkedAt ? "Validé " + new Date(checkedAt).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }) : "En attente"}</span></td>
        <td>
          <div style="display:flex;gap:6px;flex-wrap:wrap">
            <button type="button" class="btn btn--sm ${checkedAt ? "btn--light" : "btn--green"}" data-toggle-check="${esc(t.code)}">${checkedAt ? "Annuler" : "Valider"}</button>
            <a class="btn btn--sm btn--wa" href="https://wa.me/221${esc(t.phone)}?text=${encodeURIComponent(`Salam aleykoum ${t.prenom}, votre billet ${t.code} pour le Concours Nafar Al Qur'aan est confirmé.`)}" target="_blank" rel="noopener">WhatsApp</a>
            <button type="button" class="btn btn--sm btn--danger" data-del-ticket="${esc(t.code)}">Suppr.</button>
          </div>
        </td>
      </tr>`;
    }).join("");
  }

  ["#searchTickets", "#filterBus", "#filterStatus"].forEach((s) => $(s).addEventListener("input", renderAll));

  $("#ticketsTbody").addEventListener("click", (e) => {
    const chk = e.target.closest("[data-toggle-check]");
    if (chk) {
      const code = chk.dataset.toggleCheck;
      const checks = store.get(STORE_CHECKS, {});
      if (checks[code]) delete checks[code];
      else checks[code] = new Date().toISOString();
      store.set(STORE_CHECKS, checks);
      renderAll();
      toast(checks[code] ? `Entrée validée : ${code}` : `Validation annulée : ${code}`);
      return;
    }
    const del = e.target.closest("[data-del-ticket]");
    if (del) {
      const code = del.dataset.delTicket;
      const tickets = store.get(STORE_TICKETS, []).filter((t) => t.code !== code);
      store.set(STORE_TICKETS, tickets);
      renderAll();
      toast(`Billet supprimé : ${code}`);
    }
  });

  /* ---------- Gestion des 15 Bus ---------- */
  function renderBusesAdmin(tickets) {
    $("#busAdminGrid").innerHTML = BUSES.map((b) => {
      const local = tickets.filter((t) => t.transport === "bus" && t.busId === b.id).length;
      const used = Math.min(EVENT.busCapacity, b.reserved + local);
      const pct = Math.round((used / EVENT.busCapacity) * 100);
      const left = Math.max(0, EVENT.busCapacity - used);
      const waMsg = `Salam ${b.contact}, point sur le bus ${b.id} (${b.locality}, départ ${b.departure}) : ${used}/${EVENT.busCapacity} places réservées.`;
      return `
      <article class="bus-card">
        <div class="bus-card__head">
          <b>${esc(b.locality)}</b>
          <span class="bus-card__num">Ligne ${b.id}</span>
        </div>
        <small>Départ : <b>${esc(b.departure)}</b> · ${esc(b.meetingPoint)}</small>
        <small>Responsable : ${esc(b.contact)} · +221 ${fmtPhone(b.phone)}</small>
        <div class="bar"><div class="bar__fill ${pct >= 100 ? "full" : pct >= 85 ? "warn" : ""}" style="width:${pct}%"></div></div>
        <small><b>${used}/${EVENT.busCapacity}</b> réservées (${left} libre${left > 1 ? "s" : ""})</small>
        <div class="bus-card__btns">
          <a class="btn btn--light btn--sm" href="tel:+221${b.phone}">Appeler</a>
          <a class="btn btn--wa btn--sm" href="https://wa.me/221${b.phone}?text=${encodeURIComponent(waMsg)}" target="_blank" rel="noopener">WhatsApp</a>
        </div>
      </article>`;
    }).join("");
  }

  /* ---------- Avis & Feedbacks ---------- */
  function renderFeedbacks(feedbacks) {
    const labels = { 1: "Difficile", 2: "Moyen", 3: "Bien", 4: "Très facile", 5: "Excellent" };
    $("#feedbackList").innerHTML = feedbacks.length ? feedbacks.slice().reverse().map((f) => `
      <div class="mini-row">
        <span class="mini-row__avatar">${f.rating}/5</span>
        <div>
          <b>${labels[f.rating] || "Avis"} · ${esc(f.code || "Anonyme")}</b>
          <small>${esc(f.text || "Aucun commentaire écrit.")}</small>
        </div>
        <small>${new Date(f.at).toLocaleDateString("fr-FR")}</small>
      </div>`).join("") : '<p class="empty">Aucun avis utilisateur enregistré pour le moment.</p>';
  }

  $("#clearFeedbackBtn").addEventListener("click", () => {
    store.set(STORE_FEEDBACK, []);
    renderAll();
    toast("Avis effacés");
  });

  /* ---------- Scanner QR & Contrôle d'entrée ---------- */
  let camStream = null;
  let camTimer = null;

  async function startCamera() {
    if (!navigator.mediaDevices?.getUserMedia) {
      toast("Caméra non disponible sur ce navigateur. Utilisez le champ de saisie.");
      return;
    }
    try {
      camStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
      const video = $("#camVideo");
      video.srcObject = camStream;
      video.hidden = false;
      $("#camPlaceholder").hidden = true;
      await video.play();
      $("#toggleCamBtn").textContent = "Arrêter la caméra";

      if ("BarcodeDetector" in window) {
        const detector = new BarcodeDetector({ formats: ["qr_code"] });
        camTimer = setInterval(async () => {
          if (!camStream) return;
          try {
            const codes = await detector.detect(video);
            if (codes.length && codes[0].rawValue) {
              verifyCodeInput(codes[0].rawValue);
            }
          } catch {}
        }, 700);
      } else {
        toast("Caméra active (détection auto non supportée sur ce navigateur : saisissez le code NAF26).");
      }
    } catch {
      toast("Impossible d'accéder à la caméra.");
    }
  }

  function stopCamera() {
    if (camTimer) { clearInterval(camTimer); camTimer = null; }
    if (camStream) { camStream.getTracks().forEach((t) => t.stop()); camStream = null; }
    $("#camVideo").hidden = true;
    $("#camPlaceholder").hidden = false;
    $("#toggleCamBtn").textContent = "Activer la caméra";
  }

  $("#toggleCamBtn").addEventListener("click", () => (camStream ? stopCamera() : startCamera()));

  function extractCode(raw) {
    const s = String(raw || "").trim().toUpperCase();
    const m = s.match(/NAF26-[A-Z0-9]{3}-[A-Z0-9]{3}/);
    return m ? m[0] : s;
  }

  function verifyCodeInput(raw) {
    const code = extractCode(raw);
    if (!code) return;
    const tickets = store.get(STORE_TICKETS, []);
    const checks = store.get(STORE_CHECKS, {});
    const log = store.get(STORE_SCANLOG, []);
    const t = tickets.find((x) => x.code.toUpperCase() === code);
    const box = $("#scanResult");

    if (!t) {
      box.className = "scan-result scan-result--err";
      box.innerHTML = `<b>BILLET INCONNU</b><p>Aucun billet trouvé pour le code <code>${esc(code)}</code>.</p>`;
      log.unshift({ code, status: "Inconnu", at: new Date().toISOString() });
    } else if (checks[t.code]) {
      const bus = BUSES.find((b) => b.id === t.busId);
      box.className = "scan-result scan-result--warn";
      box.innerHTML = `<b>DÉJÀ SCANNÉ</b><p>${esc(t.prenom)} ${esc(t.nom)} (${esc(t.code)}) a déjà été validé à ${new Date(checks[t.code]).toLocaleTimeString("fr-FR")}.</p><p>${bus ? `Bus ${bus.id} · ${esc(bus.locality)}` : "Propres moyens"}</p>`;
      log.unshift({ code: t.code, name: `${t.prenom} ${t.nom}`, status: "Doublon", at: new Date().toISOString() });
    } else {
      checks[t.code] = new Date().toISOString();
      store.set(STORE_CHECKS, checks);
      const bus = BUSES.find((b) => b.id === t.busId);
      box.className = "scan-result scan-result--ok";
      box.innerHTML = `<b>BILLET VALIDE ✓</b><p><b>${esc(t.prenom)} ${esc(t.nom)}</b> · ${esc(t.code)}</p><p>${bus ? `Bus gratuit ${bus.id} · ${esc(bus.locality)}` : "Par ses propres moyens"}</p>`;
      log.unshift({ code: t.code, name: `${t.prenom} ${t.nom}`, status: "Valide", at: new Date().toISOString() });
      toast(`Entrée validée : ${t.prenom} ${t.nom}`);
    }

    store.set(STORE_SCANLOG, log.slice(0, 15));
    renderAll();
  }

  function renderScanLog() {
    const log = store.get(STORE_SCANLOG, []);
    $("#scanLog").innerHTML = log.length ? log.slice(0, 6).map((l) => `
      <div class="mini-row">
        <div><b>${esc(l.code)}</b><small>${esc(l.name || "Code non reconnu")} · ${new Date(l.at).toLocaleTimeString("fr-FR")}</small></div>
        <span class="pill ${l.status === "Valide" ? "pill--ok" : "pill--wait"}">${esc(l.status)}</span>
      </div>`).join("") : '<p class="empty">Aucun scan effectué.</p>';
  }

  $("#manualScanForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const inp = $("#manualCode");
    verifyCodeInput(inp.value);
    inp.value = "";
  });

  /* ---------- Export CSV & Données démo ---------- */
  $("#exportCsvBtn").addEventListener("click", () => {
    const tickets = store.get(STORE_TICKETS, []);
    const checks = store.get(STORE_CHECKS, {});
    if (!tickets.length) return toast("Aucun inscrit à exporter.");
    const rows = [["Code", "Prénom", "Nom", "Téléphone", "Transport", "Bus", "Validé à l'entrée", "Date création"]];
    tickets.forEach((t) => {
      const bus = BUSES.find((b) => b.id === t.busId);
      rows.push([t.code, t.prenom, t.nom, `+221 ${t.phone}`, t.transport, bus ? `${bus.id} - ${bus.locality}` : "Propres moyens", checks[t.code] || "Non", t.createdAt]);
    });
    const csv = "\uFEFF" + rows.map((r) => r.map((v) => `"${String(v ?? "").replace(/"/g, '""')}"`).join(";")).join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    a.download = `inscrits-nafar-2026-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    toast("Export CSV téléchargé.");
  });

  $("#seedDemoBtn").addEventListener("click", () => {
    const existing = store.get(STORE_TICKETS, []);
    const samples = [
      { code: "NAF26-A1B-C2D", prenom: "Fatou", nom: "Diop", phone: "771234567", transport: "bus", busId: 2, createdAt: new Date().toISOString() },
      { code: "NAF26-E3F-G4H", prenom: "Moussa", nom: "Ndiaye", phone: "784561230", transport: "bus", busId: 8, createdAt: new Date().toISOString() },
      { code: "NAF26-J5K-L6M", prenom: "Aïssatou", nom: "Fall", phone: "769876543", transport: "self", busId: null, createdAt: new Date().toISOString() },
    ];
    const codes = new Set(existing.map((t) => t.code));
    const added = samples.filter((s) => !codes.has(s.code));
    store.set(STORE_TICKETS, existing.concat(added));
    const fb = store.get(STORE_FEEDBACK, []);
    if (!fb.length) {
      store.set(STORE_FEEDBACK, [{ rating: 5, text: "Très simple, j'ai réservé mon bus pour Thiès en 30 secondes.", code: "NAF26-A1B-C2D", at: new Date().toISOString() }]);
    }
    renderAll();
    toast(added.length ? `${added.length} inscrits de test ajoutés.` : "Les données démo sont déjà présentes.");
  });

  renderAll();
})();
