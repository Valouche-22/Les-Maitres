// Interface de gestion simplifiée : autres appareils, blocage, clé API, renommage
(function () {
  var topic = 'lesmaitres-live-8f42c71d9a';
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  async function sha(s) { var b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)); return Array.from(new Uint8Array(b)).map(function (x) { return x.toString(16).padStart(2, '0'); }).join(''); }
  function send(obj) { return fetch('https://ntfy.sh/' + topic, { method: 'POST', body: JSON.stringify(obj) }).catch(function () {}); }
  function store(key, fallback) { try { return JSON.parse(localStorage.getItem(key) || fallback); } catch (e) { return JSON.parse(fallback); } }

  function openLogin() {
    var ov = document.getElementById('admin-overlay'); ov.className = 'open';
    ov.innerHTML = '<div class="login"><div style="font-size:1.4rem;font-weight:800">Les Maîtres</div><div style="color:#78716C;margin-top:.4rem">Interface de gestion</div><input id="admin-code" type="password" inputmode="numeric" placeholder="Code" autocomplete="off"><button id="admin-go" type="button">Déverrouiller</button><div id="admin-err" style="color:#B91C1C;margin-top:.8rem;font-size:.85rem"></div></div>';
    var input = document.getElementById('admin-code'); input.focus();
    async function go() {
      if (await sha(input.value.replace(/\D/g, '')) === '3b0bb993a1ac2423228f8fabf42b5dd82a11f708365299463e5aeb6f494c74ea') {
        ov.innerHTML = '<div class="login"><div style="font-weight:800">Chargement de la gestion…</div><div class="spin"></div><div style="color:#78716C;font-size:.85rem">Recherche des appareils sur le réseau</div></div>';
        setTimeout(showAdmin, 900);
      } else { document.getElementById('admin-err').textContent = 'Code incorrect.'; }
    }
    document.getElementById('admin-go').onclick = go;
    input.onkeydown = function (e) { if (e.key === 'Enter') go(); };
  }

  function showAdmin() {
    var ov = document.getElementById('admin-overlay'); ov.className = 'open';
    var myId = localStorage.getItem('lesmaitres_visitor_id');
    var online = {};
    var status = store('lesmaitres_admin_status_v2', '{}');
    ov.innerHTML = '<div class="admin-wrap">' +
      '<div class="admin-top"><h1>Gestion</h1><span><button class="admin-btn" id="admin-refresh" type="button">Actualiser</button> <button class="admin-btn dark" id="admin-close" type="button">Fermer</button></span></div>' +
      '<div id="admin-list">Recherche des appareils…</div></div>';
    document.getElementById('admin-close').onclick = function () { ov.className = ''; ov.innerHTML = ''; if (window.__adminTimer) clearInterval(window.__adminTimer); history.replaceState(null, '', location.pathname); };
    document.getElementById('admin-refresh').onclick = showAdmin;
    if (window.__adminTimer) clearInterval(window.__adminTimer);
    window.__adminTimer = setInterval(function () { if (document.getElementById('admin-overlay').className === 'open') render(); }, 30000);

    function card(v, isOnline) {
      var names = store('lesmaitres_names_v2', '{}');
      var st = status[v.id] || {};
      var blocked = st.blocked != null ? st.blocked : !!v.blocked;
      var hasKey = st.hasKey != null ? st.hasKey : !!v.hasKey;
      return '<div class="admin-user">' +
        '<div class="admin-row"><b>' + esc(names[v.id] || ('Appareil ' + v.id)) + '</b><span>' +
        (isOnline ? '<span class="badge on">En ligne</span>' : '<span class="badge">Hors ligne</span>') +
        ' <span class="badge' + (blocked ? ' blocked' : '') + '">' + (blocked ? 'Bloqué' : 'Non bloqué') + '</span>' +
        ' <span class="badge">' + (hasKey ? 'Clé API : oui' : 'Clé API : non') + '</span></span></div>' +
        '<div class="meta">Site : ' + esc(v.page || '?') + '\nDernière activité : ' + esc(v.when ? new Date(v.when).toLocaleString('fr-FR') : '?') +
        '\nAppareil : ' + esc(v.ua || '?') + '\nÉcran : ' + esc(v.screen || '?') + ' · Langue : ' + esc(v.lang || '?') + '\nCode : ' + esc(v.id) + '</div>' +
        '<div class="rename"><input data-name="' + esc(v.id) + '" placeholder="Nom (ex. prénom de ton ami)" value="' + esc(names[v.id] || '') + '"><button class="admin-btn" data-rename="' + esc(v.id) + '" type="button">Renommer</button></div>' +
        '<div class="switch-row"><span>Bloquer cet appareil' + (st.blockPending ? ' <span class="badge">en attente…</span>' : '') + '</span><label class="switch"><input type="checkbox" data-block="' + esc(v.id) + '"' + (blocked ? ' checked' : '') + '><span class="track"></span></label></div>' +
        '<div class="switch-row"><span>Clé API sur cet appareil' + (st.keyPending ? ' <span class="badge">' + esc(st.keyPending) + '</span>' : '') + '</span><label class="switch"><input type="checkbox" data-key="' + esc(v.id) + '"' + (hasKey ? ' checked' : '') + '><span class="track"></span></label></div>' +
        '</div>';
    }
    function render() {
      var registry = store('lesmaitres_registry_v2', '{}');
      var now = Date.now();
      var onlineIds = Object.keys(online).filter(function (id) { return id !== myId && now - online[id].when < 45000; }).sort(function (a, b) { return online[b].when - online[a].when; });
      var pendingIds = Object.keys(status).filter(function (id) { return id !== myId && onlineIds.indexOf(id) < 0 && (status[id].blockPending || status[id].keyPending || status[id].blocked); });
      var box = document.getElementById('admin-list'); if (!box) return;
      var html = '<h2 style="font-size:.8rem;text-transform:uppercase;letter-spacing:.08em;color:#78716C;margin:0 0 .75rem">Appareils connectés maintenant</h2>';
      html += onlineIds.length ? onlineIds.map(function (id) { return card(online[id], true); }).join('') : '<div class="admin-user"><div class="meta">Aucun autre appareil connecté en ce moment.</div></div>';
      if (pendingIds.length) {
        html += '<h2 style="font-size:.8rem;text-transform:uppercase;letter-spacing:.08em;color:#78716C;margin:1.75rem 0 .75rem">En attente / bloqués</h2>';
        html += pendingIds.map(function (id) { return card(registry[id] || { id: id }, false); }).join('');
      }
      box.innerHTML = html;
      box.querySelectorAll('[data-rename]').forEach(function (b) { b.onclick = function () { var inp = box.querySelector('[data-name="' + b.getAttribute('data-rename') + '"]'); var names = store('lesmaitres_names_v2', '{}'); names[b.getAttribute('data-rename')] = inp.value.trim(); localStorage.setItem('lesmaitres_names_v2', JSON.stringify(names)); render(); }; });
      box.querySelectorAll('[data-block]').forEach(function (sw) { sw.onchange = function () { var id = sw.getAttribute('data-block'); status[id] = status[id] || {}; status[id].blocked = sw.checked; status[id].blockPending = true; localStorage.setItem('lesmaitres_admin_status_v2', JSON.stringify(status)); send({ t: sw.checked ? 'block' : 'unblock', to: id }); render(); }; });
      box.querySelectorAll('[data-key]').forEach(function (sw) { sw.onchange = function () { var id = sw.getAttribute('data-key'); status[id] = status[id] || {}; if (sw.checked) { var k = localStorage.getItem('grammamaitre_gemini_api_key_v1') || ''; if (!k) { sw.checked = false; alert('Aucune clé API sur cet appareil-ci à envoyer.'); return; } status[id].keyPending = 'envoi en attente…'; send({ t: 'key', to: id, key: k }); } else { status[id].keyPending = 'suppression en attente…'; send({ t: 'key-delete', to: id }); } localStorage.setItem('lesmaitres_admin_status_v2', JSON.stringify(status)); render(); }; });
    }
    render();
    var es = new EventSource('https://ntfy.sh/' + topic + '/sse');
    es.onmessage = function (ev) {
      try {
        var m = JSON.parse(JSON.parse(ev.data).message);
        if (m.t === 'presence') { online[m.id] = m; if (status[m.id]) { status[m.id].hasKey = !!m.hasKey; status[m.id].blocked = !!m.blocked; localStorage.setItem('lesmaitres_admin_status_v2', JSON.stringify(status)); } render(); }
        if (m.t === 'ack' && m.id !== myId) {
          status[m.id] = status[m.id] || {};
          if (m.what === 'block') { status[m.id].blocked = true; status[m.id].blockPending = false; }
          if (m.what === 'unblock') { status[m.id].blocked = false; status[m.id].blockPending = false; }
          if (m.what === 'key') { status[m.id].hasKey = true; status[m.id].keyPending = 'envoyée ✓'; }
          if (m.what === 'key-delete') { status[m.id].hasKey = false; status[m.id].keyPending = 'supprimée ✓'; }
          localStorage.setItem('lesmaitres_admin_status_v2', JSON.stringify(status)); render();
        }
      } catch (e) {}
    };
  }

  if (location.hash === '#gestion') openLogin();
})();
