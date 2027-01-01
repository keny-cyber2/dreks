// ============================================================
// DREKS AI - v3
// ============================================================
(() => {
  "use strict";

  const $ = (s) => document.querySelector(s);
  const chat = $("#chat");
  const input = $("#input");
  const sendBtn = $("#sendBtn");
  const overlay = $("#overlay");
  const sidebar = $("#sidebar");
  const idePanel = $("#idePanel");

  let isBusy = false;

  // ---------- PWA ----------
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  }

  // ---------- INIT ----------
  function init() {
    $("#openSidebar").onclick = () => openPanel(sidebar);
    $("#openIDE").onclick = () => openPanel(idePanel);
    overlay.onclick = closeAllPanels;

    document.querySelectorAll("[data-close]").forEach((btn) => {
      btn.onclick = () => {
        const t = btn.dataset.close;
        if (t === "sidebar") sidebar.classList.remove("open");
        if (t === "ide") idePanel.classList.remove("open");
        updateOverlay();
      };
    });

    document.querySelectorAll(".chip").forEach((chip) => {
      chip.onclick = () => handleChip(chip.dataset.action);
    });

    $("#composer").addEventListener("submit", (e) => {
      e.preventDefault();
      sendMessage(input.value);
    });

    input.addEventListener("input", () => {
      input.style.height = "auto";
      input.style.height = Math.min(input.scrollHeight, 160) + "px";
      sendBtn.disabled = !input.value.trim() || isBusy;
    });

    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.shiftKey && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        sendMessage(input.value);
      }
    });

    $("#clearChat").onclick = () => {
      chat.innerHTML = "";
      renderHero();
    };

    $("#runIde").onclick = runIdeCode;
    $("#clearIde").onclick = () => {
      $("#ideCode").value = "";
      setIdeOutput("<span class='muted'>En attente…</span>");
    };
  }

  // ---------- PANELS ----------
  function updateOverlay() {
    const anyOpen = sidebar.classList.contains("open") || idePanel.classList.contains("open");
    overlay.classList.toggle("active", anyOpen);
  }
  function openPanel(panel) {
    sidebar.classList.remove("open");
    idePanel.classList.remove("open");
    panel.classList.add("open");
    overlay.classList.add("active");
  }
  function closeAllPanels() {
    sidebar.classList.remove("open");
    idePanel.classList.remove("open");
    overlay.classList.remove("active");
  }

  // ---------- CHIPS ----------
  function handleChip(action) {
    if (action === "hello") sendMessage("Bonjour");
    else if (action === "demo") sendMessage("console.log('Hello Dreks', 2 + 2)");
    else if (action === "ide") openPanel(idePanel);
  }

  // ---------- HERO ----------
  function renderHero() {
    chat.innerHTML = `
      <section class="hero" id="hero">
        <div class="logo-ring">
          <img src="/assets/logo.jpg" alt="Dreks" />
        </div>
        <h1>Bonjour, je suis <span>Dreks</span></h1>
        <p>Assistant local & testeur JavaScript. Posez une question ou collez du code.</p>
        <div class="quick-chips">
          <button class="chip" data-action="hello">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83"/></svg>
            <span>Saluer</span>
          </button>
          <button class="chip" data-action="demo">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M8 6L2 12l6 6M16 6l6 6-6 6"/></svg>
            <span>Tester console.log</span>
          </button>
          <button class="chip" data-action="ide">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="4" width="20" height="14" rx="2"/><path d="M8 20h8"/></svg>
            <span>Ouvrir l'IDE</span>
          </button>
        </div>
      </section>
    `;
    chat.querySelectorAll(".chip").forEach((chip) => {
      chip.onclick = () => handleChip(chip.dataset.action);
    });
  }

  // ---------- MESSAGES ----------
  function hideHero() {
    const h = document.getElementById("hero");
    if (h) h.remove();
  }

  function appendUser(text) {
    hideHero();
    const div = document.createElement("div");
    div.className = "msg user";
    const b = document.createElement("div");
    b.className = "bubble";
    b.textContent = text;
    div.appendChild(b);
    chat.appendChild(div);
    scrollBottom();
  }

  function appendBot(html) {
    const div = document.createElement("div");
    div.className = "msg bot";
    div.innerHTML = `
      <div class="bot-label"><span class="dot"></span>Dreks</div>
      <div class="bubble">${html}</div>
    `;
    chat.appendChild(div);
    scrollBottom();
  }

  function scrollBottom() {
    requestAnimationFrame(() => {
      chat.scrollTop = chat.scrollHeight;
    });
  }

  // ---------- LOGIQUE ----------
  const SMALL_TALK = [
    { keys: ["bonjour", "salut", "hello", "coucou", "hey"], replies: [
      "Bonjour. Que puis-je faire pour vous ?",
      "Salut. Prêt à tester du code ?"
    ]},
    { keys: ["merci", "thanks"], replies: ["Avec plaisir."] },
    { keys: ["qui es-tu", "qui es tu", "ton nom"], replies: ["Je suis Dreks, un assistant local. Je réponds hors-ligne et je peux exécuter du JavaScript."] }
  ];

  function looksLikeCode(text) {
    const t = text.trim();
    if (/^(js|test|run)\s*:/i.test(t)) return true;
    return /[{};]|=>|\bfunction\b|\bconst\b|\blet\b|\bconsole\./.test(t);
  }

  async function sendMessage(raw) {
    const text = (raw || "").trim();
    if (!text || isBusy) return;

    input.value = "";
    input.style.height = "auto";
    sendBtn.disabled = true;

    appendUser(text);

    const cleaned = text.replace(/^(js|test|run)\s*:/i, "").trim();

    isBusy = true;
    if (looksLikeCode(cleaned)) {
      await handleCodeInChat(cleaned);
    } else {
      await handleSmallTalk(text);
    }
    isBusy = false;
    sendBtn.disabled = !input.value.trim();
  }

  function handleSmallTalk(text) {
    const t = text.toLowerCase();
    let reply = null;
    for (const entry of SMALL_TALK) {
      if (entry.keys.some((k) => t.includes(k))) {
        reply = entry.replies[Math.floor(Math.random() * entry.replies.length)];
        break;
      }
    }
    if (!reply) {
      reply = "Je n'ai pas compris. Essayez une question simple, ou collez du code JavaScript (par exemple : console.log(2+2)).";
    }
    return new Promise((resolve) => {
      setTimeout(() => {
        appendBot(escapeHtml(reply));
        resolve();
      }, 220);
    });
  }

  async function handleCodeInChat(code) {
    const loader = document.createElement("div");
    loader.className = "msg bot";
    loader.innerHTML = `
      <div class="bot-label"><span class="dot"></span>Dreks</div>
      <div class="bubble">Exécution en cours…</div>
    `;
    chat.appendChild(loader);
    scrollBottom();

    let data;
    try {
      const res = await fetch("/api/run-js", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      });
      data = await res.json();
    } catch (err) {
      loader.remove();
      appendBot(escapeHtml("Erreur réseau : " + err.message));
      return;
    }

    loader.remove();

    const success = !!data.success;
    const body = success
      ? escapeHtml(data.stdout || "(sortie vide)")
      : escapeHtml(data.log || data.stderr || "Erreur inconnue");

    const statusLabel = success ? "Exécution réussie" : (data.phase || "erreur");
    const statusClass = success ? "status-ok" : "status-err";

    const card = document.createElement("div");
    card.className = "msg bot";
    card.innerHTML = `
      <div class="bot-label"><span class="dot"></span>Dreks · Console</div>
      <div class="console-card">
        <div class="console-head">
          <div class="console-dots"><span></span><span></span><span></span></div>
          <span>node · javascript</span>
        </div>
        <div class="console-body ${success ? "ok" : "err"}">${body}</div>
        <div class="console-meta">
          <span class="${statusClass}">${escapeHtml(statusLabel)}</span>
          <span>exit ${data.exitCode ?? "?"}</span>
        </div>
      </div>
    `;
    chat.appendChild(card);
    scrollBottom();
  }

  // ---------- IDE ----------
  function setIdeOutput(html) {
    $("#ideOutput").innerHTML = html;
  }

  async function runIdeCode() {
    const code = $("#ideCode").value;
    if (!code.trim()) {
      setIdeOutput("<span class='err'>Code vide.</span>");
      return;
    }
    setIdeOutput("<span class='muted'>Exécution…</span>");
    try {
      const res = await fetch("/api/run-js", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      });
      const data = await res.json();
      if (data.success) {
        setIdeOutput(
          `<span class='ok'>Succès</span>\n\n` +
          escapeHtml(data.stdout || "(sortie vide)") +
          (data.stderr ? `\n\n<span class='err'>stderr :\n${escapeHtml(data.stderr)}</span>` : "")
        );
      } else {
        setIdeOutput(
          `<span class='err'>Erreur (${escapeHtml(data.phase || "inconnu")})</span>\n\n` +
          escapeHtml(data.log || data.stderr || "Aucun log")
        );
      }
    } catch (e) {
      setIdeOutput(`<span class='err'>Erreur réseau : ${escapeHtml(e.message)}</span>`);
    }
  }

  // ---------- HELPERS ----------
  function escapeHtml(s) {
    return String(s ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  document.addEventListener("DOMContentLoaded", init);
})();
