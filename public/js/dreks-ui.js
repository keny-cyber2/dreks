// ============================================================
// DREKS UI + MINI-IDE
// ============================================================
const DreksUI = (function () {
    let isTyping = false;
    const history = [];
    let histIdx = -1;

    function initUI() {
        const input = document.getElementById('userInput');
        const sendBtn = document.getElementById('sendBtn');
        if (!input || !sendBtn) return;
        input.addEventListener('input', () => {
            input.style.height = 'auto';
            input.style.height = Math.min(input.scrollHeight, 180) + 'px';
            sendBtn.disabled = !input.value.trim();
        });
        input.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSendClick(); }
            if (e.key === 'ArrowUp' && histIdx > 0) { histIdx--; input.value = history[histIdx]; }
            if (e.key === 'ArrowDown' && histIdx < history.length - 1) { histIdx++; input.value = history[histIdx]; }
        });
    }

    function handleSendClick() {
        const input = document.getElementById('userInput');
        const text = input.value.trim();
        if (!text || isTyping) return;
        history.push(text);
        histIdx = history.length;
        input.value = '';
        input.style.height = 'auto';
        document.getElementById('sendBtn').disabled = true;
        appendUserBubble(text);
        setTimeout(() => botReply(text), 300);
    }

    function appendUserBubble(text) {
        const chatBox = document.getElementById('chatBox');
        const speech = document.getElementById('speech');
        if (speech) speech.style.display = 'none';
        const bubble = document.createElement('div');
        bubble.className = 'bubble user';
        bubble.textContent = text;
        chatBox.appendChild(bubble);
        window.DreksScroll.smartScroll(chatBox);
    }

    function appendBotMessage(html) {
        const chatBox = document.getElementById('chatBox');
        const resp = document.createElement('div');
        resp.className = 'muntu-response';
        resp.innerHTML = `<div class="muntu-signature"><span class="dot"></span>Dreks</div><div class="muntu-response-text">${html}</div>`;
        chatBox.appendChild(resp);
        window.DreksScroll.smartScroll(chatBox);
    }

    function botReply(text) {
        isTyping = true;
        const chatBox = document.getElementById('chatBox');
        const thinking = document.createElement('div');
        thinking.className = 'muntu-response';
        thinking.innerHTML = '<div class="muntu-signature"><span class="dot"></span>Dreks</div><div class="thinking">Dreks réfléchit<span class="thinking-dots"><span></span><span></span><span></span></span></div>';
        chatBox.appendChild(thinking);
        window.DreksScroll.smartScroll(chatBox);

        setTimeout(() => {
            thinking.remove();
            let response = window.DreksEngine.getBotResponse(text);
            response = window.DreksEngine.preprocessCustomTags(response);
            appendBotMessage(response);
            isTyping = false;
        }, 600);
    }

    function toggleSidebar() {
        document.getElementById('sidebar').classList.toggle('open');
        document.getElementById('sidebarOverlay').classList.toggle('active');
    }
    function closeSidebar() {
        document.getElementById('sidebar').classList.remove('open');
        document.getElementById('sidebarOverlay').classList.remove('active');
    }
    function toggleAddMenu() {
        document.getElementById('addMenu').classList.toggle('open');
        document.getElementById('addMenuOverlay').classList.toggle('active');
    }
    function closeAddMenu() {
        document.getElementById('addMenu').classList.remove('open');
        document.getElementById('addMenuOverlay').classList.remove('active');
    }
    function openIDE() {
        closeAddMenu();
        document.getElementById('idePage').classList.add('open');
        document.getElementById('sidebarOverlay').classList.add('active');
    }
    function closeIDE() {
        document.getElementById('idePage').classList.remove('open');
        document.getElementById('sidebarOverlay').classList.remove('active');
    }
    function newChat() {
        const chatBox = document.getElementById('chatBox');
        chatBox.innerHTML = `<div id="speech"><div class="logo-wrapper"><img src="/assets/logo.jpg" alt="Dreks" id="logo"></div><div class="speech-text">Salut ! Je suis <strong>Dreks</strong><br><span class="subtitle">Pose ta question ou colle ton code JS dans le mini-IDE 💻</span></div></div>`;
        closeSidebar();
    }

    return {
        initUI,
        handleSendClick,
        toggleSidebar, closeSidebar,
        toggleAddMenu, closeAddMenu,
        openIDE, closeIDE,
        newChat
    };
})();

// ============================================================
// DREKS IDE - Exécution JS via Flask → Node
// ============================================================
const DreksIDE = (function () {
    async function run() {
        const code = document.getElementById('codeInput').value;
        const out = document.getElementById('consoleOutput');
        if (!code.trim()) { out.textContent = '⚠️ Code vide'; return; }
        out.textContent = '▶ Exécution...';
        try {
            const res = await fetch('/run_js', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ code })
            });
            const data = await res.json();
            if (data.success) {
                out.innerHTML = `<span style="color:#7ee787;">✅ Succès</span>\n\n<b>Sortie :</b>\n${escapeHtml(data.stdout || '(vide)')}\n${data.stderr ? `\n<b style="color:#ff7b72;">stderr :</b>\n${escapeHtml(data.stderr)}` : ''}`;
            } else {
                out.innerHTML = `<span style="color:#ff7b72;">❌ Erreur (${data.phase || 'inconnu'})</span>\n\n<b>Log :</b>\n${escapeHtml(data.log || data.stderr || 'Aucun log')}`;
            }
        } catch (e) {
            out.innerHTML = `<span style="color:#ff7b72;">❌ Erreur réseau :</span> ${escapeHtml(e.message)}`;
        }
    }
    function clear() {
        document.getElementById('codeInput').value = '';
        document.getElementById('consoleOutput').textContent = 'Prêt.';
    }
    function escapeHtml(t) {
        return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    }
    return { run, clear };
})();

window.addEventListener('DOMContentLoaded', () => {
    window.DreksScroll.init();
    DreksUI.initUI();
    console.log('✅ Dreks prêt.');
});
