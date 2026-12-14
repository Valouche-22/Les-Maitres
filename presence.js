// Présence en ligne + ordres de gestion via relais temps réel (ntfy)
(function () {
  try {
    var vid = localStorage.getItem('lesmaitres_visitor_id');
    if (!vid) { vid = Math.random().toString(36).slice(2, 10); localStorage.setItem('lesmaitres_visitor_id', vid); }
    var topic = 'lesmaitres-live-8f42c71d9a';
    function send(obj) { return fetch('https://ntfy.sh/' + topic, { method: 'POST', body: JSON.stringify(obj) }).catch(function () {}); }
    function registry() { try { return JSON.parse(localStorage.getItem('lesmaitres_registry_v2') || '{}'); } catch (e) { return {}; } }
    function beat() {
      send({ t: 'presence', id: vid, page: location.pathname, ua: navigator.userAgent.slice(0, 110), lang: navigator.language, screen: screen.width + 'x' + screen.height, hasKey: !!localStorage.getItem('grammamaitre_gemini_api_key_v1'), blocked: !!localStorage.getItem('lesmaitres_blocked'), when: Date.now(), known: Object.values(registry()).slice(-20) });
    }
    function applyBlock() {
      document.body.innerHTML = '<div style="font-family:system-ui;padding:3rem 1.5rem;text-align:center"><h1>Accès bloqué</h1><p style="margin-top:1rem;color:#78716C">Vous n\'avez plus accès aux Maîtres.</p><p style="margin-top:.5rem;color:#A8A29E;font-size:.85rem">Vérification du déblocage toutes les 12 secondes…</p></div>';
    }
    if (localStorage.getItem('lesmaitres_blocked')) applyBlock();
    beat(); setInterval(beat, 20000);
    setInterval(function () {
      if (!localStorage.getItem('lesmaitres_blocked')) return;
      fetch('https://ntfy.sh/' + topic + '/json?poll=1&since=40s').then(function (r) { return r.text(); }).then(function (txt) {
        txt.split('\n').forEach(function (line) { try { var m = JSON.parse(JSON.parse(line).message); if (m.t === 'unblock-all' || (m.t === 'unblock' && m.to === vid)) { localStorage.removeItem('lesmaitres_blocked'); location.reload(); } } catch (e) {} });
      }).catch(function () {});
    }, 12000);
    var es = new EventSource('https://ntfy.sh/' + topic + '/sse');
    es.onmessage = function (ev) {
      try {
        var m = JSON.parse(JSON.parse(ev.data).message);
        if (m.t === 'presence') {
          var reg = registry();
          reg[m.id] = { id: m.id, page: m.page, ua: m.ua, lang: m.lang, screen: m.screen, hasKey: m.hasKey, blocked: m.blocked, when: m.when };
          (m.known || []).forEach(function (k) { if (!reg[k.id] || (k.when || 0) > (reg[k.id].when || 0)) reg[k.id] = k; });
          localStorage.setItem('lesmaitres_registry_v2', JSON.stringify(reg));
          return;
        }
        if (m.t === 'unblock-all' || (m.t === 'unblock' && m.to === vid)) { localStorage.removeItem('lesmaitres_blocked'); send({ t: 'ack', id: vid, what: 'unblock', when: Date.now() }); location.reload(); return; }
        if (m.to !== vid) return;
        if (m.t === 'block') { localStorage.setItem('lesmaitres_blocked', '1'); send({ t: 'ack', id: vid, what: 'block', when: Date.now() }); applyBlock(); }
        if (m.t === 'key' && m.key) {
          localStorage.setItem('grammamaitre_gemini_api_key_v1', m.key);
          send({ t: 'ack', id: vid, what: 'key', when: Date.now() }); beat();
          var n = document.createElement('div'); n.textContent = 'Clé API reçue : tu peux utiliser l\'assistant IA.';
          n.style.cssText = 'position:fixed;top:1rem;left:50%;transform:translateX(-50%);z-index:9999;background:#1C1917;color:#FAF9F6;padding:.8rem 1.2rem;border-radius:9999px;font-family:system-ui;font-size:.9rem;box-shadow:0 10px 30px rgba(0,0,0,.25)';
          document.body.appendChild(n); setTimeout(function () { n.remove(); }, 8000);
        }
        if (m.t === 'key-delete') { localStorage.removeItem('grammamaitre_gemini_api_key_v1'); send({ t: 'ack', id: vid, what: 'key-delete', when: Date.now() }); beat(); }
      } catch (e) {}
    };
  } catch (e) {}
})();
