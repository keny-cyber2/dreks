// ============================================================
// DREKS AI - Frontend principal (chat + IDE)
// ============================================================
(function () {
  "use strict";

  var $ = function (s) { return document.querySelector(s); };
  var chat = $("#chat");
  var input = $("#input");
  var sendBtn = $("#sendBtn");
  var overlay = $("#overlay");
  var sidebar = $("#sidebar");
  var idePanel = $("#idePanel");
  var ideLang = $("#ideLang");
  var ideCode = $("#ideCode");
  var ideOutput = $("#ideOutput");
  var runIdeLabel = $("#runIdeLabel");

  var isBusy = false;

  // ---------- PWA ----------
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("/sw.js").catch(function () {});
  }

  // ---------- INIT ----------
  function init() {
    $("#openSidebar").onclick = function () { openPanel(sidebar); };
    $("#openIDE").onclick = function () { openPanel(idePanel); };
    overlay.onclick = closeAllPanels;

    document.querySelectorAll("[data-close]").forEach(function (btn) {
      btn.onclick = function () {
        var t = btn.getAttribute("data-close");
        if (t === "sidebar") sidebar.classList.remove("open");
        if (t === "ide") idePanel.classList.remove("open");
        updateOverlay();
      };
    });

    document.querySelectorAll(".chip").forEach(function (chip) {
      chip.onclick = function () { handleChip(chip.getAttribute("data-action")); };
    });

    $("#composer").addEventListener("submit", function (e) {
      e.preventDefault();
      sendMessage(input.value);
    });

    input.addEventListener("input", function () {
      input.style.height = "auto";
      input.style.height = Math.min(input.scrollHeight, 160) + "px";
      sendBtn.disabled = !input.value.trim() || isBusy;
    });

    input.addEventListener("keydown", function (e) {
      if (e.key === "Enter" && !e.shiftKey && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        sendMessage(input.value);
      }
    });

    $("#clearChat").onclick = function () {
      chat.innerHTML = "";
      renderHero();
    };

    $("#runIde").onclick = runIdeAction;
    $("#clearIde").onclick = function () {
      ideCode.value = "";
      setIdeOutput('<span class="muted">En attente…</span>');
    };

    // changer le label du bouton quand le langage change
    ideLang.addEventListener("change", function () {
      runIdeLabel.textContent = ideLang.value === "javascript" ? "Exécuter" : "Analyser";
    });

    // Tab = indentation
    ideCode.addEventListener("keydown", function (e) {
      if (e.key === "Tab") {
        e.preventDefault();
        var s = ideCode.selectionStart;
        var end = ideCode.selectionEnd;
        ideCode.value = ideCode.value.substring(0, s) + "  " + ideCode.value.substring(end);
        ideCode.selectionStart = ideCode.selectionEnd = s + 2;
      }
    });

    // charger dernier code IDE sauvegardé
    try {
      var saved = localStorage.getItem("dreks_ide_code");
      if (saved) ideCode.value = saved;
    } catch (e) {}
  }

  // ---------- PANELS ----------
  function updateOverlay() {
    var anyOpen = sidebar.classList.contains("open") || idePanel.classList.contains("open");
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
    else if (action === "demo") sendMessage("def calcul(a, b):\n    return a + b");
    else if (action === "ide") openPanel(idePanel);
  }

  // ---------- HERO ----------
  function renderHero() {
    chat.innerHTML = ''
      + '<section class="hero" id="hero">'
      + '  <div class="logo-ring"><img src="/assets/logo.jpg" alt="Dreks" /></div>'
      + '  <h1>Bonjour, je suis <span>Dreks</span></h1>'
      + '  <p>Assistant local & analyseur de code. Posez une question ou collez du code Python / JavaScript.</p>'
      + '  <div class="quick-chips">'
      + '    <button class="chip" data-action="hello"><span>Saluer</span></button>'
      + '    <button class="chip" data-action="demo"><span>Analyser du code</span></button>'
      + '    <button class="chip" data-action="ide"><span>Ouvrir l\'IDE</span></button>'
      + '  </div>'
      + '</section>';
    chat.querySelectorAll(".chip").forEach(function (chip) {
      chip.onclick = function () { handleChip(chip.getAttribute("data-action")); };
    });
  }

  // ---------- MESSAGES ----------
  function hideHero() {
    var h = document.getElementById("hero");
    if (h) h.remove();
  }

  function appendUser(text) {
    hideHero();
    var div = document.createElement("div");
    div.className = "msg user";
    var b = document.createElement("div");
    b.className = "bubble";
    b.textContent = text;
    div.appendChild(b);
    chat.appendChild(div);
    scrollBottom();
  }

  function appendBot(html) {
    var div = document.createElement("div");
    div.className = "msg bot";
    div.innerHTML = '<div class="bot-label"><span class="dot"></span>Dreks</div>'
                  + '<div class="bubble">' + html + '</div>';
    chat.appendChild(div);
    scrollBottom();
  }

  function scrollBottom() {
    requestAnimationFrame(function () {
      chat.scrollTop = chat.scrollHeight;
    });
  }

  // ---------- SMALL TALK ----------
  var SMALL_TALK = [
    { keys: ["bonjour", "salut", "hello", "coucou", "hey"], replies: [
      "Bonjour. Que puis-je faire pour vous ?",
      "Salut. Prêt à analyser du code ?"
    ]},
    { keys: ["merci", "thanks"], replies: ["Avec plaisir."] },
    { keys: ["qui es-tu", "qui es tu", "ton nom"], replies: ["Je suis Dreks, un assistant local. Je réponds hors-ligne et j'analyse du Python et du JavaScript."] }
  ];

  function handleSmallTalk(text) {
    var t = text.toLowerCase();
    var reply = null;
    for (var i = 0; i < SMALL_TALK.length; i++) {
      var entry = SMALL_TALK[i];
      if (entry.keys.some(function (k) { return t.indexOf(k) !== -1; })) {
        reply = entry.replies[Math.floor(Math.random() * entry.replies.length)];
        break;
      }
    }
    if (!reply) {
      reply = "Je n'ai pas compris. Essayez une question simple, ou collez du code Python / JavaScript pour que je l'analyse.";
    }
    return new Promise(function (resolve) {
      setTimeout(function () {
        appendBot(escapeHtml(reply));
        resolve();
      }, 220);
    });
  }

  // ---------- DÉTECTION CODE ----------
  function looksLikeCode(text) {
    var t = text.trim();
    if (/^(js|test|run|py|python)\s*:/i.test(t)) return true;
    if (/[{};]|=>|\bfunction\b|\bconst\b|\blet\b|\bvar\b|\bconsole\.|\bwindow\.|\bdocument\./.test(t)) return true;
    if (/^\s*(def|class|import|from|if|elif|else|for|while|try|except|with|return|print)\b/m.test(t)) return true;
    if (/\bdef\s+\w+\s*\(/.test(t)) return true;
    return false;
  }

  // ---------- ENVOI MESSAGE ----------
  function sendMessage(raw) {
    var text = (raw || "").trim();
    if (!text || isBusy) return;

    input.value = "";
    input.style.height = "auto";
    sendBtn.disabled = true;
    isBusy = true;

    appendUser(text);

    var cleaned = text.replace(/^(js|test|run|py|python)\s*:/i, "").trim();

    var promise;
    if (looksLikeCode(cleaned)) {
      promise = analyzeCodeInChat(cleaned);
    } else {
      promise = handleSmallTalk(text);
    }

    promise.then(function () {
      isBusy = false;
      sendBtn.disabled = !input.value.trim();
    }, function () {
      isBusy = false;
      sendBtn.disabled = !input.value.trim();
    });
  }

  // ---------- ANALYSE CODE (chat) ----------
  function analyzeCodeInChat(code) {
    var loader = document.createElement("div");
    loader.className = "msg bot";
    loader.innerHTML = '<div class="bot-label"><span class="dot"></span>Dreks · Analyse</div>'
                     + '<div class="bubble">Analyse en cours…</div>';
    chat.appendChild(loader);
    scrollBottom();

    return new Promise(function (resolve) {
      var controller = new AbortController();
      var timer = setTimeout(function () { controller.abort(); }, 20000);

      fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: code }),
        signal: controller.signal
      })
        .then(function (r) { return r.json(); })
        .then(function (data) {
          clearTimeout(timer);
          loader.remove();
          renderAnalysis(data);
          resolve();
        })
        .catch(function (err) {
          clearTimeout(timer);
          loader.remove();
          appendBot(escapeHtml("Erreur réseau / timeout : " + err.message));
          resolve();
        });
    });
  }

  function renderAnalysis(data) {
    if (!data || data.error && !data.summary) {
      appendBot(escapeHtml("Analyse impossible : " + ((data && data.error) || "erreur inconnue")));
      return;
    }

    var lang = (data.language || "code").toUpperCase();
    var html = '<div style="font-size:11px;color:var(--muted);text-transform:uppercase;letter-spacing:.6px;font-weight:600;margin-bottom:8px;">' + escapeHtml(lang) + '</div>';

    // Résumé
    html += '<p style="margin-bottom:10px;">' + escapeHtml(data.summary || "") + '</p>';

    // Blocs
    if (data.blocks && data.blocks.length) {
      html += '<ul style="list-style:none;padding:0;margin:0 0 10px 0;">';
      var limit = Math.min(data.blocks.length, 30);
      for (var i = 0; i < limit; i++) {
        var b = data.blocks[i];
        html += '<li style="padding:4px 0;border-bottom:1px solid var(--border);font-size:13.5px;color:var(--text-dim);">' + escapeHtml(b.text) + '</li>';
      }
      if (data.blocks.length > 30) {
        html += '<li style="padding:4px 0;font-size:12px;color:var(--muted);">… et ' + (data.blocks.length - 30) + ' autres.</li>';
      }
      html += '</ul>';
    }

    // Bugs
    if (data.bugs && data.bugs.length) {
      html += '<div style="margin-top:12px;padding:10px;background:#1e1b16;border-left:3px solid #f59e0b;border-radius:8px;">';
      html += '<div style="font-size:12px;font-weight:700;color:#f59e0b;text-transform:uppercase;letter-spacing:.5px;margin-bottom:6px;">Bugs détectés (' + data.bugs.length + ')</div>';
      for (var j = 0; j < data.bugs.length; j++) {
        var bug = data.bugs[j];
        var color = bug.severity === "error" ? "#f85149" : (bug.severity === "warning" ? "#f59e0b" : "#8b5cf6");
        html += '<div style="padding:6px 0;border-bottom:1px solid #2a2521;font-size:13px;color:var(--text-dim);">';
        html += '<span style="color:' + color + ';font-weight:600;">' + bug.severity.toUpperCase() + '</span> ';
        html += 'Ligne ' + (bug.line || "?") + ' : ' + escapeHtml(bug.message);
        if (bug.fix) {
          html += '<div style="margin-top:3px;font-size:12px;color:var(--muted);">→ ' + escapeHtml(bug.fix) + '</div>';
        }
        html += '</div>';
      }
      html += '</div>';
    } else {
      html += '<div style="margin-top:8px;color:var(--ok);font-size:13px;">Aucun bug détecté.</div>';
    }

    appendBot(html);
  }

  // ---------- IDE ----------
  function setIdeOutput(html) {
    ideOutput.innerHTML = html;
  }

  function runIdeAction() {
    var code = ideCode.value;
    if (!code.trim()) {
      setIdeOutput('<span class="err">Code vide.</span>');
      return;
    }

    try {
      localStorage.setItem("dreks_ide_code", code);
    } catch (e) {}

    if (ideLang.value === "javascript") {
      setIdeOutput('<span class="muted">Exécution…</span>');

      fetch("/api/run-js", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: code })
      })
        .then(function (r) { return r.json(); })
        .then(function (data) {
          if (data.success) {
            var s = '<span class="ok">✔ Succès</span>\n\n';
            s += escapeHtml(data.stdout || "(sortie vide)");
            if (data.stderr) s += '\n\n<span class="err">stderr :\n' + escapeHtml(data.stderr) + '</span>';
            s += '\n\n<span class="muted">exit ' + (data.exitCode != null ? data.exitCode : "?") + '</span>';
            setIdeOutput(s);
          } else {
            setIdeOutput('<span class="err">✘ Erreur (' + escapeHtml(data.phase || "?") + ')</span>\n\n' + escapeHtml(data.log || data.stderr || "Erreur inconnue"));
          }
        })
        .catch(function (e) {
          setIdeOutput('<span class="err">Erreur réseau : ' + escapeHtml(e.message) + '</span>');
        });
    } else {
      // analyse Python (ou JS) via /api/analyze
      setIdeOutput('<span class="muted">Analyse…</span>');

      fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: code, lang: ideLang.value })
      })
        .then(function (r) { return r.json(); })
        .then(function (data) {
          if (data.error) {
            setIdeOutput('<span class="err">✘ ' + escapeHtml(data.error) + '</span>');
            return;
          }
          var s = '<span class="ok">Résumé</span>\n' + escapeHtml(data.summary || "") + '\n\n';
          if (data.blocks && data.blocks.length) {
            s += '<span class="ok">Détail</span>\n';
            data.blocks.slice(0, 40).forEach(function (b) {
              s += escapeHtml(b.text) + '\n';
            });
            if (data.blocks.length > 40) s += '… et ' + (data.blocks.length - 40) + ' autres.\n';
            s += '\n';
          }
          if (data.bugs && data.bugs.length) {
            s += '<span class="warn">Bugs (' + data.bugs.length + ')</span>\n';
            data.bugs.forEach(function (bug) {
              var cls = bug.severity === "error" ? "err" : (bug.severity === "warning" ? "warn" : "muted");
              s += '<span class="' + cls + '">[' + bug.severity.toUpperCase() + ']</span> Ligne ' + (bug.line || "?") + ' : ' + escapeHtml(bug.message) + '\n';
              if (bug.fix) s += '   → ' + escapeHtml(bug.fix) + '\n';
            });
          } else {
            s += '<span class="ok">Aucun bug détecté.</span>';
          }
          setIdeOutput(s);
        })
        .catch(function (e) {
          setIdeOutput('<span class="err">Erreur réseau : ' + escapeHtml(e.message) + '</span>');
        });
    }
  }

  // ---------- HELPERS ----------
  function escapeHtml(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#039;");
  }

  document.addEventListener("DOMContentLoaded", init);
})();
