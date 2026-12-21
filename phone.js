/* Wahid — manette téléphone */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var app = $('app'), CARD = 'assets/img/cards/', UI = 'assets/img/ui/';
  var CNAME = { r: 'Grenat', y: 'Safran', g: 'Émeraude', b: 'Bleu Majorelle' };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }
  function toast(t) { var e = $('toast'); e.textContent = t; e.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(function () { e.hidden = true; }, 2600); }
  var hapt = null;
  function iosTap() { try { if (!hapt) { hapt = document.createElement('label'); hapt.style.cssText = 'position:fixed;left:-99px;top:-99px;width:1px;height:1px;opacity:0;overflow:hidden'; var i = document.createElement('input'); i.type = 'checkbox'; i.setAttribute('switch', ''); hapt.appendChild(i); document.body.appendChild(hapt); } hapt.click(); } catch (e) {} }
  function vib(p) { if (navigator.vibrate) { try { navigator.vibrate(p); } catch (e) {} } else iosTap(); }

  var pid = null; try { pid = new URLSearchParams(location.search).get('pid'); } catch (e) {}
  if (!pid) pid = ls('wh_pid'); if (!pid) { pid = 'p' + Math.random().toString(36).slice(2, 10); ls('wh_pid', pid); }
  var room = ''; try { room = (new URLSearchParams(location.search).get('r') || '').toUpperCase(); } catch (e) {}
  var myName = ls('wh_name') || '';
  var myPhoto = ls('wh_photo') || '';
  // photo : l'élément est ajouté à la page (sinon certains iPhone ne renvoient rien),
  // l'image est réduite à 140 px pour partir vite, et elle s'affiche tout de suite
  var photoState = '', photoTry = null;
  function takePhoto(cb) {
    var old = document.getElementById('photoInput'); if (old) old.parentNode.removeChild(old);
    var inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*'; inp.setAttribute('capture', 'user'); inp.id = 'photoInput';
    inp.style.cssText = 'position:fixed;left:-200px;top:0;width:1px;height:1px;opacity:0';
    document.body.appendChild(inp);
    inp.onchange = function () {
      var f = inp.files && inp.files[0]; if (!f) return;
      photoState = 'prep'; if (cb.busy) cb.busy();
      var url = URL.createObjectURL(f), im = new Image();
      im.onload = function () {
        var s = Math.min(im.width, im.height), cv = document.createElement('canvas'); cv.width = cv.height = 140;
        cv.getContext('2d').drawImage(im, (im.width - s) / 2, (im.height - s) / 2, s, s, 0, 0, 140, 140);
        var d = cv.toDataURL('image/jpeg', 0.7); URL.revokeObjectURL(url);
        myPhoto = d; ls('wh_photo', d); photoState = 'send'; cb(d);
      };
      im.onerror = function () { photoState = ''; toast('Photo illisible, réessaie'); };
      im.src = url;
    };
    inp.click();
  }
  function photoSig(d) { return d ? d.length + ':' + d.slice(-24) : ''; }
  // renvoie la photo à la télé tant qu'elle ne l'a pas confirmée
  function sendPhoto() {
    clearInterval(photoTry); var n = 0;
    act('photo', { photo: myPhoto });
    photoTry = setInterval(function () {
      if (V && V.me && V.me.ph === photoSig(myPhoto)) { clearInterval(photoTry); return; }
      if (++n > 10) { clearInterval(photoTry); photoState = 'fail'; if (V && V.s === 'lobby') S.lobby(); return; }
      act('photo', { photo: myPhoto });
    }, 2500);
  }
  function photoStatus() {
    if (!myPhoto) return '';
    if (V && V.me && V.me.ph === photoSig(myPhoto)) { photoState = ''; return '<p class="phst ok">✓ Visible sur la télé</p>'; }
    if (photoState === 'fail') return '<p class="phst">La photo n\'est pas arrivée. Reprends-la.</p>';
    if (photoState === 'send' || photoState === 'prep') return '<p class="phst">Envoi à la télé…</p>';
    return '';
  }
  // confidentialité : accord avant la première photo, suppression possible à tout moment
  var PV = YF.PRIV;
  function privLine() { return '<p class="priv">' + PV.join + ' <a href="confidentialite.html" target="_blank" rel="noopener">' + PV.link + '</a></p>'; }
  function delBtn() { return myPhoto ? '<button class="btn link" id="phDel">' + PV.del + '</button>' : ''; }
  function askPhoto(cb) {
    if (ls('wh_photo_ok') === '1') return takePhoto(cb);
    var o = document.createElement('div'); o.id = 'privAsk';
    o.innerHTML = '<div class="frame"><h2>' + PV.askT + '</h2><p class="sub">' + PV.ask + '</p><button class="btn" id="paYes">' + PV.yes + '</button><button class="btn ghost" id="paNo">' + PV.no + '</button><p class="priv"><a href="confidentialite.html" target="_blank" rel="noopener">' + PV.link + '</a></p></div>';
    document.body.appendChild(o);
    var close = function () { if (o.parentNode) o.parentNode.removeChild(o); };
    $('paYes').onclick = function () { ls('wh_photo_ok', '1'); close(); takePhoto(cb); };
    $('paNo').onclick = close;
  }
  function delPhoto(after) {
    clearInterval(photoTry); myPhoto = ''; photoState = '';
    try { localStorage.removeItem('wh_photo'); localStorage.removeItem('wh_photo_ok'); } catch (e) {}
    act('photo', { photo: null }); toast(PV.deleted); after();
  }
  function photoHTML() { return '<div class="selfie">' + (myPhoto ? '<img src="' + myPhoto + '" alt="">' : '<span>📷</span>') + '</div>'; }
  var net = null, T = '', V = null, lastSeq = 0, gotView = false, recvAt = 0, timers = [];
  function act(t, o) { o = o || {}; o.t = t; o.pid = pid; if (net) net.publish(T + 'tv', o); }

  function connect() {
    T = YF.CONFIG.topic + room + '/';
    net = new YF.Net.Client({
      onStatus: function (ok) { $('netBar').hidden = ok; if (ok) act('hello'); },
      onMessage: function (topic, m) {
        if (topic !== T + 'p/' + pid || !m || m.t !== 'view') return;
        if (m.seq && m.seq <= lastSeq && m.seq > lastSeq - 1000) return;
        if (m.s === 'photo') { lastSeq = m.seq || lastSeq; if (m.photo) { myPhoto = m.photo; ls('wh_photo', m.photo); if (V && V.s === 'lobby') S.lobby(); } return; }
        if (m.s === 'oops') { lastSeq = m.seq || lastSeq; vib([120, 60, 120]); toast('Carte interdite ! Tu pioches ' + m.k + ' cartes'); return; }
        lastSeq = m.seq || lastSeq; gotView = true;
        var prev = V; V = m; recvAt = Date.now();
        // on ne redessine que si quelque chose a vraiment changé (sinon Chrome perd les appuis en cours)
        var key = viewKey(m);
        if (prev && key === lastKey && screenShown === m.s) return;
        lastKey = key;
        render(prev);
      }
    });
    net.subscribe(T + 'p/' + pid);
    setInterval(function () { act(gotView && Date.now() - recvAt < 20000 ? 'ping' : 'hello'); }, 8000);
  }
  function clearTimers() { timers.forEach(function (t) { clearInterval(t); }); timers = []; }

  /* ---------- écrans ---------- */
  var S = {};
  var lastKey = '', screenShown = '';
  function viewKey(m) { var c = {}; for (var k in m) if (k !== 'seq' && k !== 'left' && k !== 't') c[k] = m[k]; return JSON.stringify(c); }
  function render(prev) {
    screenShown = V ? V.s : '';
    if (!room) return renderCode();
    if (!V) { app.innerHTML = '<img class="logo" src="' + UI + 'logo.webp" alt=""><div class="frame"><h2>Connexion…</h2><p class="sub">Recherche de la partie <b>' + esc(room) + '</b></p></div>'; return; }
    clearTimers(); document.body.classList.remove('myturn');
    (S[V.s] || S.wait)(prev);
  }
  function renderCode() {
    app.innerHTML = '<img class="logo" src="' + UI + 'logo.webp" alt=""><div class="frame"><h2>Rejoindre une partie</h2><p class="sub">Entre le code affiché sur la télé</p><input class="inp code" id="code" maxlength="5" autocomplete="off"><button class="btn" id="go">Valider</button></div>';
    $('go').onclick = function () { var c = $('code').value.trim().toUpperCase(); if (c.length === 5) { room = c; history.replaceState(null, '', '?r=' + c); connect(); render(); } };
  }
  S.join = function () {
    app.innerHTML = '<img class="logo" src="' + UI + 'logo.webp" alt=""><div class="frame">' + photoHTML() + '<button class="btn ghost" id="ph">' + (myPhoto ? 'Changer ma photo' : 'Prends-toi en photo (facultatif)') + '</button><input class="inp" id="nm" maxlength="14" placeholder="Ton prénom" value="' + esc(myName) + '" style="margin-top:12px"><button class="btn" id="join">Rejoindre</button>' + delBtn() + privLine() + '</div><p class="sub">Partie ' + esc(room) + '</p>';
    $('ph').onclick = function () { var n = $('nm').value; var f = function () { myName = n; S.join(); $('nm').value = n; }; f.busy = function () {}; askPhoto(f); };
    if ($('phDel')) $('phDel').onclick = function () { var n = $('nm').value; myName = n; delPhoto(function () { S.join(); }); };
    var go = function () { var n = $('nm').value.trim(); if (!n) return toast('Écris ton prénom'); myName = n; ls('wh_name', n); act('join', { name: n, photo: myPhoto || null }); app.innerHTML = '<img class="logo" src="' + UI + 'logo.webp" alt=""><div class="frame"><h2>Connexion…</h2></div>'; };
    $('join').onclick = go; $('nm').onkeydown = function (e) { if (e.key === 'Enter') go(); };
  };
  S.full = function () { app.innerHTML = '<img class="logo" src="' + UI + 'logo.webp" alt=""><div class="frame"><h2>La partie est complète</h2><p class="sub">8 joueurs maximum</p></div>'; };
  S.started = function () { app.innerHTML = '<img class="logo" src="' + UI + 'logo.webp" alt=""><div class="frame"><h2>La partie a déjà commencé</h2><p class="sub">Attends la prochaine !</p></div>'; };
  S.wait = function () { app.innerHTML = '<img class="logo" src="' + UI + 'logo.webp" alt=""><div class="frame"><h2>Un instant…</h2></div>'; };
  function chips(list) {
    return '<div class="players">' + list.map(function (p) {
      return '<span class="chip' + (V.mode === 'duo' ? ' t' + p.team : '') + (p.turn ? ' turn' : '') + (p.said && p.n === 1 ? ' w' : '') + '">' + (V.mode === 'duo' ? '<i></i>' : '') + esc(p.name) + (p.bot ? ' 🤖' : '') + (V.s === 'play' ? ' <span class="n">' + p.n + '</span>' : '') + '</span>';
    }).join('') + '</div>';
  }
  S.lobby = function () {
    if (!myPhoto && V.me && V.me.ph && !S.lobby.asked) { S.lobby.asked = 1; act('getphoto'); }
    var v = V, s = v.set, h = '<img class="logo" src="' + UI + 'logo.webp" alt="">';
    h += '<div class="frame">' + photoHTML() + photoStatus() + '<h2>Salut ' + esc(v.me.name) + ' !</h2><button class="btn ghost" id="ph">' + (myPhoto ? 'Changer ma photo' : 'Ajouter ma photo') + '</button>' + delBtn() + chips(v.players);
    if (s.mode === 'duo') h += '<div class="teamPick"><button class="g' + (v.me.team === 0 ? ' on' : '') + '" id="tg">Équipe Émeraude</button><button class="b' + (v.me.team === 1 ? ' on' : '') + '" id="tb">Équipe Bleue</button></div>';
    h += '</div>';
    if (v.me.host) {
      h += '<div class="frame"><h2>Réglages</h2>' +
        '<div class="opt">Mode<div class="seg"><button data-k="mode" data-v="solo" class="' + (s.mode === 'solo' ? 'on' : '') + '">Solo</button><button data-k="mode" data-v="duo" class="' + (s.mode === 'duo' ? 'on' : '') + '">Duo</button></div></div>' +
        '<div class="opt">Ordinateurs<div class="stepper"><button id="bm">−</button><b>' + s.bots + '</b><button id="bp">+</button></div></div>' +
        (s.bots ? '<div class="opt">Niveau<div class="seg lvl">' + [['facile', 'Facile'], ['moyen', 'Moyen'], ['difficile', 'Difficile']].map(function (l) { return '<button data-k="level" data-v="' + l[0] + '" class="' + ((s.level || 'moyen') === l[0] ? 'on' : '') + '">' + l[1] + '</button>'; }).join('') + '</div></div>' : '') +
        '<div class="opt">Chrono 15 s<div class="seg"><button data-k="chrono" data-v="1" class="' + (s.chrono ? 'on' : '') + '">Oui</button><button data-k="chrono" data-v="0" class="' + (!s.chrono ? 'on' : '') + '">Non</button></div></div>' +
        '<div class="opt">Manches<div class="seg">' + [1, 3, 5].map(function (r) { return '<button data-k="rounds" data-v="' + r + '" class="' + (s.rounds === r ? 'on' : '') + '">' + r + '</button>'; }).join('') + '</div></div>' +
        '<button class="btn" id="start">Lancer la partie</button></div>';
    } else h += '<div class="frame"><img class="lantern" src="' + UI + 'perso2.webp" alt="" style="width:110px"><p class="sub">En attente que l\'hôte lance la partie…</p></div>';
    h += privLine();
    app.innerHTML = h;
    Array.prototype.forEach.call(app.querySelectorAll('[data-k]'), function (b) { b.onclick = function () { var k = b.getAttribute('data-k'), val = b.getAttribute('data-v'); act('set', { k: k, v: k === 'chrono' ? val === '1' : val }); vib(15); }; });
    if ($('bm')) { $('bm').onclick = function () { act('set', { k: 'bots', v: s.bots - 1 }); }; $('bp').onclick = function () { act('set', { k: 'bots', v: Math.min(v.maxBots, s.bots + 1) }); }; }
    var tp = function () { sendPhoto(); S.lobby(); }; tp.busy = function () { S.lobby(); };
    $('ph').onclick = function () { askPhoto(tp); };
    if ($('phDel')) $('phDel').onclick = function () { delPhoto(function () { S.lobby(); }); };
    if ($('start')) $('start').onclick = function () { vib([30, 40, 30]); act('start'); };
    if ($('tg')) { $('tg').onclick = function () { if (v.me.team !== 0) act('team'); }; $('tb').onclick = function () { if (v.me.team !== 1) act('team'); }; }
  };
  S.deal = function () { app.innerHTML = '<img class="logo" src="' + UI + 'logo.webp" alt=""><div class="frame"><h2>Distribution des cartes…</h2><p class="sub">Regarde la télé !</p></div>'; };

  var pending = null, sortBy = ls('wh_sort') || 'col';
  S.play = function (prev) {
    var v = V;
    var newTurn = v.myTurn && !(prev && prev.myTurn && prev.s === 'play');
    if (newTurn) vib([200, 100, 200]);
    document.body.classList.toggle('myturn', !!v.myTurn);
    if (v.canContre && !(prev && prev.canContre)) vib([80, 40, 80, 40, 80]);
    if (prev && prev.hand && v.hand && v.hand.length > prev.hand.length + 1) vib([90, 50, 90]);
    var others = v.players.filter(function (p) { return p.pid !== pid; });
    var h = '';
    if (v.myTurn) h += '<div class="bar">' + (v.drawn ? 'Joue la carte piochée ou passe' : v.pending ? 'Réponds au +' + v.pending + ' ou pioche !' : 'C\'est ton tour !') + (v.left != null ? '<div class="timer"><i id="tbar"></i></div>' : '') + '</div>';
    else h += '<div class="bar wait">Au tour de ' + esc(v.turnName) + '<small>' + (v.dir > 0 ? 'Sens des aiguilles d\'une montre' : 'Sens inverse') + '</small></div>';
    h += chips(others);
    h += '<div class="mid">' + (v.top ? '<div class="top" style="background-image:url(' + CARD + v.top + '.webp)"></div>' : '') + '<img class="gem" src="' + UI + 'gem_' + v.color + '.webp" alt="">' + (v.pending ? '<div class="pend">+' + v.pending + '</div>' : '') + '</div>';
    h += '<div class="calls"><button class="seal' + (v.vulnMe ? ' hot' : '') + '" id="wahid"' + (v.canWahid ? '' : ' disabled') + ' aria-label="Wahid"></button><div class="side">' +
      '<button class="btn red' + (v.canContre ? ' hot' : '') + '" id="contre"' + (v.canContre ? '' : ' disabled') + '>Contre Wahid !</button>' +
      (v.myTurn && v.drawn ? '<button class="btn ghost" id="keep">Garder et passer</button>' : '<button class="btn green" id="draw"' + (v.myTurn ? '' : ' disabled') + '>' + (v.pending ? 'Piocher +' + v.pending : 'Piocher') + '</button>') +
      '</div></div>';
    var hand = v.hand.slice(), VO = { p2: 10, rev: 11, skip: 12, wild: 13, wild4: 14 }, CO = { r: 0, y: 1, g: 2, b: 3, k: 4 };
    if (sortBy === 'num') hand.sort(function (a, b) { return ((VO[a.v] != null ? VO[a.v] : +a.v) - (VO[b.v] != null ? VO[b.v] : +b.v)) || CO[a.c] - CO[b.c]; });
    h += '<div class="sortbar"><span>' + v.hand.length + ' carte' + (v.hand.length > 1 ? 's' : '') + '</span>' + (v.me.host ? '<button id="menu" class="menuBtn">Arrêter</button>' : '') + '<button id="sort">Trier : ' + (sortBy === 'num' ? 'par chiffre' : 'par couleur') + '</button></div>';
    h += '<div class="hand">' + hand.map(function (c) {
      return '<button class="c' + (v.drawn === c.id ? ' new' : '') + '" data-id="' + c.id + '" data-w="' + (c.w ? 1 : 0) + '" style="background-image:url(' + CARD + c.i + '.webp)"></button>';
    }).join('') + '</div>';
    if (v.vulnName && v.canContre) h += '<p class="sub">' + esc(v.vulnName) + ' n\'a plus qu\'une carte… a-t-il dit « Wahid » ?</p>';
    app.innerHTML = h;
    if (newTurn) { var call = document.createElement('div'); call.className = 'turnCall'; call.textContent = 'À toi de jouer !'; document.body.appendChild(call); setTimeout(function () { if (call.parentNode) call.parentNode.removeChild(call); }, 1700); }
    if ($('menu')) $('menu').onclick = stopMenu;
    if (v.left != null && $('tbar')) {
      var end = Date.now() + v.left, tot = Math.max(v.left, 1);
      var t = setInterval(function () { var l = Math.max(0, end - Date.now()); var e = $('tbar'); if (e) e.style.transform = 'scaleX(' + (l / 15000) + ')'; if (!l) clearInterval(t); }, 150);
      timers.push(t);
    }
    $('wahid').onclick = function () { vib(60); act('wahid'); };
    $('contre').onclick = function () { vib([50, 30, 50]); act('contre'); };
    if ($('draw')) $('draw').onclick = function () { vib(20); act('draw'); };
    if ($('keep')) $('keep').onclick = function () { act('keep'); };
    $('sort').onclick = function () { sortBy = sortBy === 'num' ? 'col' : 'num'; ls('wh_sort', sortBy); S.play(); };
    Array.prototype.forEach.call(app.querySelectorAll('.hand .c'), function (b) {
      b.onclick = function () {
        if (!v.myTurn) return toast('Ce n\'est pas ton tour');
        var id = Number(b.getAttribute('data-id'));
        if (b.getAttribute('data-w') === '1') { pending = id; $('picker').hidden = false; return; }
        vib(25); act('play', { id: id });
      };
    });
  };
  Array.prototype.forEach.call(document.querySelectorAll('#picker [data-c]'), function (b) {
    b.onclick = function () { $('picker').hidden = true; if (pending != null) { vib(25); act('play', { id: pending, color: b.getAttribute('data-c') }); } pending = null; };
  });
  $('pickNo').onclick = function () { $('picker').hidden = true; pending = null; };

  function rankHTML(v) { return '<ol class="rank">' + v.ranking.map(function (r) { return '<li>' + esc(r.name) + '<span>' + esc(r.sub) + '</span></li>'; }).join('') + '</ol>'; }
  function stopMenu() {
    if (confirm('Arrêter la partie et revenir à l\'accueil ?')) act('stop');
  }
  S.roundEnd = function () {
    var v = V;
    app.innerHTML = '<img class="logo" src="' + UI + 'logo.webp" alt=""><div class="frame"><h1>' + esc(v.mode === 'duo' ? 'Équipe ' + (v.winTeam ? 'Bleue' : 'Émeraude') : v.winner) + ' gagne la manche !</h1>' + rankHTML(v) + '<p class="sub">Il faut ' + v.need + ' manche' + (v.need > 1 ? 's' : '') + ' pour gagner</p>' +
      (v.me.host ? '<button class="btn" id="next">Manche suivante</button><button class="btn ghost" id="stop">Arrêter la partie</button>' : '<p class="sub">La manche suivante arrive…</p>') + '</div>';
    if ($('stop')) $('stop').onclick = stopMenu;
    if ($('next')) $('next').onclick = function () { act('next'); };
  };
  S.over = function () {
    var v = V; vib([60, 40, 60, 40, 120]);
    app.innerHTML = '<img class="logo" src="' + UI + 'logo.webp" alt=""><div class="frame"><h1>Bravo ' + esc(v.ranking[0] ? v.ranking[0].name : '') + ' !</h1>' + rankHTML(v) +
      (v.titles && v.titles.length ? '<h2>Les titres</h2><ol class="rank">' + v.titles.map(function (t) { return '<li>' + esc(t.t) + '<span>' + esc(t.name) + ' (' + t.n + ')</span></li>'; }).join('') + '</ol>' : '') +
      (v.me.host ? '<button class="btn" id="again">Rejouer</button><button class="btn ghost" id="quit">Quitter le jeu sur la télé</button>' : '<p class="sub">L\'hôte peut relancer une partie</p>') + '</div>';
    if ($('again')) $('again').onclick = function () { act('again'); };
    if ($('quit')) $('quit').onclick = function () { if (confirm('Fermer Wahid sur la télé ?')) act('quit'); };
  };

  window.__V = function () { return V; };
  if (room) connect();
  render();
  /* ---------- appuis fiables (Chrome) et pas de zoom ---------- */
  // Wahid et Contre Wahid partent dès que le doigt touche l'écran.
  // Les autres boutons partent quand le doigt se relève sans avoir glissé, même si l'écran a été redessiné entre-temps.
  var FAST = { wahid: 1, contre: 1 }, down = null, skipClick = 0;
  function tapTarget(t) { return t && t.closest ? t.closest('button, .card, [data-c], [data-k], #ph') : null; }
  function fire(el) { if (el && !el.disabled && typeof el.onclick === 'function') { skipClick = Date.now(); el.onclick(); } }
  document.addEventListener('pointerdown', function (e) {
    if (e.isPrimary === false) return;
    var el = tapTarget(e.target); if (!el) { down = null; return; }
    if (FAST[el.id]) { e.preventDefault(); down = null; el.classList.add('pressed'); setTimeout(function () { el.classList.remove('pressed'); }, 150); fire(el); return; }
    down = { id: el.id, cid: el.getAttribute('data-id'), c: el.getAttribute('data-c'), k: el.getAttribute('data-k'), v: el.getAttribute('data-v'), el: el, x: e.clientX, y: e.clientY, t: Date.now() };
  }, { passive: false });
  document.addEventListener('pointermove', function (e) { if (down && (Math.abs(e.clientX - down.x) > 12 || Math.abs(e.clientY - down.y) > 12)) down = null; });
  document.addEventListener('pointercancel', function () { down = null; });
  document.addEventListener('pointerup', function (e) {
    var d = down; down = null; if (!d || Date.now() - d.t > 1500) return;
    if (Math.abs(e.clientX - d.x) > 12 || Math.abs(e.clientY - d.y) > 12) return;
    var el = d.el;
    if (!document.body.contains(el)) { // l'écran a été redessiné : on retrouve le même bouton
      el = d.id ? document.getElementById(d.id)
        : d.cid ? document.querySelector('[data-id="' + d.cid + '"]')
        : d.k ? document.querySelector('[data-k="' + d.k + '"][data-v="' + d.v + '"]')
        : d.c ? document.querySelector('[data-c="' + d.c + '"]') : null;
    }
    if (el && el.tagName !== 'INPUT') { if (el.id === 'ph') return; e.preventDefault(); fire(el); }
  });
  // le clic normal qui suit est ignoré (sinon l'action partirait deux fois)
  document.addEventListener('click', function (e) {
    if (Date.now() - skipClick < 700 && tapTarget(e.target)) { e.stopPropagation(); e.preventDefault(); }
  }, true);
  // pas de zoom : double appui et pincement bloqués
  document.addEventListener('dblclick', function (e) { e.preventDefault(); }, { passive: false });
  document.addEventListener('gesturestart', function (e) { e.preventDefault(); }, { passive: false });
  document.addEventListener('touchmove', function (e) { if (e.touches && e.touches.length > 1) e.preventDefault(); }, { passive: false });
  var lastEnd = 0;
  document.addEventListener('touchend', function (e) { var n = Date.now(); if (n - lastEnd < 350 && !(e.target && e.target.closest && e.target.closest('input, textarea'))) e.preventDefault(); lastEnd = n; }, { passive: false });
})();
