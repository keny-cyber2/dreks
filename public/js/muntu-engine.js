(function () {
    'use strict';
    const DEFAULT_RESPONSES = [
        { q: ["bonjour", "salut", "hello", "coucou"], r: ["Salut ! Je suis Dreks, ton assistant local. Pose-moi une question ou teste du JS dans le mini-IDE 💻", "Bonjour ! Prêt à coder ?"] },
        { q: ["aide", "help", "comment", "marche"], r: ["Je peux répondre à tes questions et tester du code JavaScript. Ouvre le menu ➕ en bas à gauche pour lancer le mini-IDE."] },
        { q: ["merci", "thanks", "ok"], r: ["Avec plaisir ! 🌿", "De rien 😊"] }
    ];
    function nettoyer(t) { return (t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9\s]/g,"").replace(/\s+/g," ").trim(); }
    function similarite(a,b) { const A=new Set(a.split(" ").filter(w=>w.length>1)), B=new Set(b.split(" ").filter(w=>w.length>1)); if(!A.size||!B.size)return 0; let c=0; for(const w of A) if(B.has(w))c++; return c/Math.max(A.size,B.size); }
    function getBotResponse(msg) {
        const m = nettoyer(msg);
        if (!m) return "Je n'ai pas compris... Essaie autrement ✨";
        let best=0, rep=null;
        for (const item of DEFAULT_RESPONSES) for (const q of item.q) {
            const s = similarite(m, nettoyer(q)) + ((m.includes(q)||q.includes(m))?0.5:0);
            if (s>best){best=s; rep=item.r[Math.floor(Math.random()*item.r.length)];}
        }
        if (best>=0.4 && rep) return rep;
        return "Je n'ai pas compris... Essaie autrement 🌿 (Astuce : utilise le mini-IDE pour tester du JS)";
    }
    window.DreksEngine = {
        getBotResponse,
        nettoyer,
        preprocessCustomTags(html) {
            if (!html) return "";
            html = html.replace(/<shell(?:\s+lang="([^"]*)")?>([\s\S]*?)<\/shell>/gi, (m, lang, code) => {
                let clean = window.MuntuHighlight ? window.MuntuHighlight.cleanCode(code) : code;
                let hl = window.MuntuHighlight ? window.MuntuHighlight.highlight(clean, lang||'javascript') : clean;
                return `<div class="muntu-shell"><div class="shell-header"><div class="shell-dots"><span></span><span></span><span></span></div><span class="shell-lang">${lang||'js'}</span></div><pre class="shell-content"><code>${hl}</code></pre></div>`;
            });
            return html;
        }
    };
})();
