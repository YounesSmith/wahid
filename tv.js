/* Wahid — la télé : table de jeu, règles, ordinateurs */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var Q = new URLSearchParams(location.search);
  var VITE = Number(Q.get('vite')) || 1;           // tests : accélère les délais
  var CARD = 'assets/img/cards/', UI = 'assets/img/ui/';
  var COLORS = ['r', 'y', 'g', 'b'];
  var CNAME = { r: 'Grenat', y: 'Safran', g: 'Émeraude', b: 'Bleu Majorelle' };
  // niveaux des ordinateurs : say = chance de dire Wahid, sayT = délai, contre = chance de contrer, cT = délai, err = chance de poser une carte interdite
  var LV = {
    facile: { nom: 'Facile', say: 0.5, sayT: [3000, 1000], contre: 0.2, cT: [3000, 1500], err: 0.1 },
    moyen: { nom: 'Moyen', say: 0.8, sayT: [2000, 1000], contre: 0.5, cT: [2000, 1000], err: 0 },
    difficile: { nom: 'Difficile', say: 1, sayT: [1300, 400], contre: 0.8, cT: [1000, 1000], err: 0 }
  };
  function lv() { return LV[G.set.level] || LV.moyen; }
  var BOTN = ['Sidi Ordi', 'Lalla Puce', 'Moulay Bot', 'Hajja Pixel', 'Hadj Wifi', 'Lalla Octet', 'Sidi Clavier', 'Moulay Robot'];
  var TURN_MS = 15000;
  function rnd(n) { return Math.floor(Math.random() * n); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  var GEN = 0; // change quand on arrête une partie : les actions en attente sont annulées
  function later(f, ms) { var g = GEN; return setTimeout(function () { if (g === GEN) f(); }, Math.round(ms / VITE)); }
  function uiLater(f, ms) { return setTimeout(f, Math.round(ms / VITE)); }
  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = rnd(i + 1), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  var A = YF.Audio;
  function sfx(n, v, o) { A.sfx(n, v, o); }

  /* ---------- cartes ---------- */
  var uid = 0;
  function newDeck() {
    var d = [];
    COLORS.forEach(function (c) {
      d.push({ id: ++uid, c: c, v: '0' });
      for (var k = 0; k < 2; k++) {
        for (var n = 1; n <= 9; n++) d.push({ id: ++uid, c: c, v: String(n) });
        ['p2', 'rev', 'skip'].forEach(function (v) { d.push({ id: ++uid, c: c, v: v }); });
      }
    });
    for (var i = 0; i < 4; i++) { d.push({ id: ++uid, c: 'k', v: 'wild' }); d.push({ id: ++uid, c: 'k', v: 'wild4' }); }
    return shuffle(d);
  }
  function img(c) { return CARD + (c.c === 'k' ? c.v : c.c + c.v) + '.webp'; }
  function cname(c) { return c.c === 'k' ? c.v : c.c + c.v; }
  function isWild(c) { return c.c === 'k'; }
  function label(c) {
    if (c.v === 'wild') return 'Joker'; if (c.v === 'wild4') return '+4';
    var v = { p2: '+2', rev: 'Inverse', skip: 'Passe ton tour' }[c.v] || c.v;
    return v + ' ' + CNAME[c.c];
  }
  var ORDER = { r: 0, y: 1, g: 2, b: 3, k: 4 };
  function sortHand(h) { h.sort(function (a, b) { return ORDER[a.c] - ORDER[b.c] || (a.v < b.v ? -1 : a.v > b.v ? 1 : 0); }); }

  /* ---------- état ---------- */
  var G = {
    phase: 'lobby', players: [], set: { mode: 'solo', bots: 0, chrono: true, rounds: 1, level: 'moyen' },
    deck: [], disc: [], color: 'r', dir: 1, turn: 0, pending: 0, pendType: '', vuln: null, drawnId: null,
    round: 0, timerEnd: 0, busy: false, editing: false, lastWinner: null, starter: 0
  };
  function P(pid) { for (var i = 0; i < G.players.length; i++) if (G.players[i].pid === pid) return G.players[i]; return null; }
  function humans() { return G.players.filter(function (p) { return !p.bot; }); }
  function cur() { return G.players[G.turn]; }
  function nextIdx(i, step) { var n = G.players.length; return ((i + G.dir * (step || 1)) % n + n) % n; }
  function top() { return G.disc[G.disc.length - 1]; }
  function canPlay(c) {
    if (G.pending > 0) return G.pendType === 'p2' ? c.v === 'p2' : c.v === 'wild4';
    if (isWild(c)) return true;
    var t = top();
    return c.c === G.color || (t && !isWild(t) && c.v === t.v);
  }
  function opponents(a, b) { return G.set.mode !== 'duo' || a.team !== b.team; }

  /* ---------- réseau ---------- */
  var ALPH = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', room = '';
  for (var i = 0; i < 5; i++) room += ALPH[rnd(ALPH.length)];
  if (Q.get('room')) room = Q.get('room').toUpperCase();
  var T = YF.CONFIG.topic + room + '/', seq = 0;
  var phoneUrl = YF.CONFIG.phoneUrl + '?r=' + room;
  var net = new YF.Net.Client({
    onStatus: function (ok) {
      $('net').textContent = (ok ? '● ' : '○ ') + 'Partie ' + room;
      netState(ok);
      if (ok) try { var qr = qrcode(0, 'M'); qr.addData(phoneUrl + '&broker=' + encodeURIComponent(net.url())); qr.make(); $('qr').innerHTML = qr.createImgTag(6, 0); } catch (e) {}
    },
    onMessage: function (topic, m) { if (topic === T + 'tv' && m && m.pid) onMsg(m); }
  });
  net.subscribe(T + 'tv');
  $('roomCode').textContent = room;
  function pub(pid, v) { v.seq = ++seq; v.t = 'view'; v.room = room; net.publish(T + 'p/' + pid, v); }

  function onMsg(m) {
    var p = P(m.pid);
    if (p) { p.seen = Date.now(); if (p.off) { p.off = false; dirty(); } }
    switch (m.t) {
      case 'hello': case 'ping': if (p) send(p); else if (G.phase !== 'lobby') pub(m.pid, { s: 'started' }); else pub(m.pid, { s: G.players.length >= 8 ? 'full' : 'join' }); return;
      case 'join': return join(m);
    }
    if (!p) return;
    switch (m.t) {
      case 'set': if (p.host && G.phase === 'lobby') setOpt(m.k, m.v); break;
      case 'photo': p.photo = photoOk(m.photo); drawLobbyFull(); if (G.phase !== 'lobby') { layoutSeats(); drawGame(); } break;
      case 'getphoto': if (p.photo) pub(p.pid, { s: 'photo', photo: p.photo }); return;
      case 'team': if (G.phase === 'lobby') { p.team = 1 - (p.team || 0); sfx('clic', 0.6); } break;
      case 'start': if (p.host && G.phase === 'lobby') startGame(); return;
      case 'play': if (G.phase === 'play') play(p, m.id, m.color); return;
      case 'draw': if (G.phase === 'play') draw(p); return;
      case 'keep': if (G.phase === 'play') keep(p); return;
      case 'wahid': if (G.phase === 'play') wahid(p); return;
      case 'contre': if (G.phase === 'play') contre(p); return;
      case 'next': if (p.host && G.phase === 'roundEnd') nextRound(); return;
      case 'again': if (p.host && G.phase === 'over') backToLobby(); return;
      case 'stop': if (p.host) stopGame(); return;
      case 'quit': if (G.phase === 'over' || G.phase === 'lobby') quitApp(); return;
      case 'leave': if (G.phase === 'lobby') { G.players.splice(G.players.indexOf(p), 1); fixHost(); } break;
    }
    dirty();
  }
  function join(m) {
    var name = String(m.name || '').trim().slice(0, 14) || 'Joueur';
    var p = P(m.pid);
    if (p) { p.name = name; if (m.photo !== undefined) p.photo = photoOk(m.photo); drawLobbyFull(); dirty(); return; }
    if (G.phase !== 'lobby') return pub(m.pid, { s: 'started' });
    if (G.players.length >= 8) return pub(m.pid, { s: 'full' });
    p = { pid: m.pid, name: name, bot: !!m.bot, hand: [], wins: 0, team: 0, said: false, seen: Date.now(), photo: photoOk(m.photo) };
    G.players.push(p);
    var t1 = humans().filter(function (x) { return x !== p && x.team === 1; }).length, t0 = humans().length - 1 - t1; p.team = t0 > t1 ? 1 : 0;
    fixHost();
    sfx(['oud1', 'oud2', 'oud3'][rnd(3)], 0.8);
    dirty();
  }
  function photoOk(x) { return typeof x === 'string' && /^data:image\/(jpeg|png|webp);base64,/.test(x) && x.length < 60000 ? x : null; }
  function fixHost() { var h = humans(); G.players.forEach(function (p) { p.host = false; }); if (h[0]) h[0].host = true; }
  function setOpt(k, v) {
    var s = G.set, maxBots = Math.max(0, 8 - humans().length);
    if (k === 'mode') s.mode = v === 'duo' ? 'duo' : 'solo';
    if (k === 'bots') s.bots = Math.max(0, Math.min(maxBots, Number(v) || 0));
    if (k === 'chrono') s.chrono = !!v;
    if (k === 'level') s.level = LV[v] ? v : 'moyen';
    if (k === 'rounds') s.rounds = [1, 3, 5].indexOf(Number(v)) >= 0 ? Number(v) : 1;
    sfx('clic', 0.6); drawSettings();
    if (G.phase === 'lobby') { showScene('settings'); clearTimeout(setOpt.t); setOpt.t = setTimeout(function () { if (G.phase === 'lobby') showScene('lobby'); }, 4500); }
  }

  /* ---------- vues des téléphones ---------- */
  var dirtyT = null;
  function dirty() { if (dirtyT) return; dirtyT = setTimeout(function () { dirtyT = null; syncAll(); }, 30); }
  function syncAll() { drawLobby(); if (G.phase !== 'lobby') drawGame(); humans().forEach(send); }
  function plist() {
    return G.players.map(function (p) { return { pid: p.pid, name: p.name, n: p.hand.length, team: p.team, bot: !!p.bot, host: !!p.host, turn: G.phase === 'play' && cur() === p, wins: p.wins, said: !!p.said, off: !!p.off }; });
  }
  function send(p) {
    if (p.bot) return;
    var v = { me: { name: p.name, team: p.team, host: !!p.host, wins: p.wins, ph: p.photo ? p.photo.length + ':' + p.photo.slice(-24) : '' }, set: G.set, players: plist(), mode: G.set.mode, round: G.round, need: need() };
    if (G.phase === 'lobby') { v.s = 'lobby'; v.maxBots = Math.max(0, 8 - humans().length); return pub(p.pid, v); }
    if (G.phase === 'deal') { v.s = 'deal'; return pub(p.pid, v); }
    if (G.phase === 'play') {
      var mine = cur() === p && !G.busy;
      v.s = 'play';
      v.hand = p.hand.map(function (c) { return { id: c.id, i: cname(c), w: isWild(c), c: c.c, v: c.v }; });
      v.top = top() ? cname(top()) : null; v.color = G.color; v.pending = G.pending; v.pendType = G.pendType;
      v.myTurn = mine; v.turnName = cur() ? cur().name : ''; v.drawn = mine ? G.drawnId : null; v.dir = G.dir;
      v.canWahid = p.hand.length <= 2 && !p.said && (mine || G.vuln === p.pid);
      v.vulnMe = G.vuln === p.pid;
      var vp = G.vuln && P(G.vuln);
      v.canContre = !!(vp && vp !== p && opponents(p, vp)); v.vulnName = vp ? vp.name : '';
      v.left = G.set.chrono && G.timerEnd ? Math.max(0, G.timerEnd - Date.now()) : null;
      return pub(p.pid, v);
    }
    if (G.phase === 'roundEnd' || G.phase === 'over') {
      v.s = G.phase; v.winner = G.lastWinner ? G.lastWinner.name : ''; v.winTeam = G.lastWinner ? G.lastWinner.team : null;
      v.ranking = ranking().map(function (r) { return { name: r.name, sub: r.sub, wins: r.wins }; });
      if (G.phase === 'over') v.titles = titles();
      return pub(p.pid, v);
    }
  }

  /* ---------- scènes ---------- */
  function showScene(n) { ['lobby', 'settings', 'game', 'podium'].forEach(function (s) { $(s).classList.toggle('hide', s !== n); }); }
  function plaqueHTML(p, cls) {
    return '<img class="pl" src="' + UI + 'plaque.webp" alt=""><div class="ini">' + (p.photo ? '<img src="' + p.photo + '" alt="">' : p.av != null ? '<img class="av" src="' + UI + 'av' + p.av + '.webp" alt="">' : esc((p.name[0] || '?').toUpperCase())) + '</div><div class="nm">' + esc(p.name) + '</div>' +
      (G.set.mode === 'duo' ? '<img class="tb" src="' + UI + (p.team ? 'equipe_b' : 'equipe_g') + '.webp" alt="">' : (p.bot ? '<img class="tb" src="' + UI + 'ordi.webp" alt="">' : ''));
  }
  function drawLobbyFull() { $('lobbyPlayers').innerHTML = ''; drawLobby(); }
  function drawLobby() {
    if (G.phase !== 'lobby') return;
    var box = $('lobbyPlayers'), have = {};
    Array.prototype.forEach.call(box.children, function (e) { have[e.getAttribute('data-pid')] = e; });
    var keep = {};
    G.players.forEach(function (p) {
      var e = have[p.pid];
      if (!e) { e = document.createElement('div'); e.className = 'lp'; e.setAttribute('data-pid', p.pid); box.appendChild(e); }
      e.innerHTML = plaqueHTML(p) + (p.host ? '<span class="host">Hôte</span>' : '');
      keep[p.pid] = 1;
    });
    Object.keys(have).forEach(function (k) { if (!keep[k]) box.removeChild(have[k]); });
    var s = G.set, n = G.players.length;
    $('lobbyInfo').innerHTML = '<span class="pill">' + (n ? n + ' joueur' + (n > 1 ? 's' : '') + ' · ' : 'En attente des joueurs · ') + (s.mode === 'duo' ? 'Duo' : 'Solo') +
      (s.bots ? ' · ' + s.bots + ' ordinateur' + (s.bots > 1 ? 's' : '') + ' (' + lv().nom + ')' : '') + (s.chrono ? ' · chrono' : '') + (s.rounds > 1 ? ' · ' + s.rounds + ' manches' : '') + '</span>' +
      '<small>' + (n ? 'L\'hôte lance la partie depuis son téléphone (ou touche OK)' : 'Scanne le QR code avec ton téléphone') + '</small>';
  }
  function drawSettings() {
    var s = G.set;
    $('tSolo').classList.toggle('on', s.mode === 'solo'); $('tDuo').classList.toggle('on', s.mode === 'duo');
    $('rBots').querySelector('span').textContent = s.bots ? s.bots + ' · ' + lv().nom : 'Aucun';
    $('rChrono').querySelector('span').textContent = s.chrono ? 'Oui' : 'Non';
    $('rRounds').querySelector('span').textContent = s.rounds === 1 ? '1 manche' : s.rounds + ' manches';
    drawLobby();
  }

  /* ---------- intro (dédicace) ---------- */
  function preloadAll(cb) {
    var list = ['accueil', 'table', 'reglages', 'podium'].map(function (n) { return 'assets/img/' + n + '.webp'; })
      .concat(['logo', 'logo_big', 'logo_glow', 'perso1_o', 'perso2_o', 'perso3_o', 'plaque', 'badge', 'sens_h', 'sens_ah', 'gem_r', 'gem_y', 'gem_g', 'gem_b', 'cumul', 'sablier', 'bulle_wahid', 'bulle_contre', 'ordi', 'equipe_g', 'equipe_b', 'av0', 'av1', 'av2', 'av3', 'av4', 'av5', 'av6', 'av7'].map(function (n) { return UI + n + '.webp'; }))
      .concat([CARD + 'back.webp']);
    var total = list.length + 2, left = total, done = false, bar = $('loadBar');
    function one() { left--; if (bar) bar.style.width = Math.round(100 * (total - left) / total) + '%'; if (left <= 0) fin(); }
    function fin() {
      if (done) return; done = true;
      // on laisse la télé peindre l'accueil derrière l'écran de chargement avant de le retirer
      requestAnimationFrame(function () { requestAnimationFrame(function () {
        var l = $('loading'); if (l) { l.classList.add('off'); setTimeout(function () { l.parentNode && l.parentNode.removeChild(l); }, 700); }
        setTimeout(cb, 250);
      }); });
    }
    // chaque image est chargée PUIS décodée, pour qu'elle s'affiche sans à-coup
    list.forEach(function (u) {
      var im = new Image(); im.src = u;
      if (im.decode) im.decode().then(one, one); else { im.onload = im.onerror = one; }
    });
    // polices
    try { if (document.fonts && document.fonts.load) Promise.all(['900 40px Cinzel', '400 40px Aladin', '800 20px Montserrat'].map(function (f) { return document.fonts.load(f); })).then(one, one); else one(); } catch (e) { one(); }
    // musique de l'accueil : prête à jouer
    try { var m = new Audio(); m.preload = 'auto'; var ok = false; m.oncanplaythrough = function () { if (!ok) { ok = true; one(); } }; m.onerror = function () { if (!ok) { ok = true; one(); } }; m.src = 'assets/snd/musique_accueil.mp3'; m.load(); setTimeout(function () { if (!ok) { ok = true; one(); } }, 5000); } catch (e) { one(); }
    setTimeout(fin, 8000);
  }
  function intro() {
    var pe = $('perso');
    showScene('lobby');
    A.music('musique_accueil');
    pose(1);
    requestAnimationFrame(function () { requestAnimationFrame(function () { pe.classList.add('in'); sfx('oud1', 0.9); }); });
    uiLater(function () { sfx('the_verse', 0.5); }, 900);
    uiLater(function () { $('bigLogo').classList.add('on'); sfx('darb_roll', 1); }, 2300);
    uiLater(function () { $('qrBox').classList.add('on'); $('qrTxt').classList.add('on'); }, 3100);
    uiLater(function () { pe.classList.add('idle'); persoLoop(); }, 4200);
  }
  // les 3 poses sont déjà chargées l'une sur l'autre : on ne fait que montrer celle qu'il faut
  function pose(n) { for (var i = 1; i <= 3; i++) $('perso' + i).classList.toggle('on', i === n); }
  // boucle de l'accueil : il verse le thé, tend le verre, fait un clin d'œil
  function persoLoop() {
    var first = true;
    function cycle() {
      if (G.phase !== 'lobby') return uiLater(cycle, 2000);
      if (!first) { pose(1); steam(false); sfx('the_verse', 0.3); }
      first = false;
      uiLater(function () { pose(2); steam(true); }, 4000);
      uiLater(function () { pose(3); }, 9000);
      uiLater(function () { pose(2); }, 9900);
      uiLater(cycle, 11000);
    }
    cycle();
  }
  function steam(on) {
    var s = $('steam'); s.innerHTML = '';
    if (on) for (var i = 0; i < 6; i++) { var e = document.createElement('i'); e.style.left = (rnd(30)) + 'px'; e.style.animationDelay = (i * 0.43) + 's'; s.appendChild(e); }
  }

  /* ---------- table ---------- */
  var seatPos = [];
  function layoutSeats() {
    var n = G.players.length; seatPos = [];
    for (var i = 0; i < n; i++) {
      var a = Math.PI / 2 + i * 2 * Math.PI / n;
      seatPos.push({ x: Math.round(960 + 760 * Math.cos(a)), y: Math.round(520 + 395 * Math.sin(a)) });
    }
    var box = $('seats'); box.innerHTML = '';
    G.players.forEach(function (p, i) {
      var e = document.createElement('div'); e.className = 'seat' + (p.bot ? '' : ' human') + (seatPos[i].y < 400 ? ' up' : ''); e.id = 'seat_' + i;
      e.style.left = seatPos[i].x + 'px'; e.style.top = seatPos[i].y + 'px';
      e.innerHTML = '<div class="fan"></div><div class="call">À toi !</div>' + plaqueHTML(p) + '<div class="cnt"><img src="' + UI + 'badge.webp" alt=""><span>0</span></div>' +
        '<div class="sand"><img src="' + UI + 'sablier.webp" alt=""><b></b></div><img class="wah" src="' + UI + 'bulle_wahid.webp" alt="">';
      box.appendChild(e);
    });
  }
  function drawGame() {
    var n = G.players.length;
    G.players.forEach(function (p, i) {
      var e = $('seat_' + i); if (!e) return;
      e.classList.toggle('turn', G.phase === 'play' && G.turn === i);
      e.classList.toggle('off', !!p.off);
      e.classList.toggle('saidw', !!p.said && p.hand.length === 1);
      e.querySelector('.cnt span').textContent = p.hand.length;
      var fan = e.querySelector('.fan'), k = Math.min(p.hand.length, 9);
      if (fan.childNodes.length !== k) {
        var h = '';
        for (var j = 0; j < k; j++) { var ang = (j - (k - 1) / 2) * 8; h += '<i style="left:' + (70 + (j - (k - 1) / 2) * 13) + 'px;transform:rotate(' + ang + 'deg)"></i>'; }
        fan.innerHTML = h;
      }
      var sd = e.querySelector('.sand'); sd.classList.toggle('on', !!(G.set.chrono && G.timerEnd && G.turn === i));
    });
    $('ring').src = UI + (G.dir > 0 ? 'sens_h' : 'sens_ah') + '.webp'; $('ring').classList.toggle('ah', G.dir < 0);
    $('gemImg').src = UI + 'gem_' + G.color + '.webp';
    var cu = $('cumul'); if (G.pending > 0) { cu.classList.remove('hide'); $('cumulN').textContent = '+' + G.pending; } else cu.classList.add('hide');
    var c = cur();
    $('tvMsg').innerHTML = G.phase === 'play' && c ? 'Au tour de <b>' + esc(c.name) + '</b>' + (G.pending ? ' · <b>+' + G.pending + '</b> à contrer ou piocher' : '') : '';
    $('roundTag').textContent = G.set.rounds > 1 ? 'Manche ' + G.round + ' / ' + G.set.rounds : 'Manche unique';
    $('roundTag').style.display = G.phase === 'lobby' ? 'none' : '';
  }
  function drawPile() {
    var h = ''; for (var i = 0; i < 4; i++) h += '<div class="card" style="left:' + (-i * 2) + 'px;top:' + (-i * 2) + 'px"></div>'; $('pile').innerHTML = h;
  }
  function addDiscard(c) {
    var d = $('discard'), e = document.createElement('div');
    e.className = 'card'; e.style.backgroundImage = 'url(' + img(c) + ')';
    e.style.transform = 'rotate(' + (rnd(26) - 13) + 'deg)'; e.style.left = (rnd(14) - 7) + 'px'; e.style.top = (rnd(14) - 7) + 'px';
    d.appendChild(e); while (d.children.length > 7) d.removeChild(d.firstChild);
  }
  function fly(from, to, src, cb, ms) {
    var e = document.createElement('div'); e.className = 'card';
    e.style.backgroundImage = 'url(' + src + ')';
    e.style.left = (from.x - 85) + 'px'; e.style.top = (from.y - 123) + 'px'; e.style.transform = 'scale(.45) rotate(' + (rnd(40) - 20) + 'deg)';
    $('fly').appendChild(e); void e.offsetWidth;
    e.style.left = (to.x - 85) + 'px'; e.style.top = (to.y - 123) + 'px'; e.style.transform = to.scale ? 'scale(' + to.scale + ')' : 'rotate(' + (rnd(20) - 10) + 'deg)';
    var g = GEN; setTimeout(function () { if (e.parentNode) e.parentNode.removeChild(e); if (cb && g === GEN) cb(); }, ms || 520);
  }
  var PILE = { x: 820, y: 515 }, DISC = { x: 1100, y: 515 };

  /* ---------- bulles, bandeaux, confettis ---------- */
  function bubble(name, who) {
    var b = $('bubble'); b.innerHTML = '<img src="' + UI + name + '.webp" alt="">' + (who ? '<div class="who">' + esc(who) + '</div>' : '');
    clearTimeout(bubble.t); bubble.t = setTimeout(function () { b.innerHTML = ''; }, 2000);
  }
  function banner(t) { var b = $('banner'); b.innerHTML = '<span>' + esc(t) + '</span>'; clearTimeout(banner.t); banner.t = setTimeout(function () { b.innerHTML = ''; }, 1700); }
  function toast(t) { var e = $('toast'); e.textContent = t; e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(function () { e.classList.remove('on'); }, 2600); }
  var confT = null;
  function confetti(ms) {
    var cv = $('confetti'), cx = cv.getContext('2d'), parts = [], cols = ['#ffd76a', '#8E1B2C', '#0F6B4F', '#1F3FBF', '#D99A1E', '#fff'];
    for (var i = 0; i < 180; i++) parts.push({ x: rnd(1920), y: -rnd(1080), s: 8 + rnd(10), v: 3 + Math.random() * 4, r: Math.random() * 6, w: Math.random() * 0.2 - 0.1, c: cols[rnd(cols.length)] });
    var end = Date.now() + ms; clearInterval(confT);
    confT = setInterval(function () {
      cx.clearRect(0, 0, 1920, 1080);
      if (Date.now() > end) { clearInterval(confT); return; }
      parts.forEach(function (p) { p.y += p.v; p.x += Math.sin(p.y / 40) * 1.5; p.r += p.w; if (p.y > 1090) p.y = -20; cx.save(); cx.translate(p.x, p.y); cx.rotate(p.r); cx.fillStyle = p.c; cx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); cx.restore(); });
    }, 33);
  }

  /* ---------- déroulement ---------- */
  function need() { return Math.ceil(G.set.rounds / 2); }
  function startGame() {
    if (G.phase !== 'lobby') return;
    var s = G.set, bots = Math.min(s.bots, 8 - humans().length), avs = shuffle([0, 1, 2, 3, 4, 5, 6, 7]);
    G.players = G.players.filter(function (p) { return !p.bot; });
    for (var b = 0; b < bots; b++) G.players.push({ pid: 'bot' + b, name: BOTN[avs[b]], av: avs[b], bot: true, hand: [], wins: 0, team: 0 });
    if (s.mode === 'duo') {
      if (G.players.length % 2 === 1 && G.players.length < 8) G.players.push({ pid: 'bot' + bots, name: BOTN[avs[bots]], av: avs[bots], bot: true, hand: [], wins: 0 });
      if (G.players.length < 4) { while (G.players.length < 4) { var k = G.players.length; var ix = avs[Math.min(7, k)]; G.players.push({ pid: 'botx' + k, name: BOTN[ix], av: ix, bot: true, hand: [], wins: 0 }); } toast('Il faut 4 joueurs en Duo : j\'ajoute des ordinateurs'); }
      // équipes : les humains gardent leur équipe, les ordinateurs complètent, places alternées
      var t0 = [], t1 = [];
      G.players.forEach(function (p) { if (!p.bot) (p.team ? t1 : t0).push(p); });
      G.players.forEach(function (p) { if (p.bot) { if (t0.length <= t1.length) { p.team = 0; t0.push(p); } else { p.team = 1; t1.push(p); } } });
      while (Math.abs(t0.length - t1.length) > 1) { var mv = (t0.length > t1.length ? t0 : t1).pop(); mv.team = 1 - mv.team; (mv.team ? t1 : t0).push(mv); }
      G.players = []; for (var j = 0; j < Math.max(t0.length, t1.length); j++) { if (t0[j]) G.players.push(t0[j]); if (t1[j]) G.players.push(t1[j]); }
    } else if (G.players.length < 2) { G.players.push({ pid: 'bot0', name: BOTN[avs[0]], av: avs[0], bot: true, hand: [], wins: 0 }); toast('Il faut 2 joueurs : j\'ajoute un ordinateur'); }
    G.players.forEach(function (p) { p.wins = 0; p.said = false; p.st = { w4: 0, contre: 0, fail: 0, slow: 0 }; });
    G.round = 0; G.starter = rnd(G.players.length);
    A.music('musique_jeu');
    showScene('game'); layoutSeats(); drawPile();
    nextRound();
  }
  function nextRound() {
    G.round++; G.phase = 'deal'; G.busy = true;
    G.deck = newDeck(); G.disc = []; G.dir = 1; G.pending = 0; G.pendType = ''; G.vuln = null; G.drawnId = null; G.timerEnd = 0;
    $('discard').innerHTML = '';
    G.players.forEach(function (p) { p.hand = []; p.said = false; });
    showScene('game'); drawGame(); dirty();
    banner(G.set.rounds > 1 ? 'Manche ' + G.round : 'Bonne partie !');
    sfx('melange', 1);
    var n = G.players.length, k = 0;
    later(function deal() {
      if (k >= 7 * n) {
        later(function () {
          var c; do { c = G.deck.pop(); if (isWild(c) || c.v === 'p2' || c.v === 'rev' || c.v === 'skip') { G.deck.unshift(c); c = null; } } while (!c);
          G.disc.push(c); G.color = c.c; fly(PILE, DISC, img(c), function () { addDiscard(c); }, 450); sfx('pose1', 1);
          G.players.forEach(function (p) { sortHand(p.hand); });
          G.turn = G.starter % n; G.starter++;
          later(function () { G.phase = 'play'; G.busy = false; beginTurn(); }, 600);
        }, 300);
        return;
      }
      var i = k % n, p = G.players[i]; p.hand.push(G.deck.pop()); k++;
      fly(PILE, seatPos[i], CARD + 'back.webp', null, 380);
      if (k % 3 === 1) sfx('distrib', 0.5);
      drawGame(); if (k % n === 0) dirty();
      later(deal, Math.max(20, 70));
    }, 1400);
  }

  var turnTimer = null, botTimer = null, offTimer = null;
  function clearTurnTimers() { clearTimeout(turnTimer); clearTimeout(botTimer); clearTimeout(offTimer); clearInterval(sandTick); }
  var sandTick = null, lastTic = -1;
  function beginTurn() {
    clearTurnTimers();
    var p = cur(); G.drawnId = null; G.timerEnd = 0;
    if (G.set.chrono && !p.bot) {
      G.timerEnd = Date.now() + TURN_MS / VITE;
      turnTimer = setTimeout(function () { timeUp(p); }, TURN_MS / VITE);
      sandTick = setInterval(function () {
        var l = Math.max(0, G.timerEnd - Date.now()), e = $('seat_' + G.turn);
        if (e) { var b = e.querySelector('.sand b'); b.textContent = Math.ceil(l / 1000); e.querySelector('.sand').classList.toggle('low', l < 5000); }
        if (l < 5000 && l > 0 && Math.floor(l / 1000) !== lastTic) { lastTic = Math.floor(l / 1000); sfx('tic', 0.5); }
      }, 200);
    }
    if (!p.bot) sfx('oud1', 0.4);
    if (p.bot) botTimer = later(function () { botTurn(p); }, (G.vuln ? 3400 : 1300) + rnd(900));
    else if (p.off) offTimer = later(function () { if (cur() === p && p.off) botTurn(p); }, 4000);
    drawGame(); dirty();
  }
  function timeUp(p) {
    if (cur() !== p || G.phase !== 'play') return;
    toast('Trop tard, ' + p.name + ' !'); sfx('rate', 0.6); if (p.st) p.st.slow++;
    if (G.drawnId) keep(p); else draw(p, true);
  }
  function closeVuln(byPid) { if (G.vuln && G.vuln !== byPid) G.vuln = null; }

  function play(p, id, color) {
    if (cur() !== p || G.busy) return;
    var c = null; p.hand.forEach(function (x) { if (x.id === id) c = x; });
    if (!c) return;
    if (!canPlay(c) || (G.drawnId && G.drawnId !== c.id)) return badPlay(p, c);
    if (isWild(c) && COLORS.indexOf(color) < 0) color = bestColor(p);
    closeVuln(p.pid);
    clearTurnTimers(); G.timerEnd = 0; G.busy = true;
    p.hand.splice(p.hand.indexOf(c), 1);
    if (p.hand.length >= 2) p.said = false;
    var i = G.turn;
    sfx('pose' + (1 + rnd(4)), 1);
    fly(seatPos[i], DISC, img(c), function () {
      addDiscard(c); G.disc.push(c);
      var skip = 0;
      if (isWild(c)) { G.color = color; $('colorGem').classList.remove('pulse'); void $('colorGem').offsetWidth; $('colorGem').classList.add('pulse'); }
      else G.color = c.c;
      if (c.v === 'p2') { G.pending += 2; G.pendType = 'p2'; sfx(G.pending > 2 ? 'darb_phrase' : 'darb_dum', 1); banner(G.pending > 2 ? 'Et ça continue ! +' + G.pending : '+2 !'); bump(); }
      else if (c.v === 'wild4') { G.pending += 4; G.pendType = 'w4'; p.st.w4++; sfx('darb_phrase', 1); sfx('oud3', 0.45); banner((G.pending > 4 ? 'Et ça continue ! +' : '+') + G.pending + ' · ' + CNAME[color]); bump(); }
      else if (c.v === 'wild') { sfx('the_verse', 0.7); sfx('oud2', 0.45); banner('Couleur : ' + CNAME[color]); }
      else if (c.v === 'rev') { G.dir = -G.dir; sfx('whoosh', 0.9); banner('Changement de sens !'); if (G.players.length === 2) skip = 1; }
      else if (c.v === 'skip') { skip = 1; sfx('darb_dum', 1); sfx('oud3', 0.4); banner('Passe ton tour, ' + G.players[nextIdx(i)].name + ' !'); }
      if (p.hand.length === 1 && !p.said) {
        G.vuln = p.pid;
        if (p.bot && Math.random() < lv().say) later(function () { if (G.vuln === p.pid) wahid(p); }, lv().sayT[0] + rnd(lv().sayT[1]));
        scheduleBotContre(p);
      }
      if (p.hand.length === 0) { G.busy = false; return winRound(p); }
      G.turn = nextIdx(i, 1 + skip); G.busy = false;
      beginTurn();
    }, 480);
    dirty();
  }
  function badPlay(p, c) {
    closeVuln(p.pid);
    clearTurnTimers(); G.timerEnd = 0; G.busy = true; G.drawnId = null;
    p.st.fail++;
    var k = 2 + G.pending; G.pending = 0; G.pendType = '';
    sfx('rate', 0.75);
    var i = G.turn;
    fly(seatPos[i], DISC, img(c), function () { fly(DISC, seatPos[i], img(c), null, 420); }, 420);
    banner('Carte interdite ! ' + p.name + ' pioche ' + k);
    if (!p.bot) pub(p.pid, { s: 'oops', card: cname(c), k: k, me: { name: p.name } });
    later(function () { takeCards(p, k, function () { G.busy = false; G.turn = nextIdx(G.turn); beginTurn(); }); }, 900);
  }
  function bump() { var e = $('cumul'); e.classList.remove('bump'); void e.offsetWidth; e.classList.add('bump'); }
  function takeCards(p, k, cb) {
    var i = G.players.indexOf(p), n = 0;
    function one() {
      if (n >= k) { sortHand(p.hand); if (p.hand.length >= 2) p.said = false; drawGame(); dirty(); if (cb) cb(); return; }
      if (!G.deck.length) { var t = G.disc.pop(); G.deck = shuffle(G.disc.map(function (c) { return c; })); G.disc = [t]; sfx('melange', 0.6); }
      var c = G.deck.pop(); if (!c) { if (cb) cb(); return; }
      p.hand.push(c); n++;
      fly(PILE, seatPos[i], CARD + 'back.webp', null, 380); sfx('pioche' + (1 + rnd(3)), 0.8);
      drawGame(); later(one, 160);
    }
    one();
  }
  function draw(p, forced) {
    if (cur() !== p || G.busy || G.drawnId) return;
    closeVuln(p.pid);
    clearTurnTimers(); G.timerEnd = 0; G.busy = true;
    if (G.pending > 0) {
      var k = G.pending; G.pending = 0; G.pendType = '';
      banner(p.name + ' pioche +' + k + ' !'); sfx('darb_roll', 0.8);
      takeCards(p, k, function () { G.busy = false; G.turn = nextIdx(G.turn); beginTurn(); });
      return;
    }
    var before = p.hand.slice();
    takeCards(p, 1, function () {
      G.busy = false;
      var c = p.hand.filter(function (x) { return before.indexOf(x) < 0; })[0] || null;
      if (!forced && c && (!p.bot || canPlay(c))) {
        G.drawnId = c.id; drawGame(); dirty();
        if (p.bot) botTimer = later(function () { play(p, c.id, bestColor(p)); }, 900);
        else if (G.set.chrono) { G.timerEnd = Date.now() + 8000 / VITE; turnTimer = setTimeout(function () { timeUp(p); }, 8000 / VITE); }
        return;
      }
      G.turn = nextIdx(G.turn); beginTurn();
    });
  }
  function keep(p) {
    if (cur() !== p || !G.drawnId) return;
    clearTurnTimers(); G.drawnId = null; G.turn = nextIdx(G.turn); beginTurn();
  }
  function wahid(p) {
    if (p.said || p.hand.length > 2) return;
    if (!(G.vuln === p.pid || (cur() === p && p.hand.length <= 2))) return;
    p.said = true; if (G.vuln === p.pid) G.vuln = null;
    bubble('bulle_wahid', p.name); sfx('voix_wahid', 1, { duck: 1800, level: 0.25 }); sfx('darb_roll', 0.7);
    drawGame(); dirty();
  }
  function contre(p) {
    var v = G.vuln && P(G.vuln);
    if (!v || v === p || !opponents(p, v)) return;
    G.vuln = null; if (p.st) p.st.contre++;
    bubble('bulle_contre', p.name + ' contre ' + v.name + ' !'); sfx('voix_contre', 1, { duck: 2200, level: 0.2 });
    later(function () { takeCards(v, 2); banner(v.name + ' pioche 2 cartes'); }, 900);
    dirty();
  }
  function scheduleBotContre(off) {
    G.players.forEach(function (b) {
      if (!b.bot || b === off || !opponents(b, off) || Math.random() > lv().contre) return;
      later(function () { if (G.vuln === off.pid && !off.said) contre(b); }, lv().cT[0] + rnd(lv().cT[1]));
    });
  }

  /* ---------- ordinateurs ---------- */
  function bestColor(p) {
    var cnt = { r: 0, y: 0, g: 0, b: 0 }; p.hand.forEach(function (c) { if (!isWild(c)) cnt[c.c]++; });
    return COLORS.slice().sort(function (a, b) { return cnt[b] - cnt[a]; })[0];
  }
  function botTurn(p) {
    if (cur() !== p || G.phase !== 'play' || G.busy) return;
    var L = G.set.level, ok = p.hand.filter(canPlay);
    if (L === 'facile') {
      var bad = p.hand.filter(function (c) { return !canPlay(c); });
      if (bad.length && Math.random() < lv().err) return play(p, bad[rnd(bad.length)].id, bestColor(p));
      if (!ok.length) return draw(p);
      var pick = ok[rnd(ok.length)];
      return play(p, pick.id, COLORS[rnd(4)]);
    }
    if (!ok.length) return draw(p);
    var nx = G.players[nextIdx(G.turn)], lim = L === 'difficile' ? 3 : 2, danger = nx.hand.length <= lim && opponents(p, nx);
    var mate = !opponents(p, nx) && nx !== p;
    function score(c) {
      var s = 0;
      if (isWild(c)) s -= 30; if (c.v === 'wild4') s -= 10;
      if (c.c === G.color) s += 10;
      if (['p2', 'skip', 'rev'].indexOf(c.v) >= 0) s += danger ? 40 : -5;
      if (c.v === 'wild4' && danger) s += 45;
      if (L === 'difficile') {
        if (mate && ['p2', 'skip', 'wild4'].indexOf(c.v) >= 0) s -= 40; // ne pas attaquer son équipier
        if (p.hand.length <= 3 && !isWild(c)) s += 8; // se débarrasser vite
        if (G.pending && (c.v === 'p2' || c.v === 'wild4')) s += 30;
      }
      if (!isNaN(+c.v)) s += +c.v * 0.5;
      return s + Math.random() * (L === 'difficile' ? 1 : 3);
    }
    ok.sort(function (a, b) { return score(b) - score(a); });
    play(p, ok[0].id, bestColor(p));
  }

  /* ---------- fin de manche / partie ---------- */
  function winRound(p) {
    clearTurnTimers(); G.timerEnd = 0; G.vuln = null;
    G.lastWinner = p;
    if (G.set.mode === 'duo') G.players.forEach(function (x) { if (x.team === p.team) x.wins++; }); else p.wins++;
    var done = p.wins >= need();
    G.phase = done ? 'over' : 'roundEnd';
    sfx('darb_roll', 1); bubble('bulle_wahid', G.set.mode === 'duo' ? 'Équipe ' + teamName(p.team) + ' gagne !' : p.name + ' gagne !');
    drawGame(); dirty();
    if (done) later(showPodium, 2600);
    else later(function () { if (G.phase === 'roundEnd') nextRound(); }, 9000);
  }
  function teamName(t) { return t ? 'Bleue' : 'Émeraude'; }
  function ranking() {
    if (G.set.mode === 'duo') {
      var t = [0, 1].map(function (k) { var m = G.players.filter(function (p) { return p.team === k; }); return { name: 'Équipe ' + teamName(k), sub: m.map(function (p) { return p.name; }).join(' & '), photos: m.map(pic).filter(Boolean), wins: m[0] ? m[0].wins : 0, left: m.reduce(function (a, p) { return a + p.hand.length; }, 0) }; });
      return t.sort(function (a, b) { return b.wins - a.wins || a.left - b.left; });
    }
    return G.players.map(function (p) { return { name: p.name, sub: G.set.rounds > 1 ? p.wins + ' manche' + (p.wins > 1 ? 's' : '') + ' gagnée' + (p.wins > 1 ? 's' : '') : (p.hand.length ? p.hand.length + ' carte' + (p.hand.length > 1 ? 's' : '') + ' en main' : 'Plus aucune carte !'), wins: p.wins, left: p.hand.length, photos: pic(p) ? [pic(p)] : [] }; })
      .sort(function (a, b) { return b.wins - a.wins || a.left - b.left; });
  }
  function pic(p) { return p.photo || (p.av != null ? UI + 'av' + p.av + '.webp' : null); }
  function titles() {
    var out = [];
    [['w4', 'Roi du +4'], ['contre', 'Le Vigilant'], ['fail', 'Le Distrait'], ['slow', 'La Tortue']].forEach(function (d) {
      var best = null; G.players.forEach(function (p) { if (p.st && p.st[d[0]] > 0 && (!best || p.st[d[0]] > best.st[d[0]])) best = p; });
      if (best) out.push({ t: d[1], name: best.name, n: best.st[d[0]] });
    });
    return out;
  }
  function showPodium() {
    showScene('podium'); A.music(null); sfx('victoire', 1); later(function () { if (G.phase === 'over') A.music('musique_accueil'); }, 17500);
    confetti(14000);
    var r = ranking(), pos = [{ x: 959, y: 395 }, { x: 482, y: 520 }, { x: 1435, y: 572 }], h = '';
    r.slice(0, 3).forEach(function (x, i) {
      var ph = (x.photos || []).map(function (u) { return '<img class="ph' + (u.indexOf('data:') ? ' av' : '') + '" src="' + u + '" alt="">'; }).join('');
      h += '<div class="pn" style="left:' + pos[i].x + 'px;top:' + (pos[i].y - (ph ? 150 : 0)) + 'px;animation-delay:' + (1.2 - i * 0.4) + 's">' + (ph ? '<div class="phs">' + ph + '</div>' : '') + '<b>' + esc(x.name) + '</b><span>' + esc(x.sub) + '</span></div>';
    });
    $('podNames').innerHTML = h;
    $('podTitle').textContent = 'Bravo ' + r[0].name + ' !';
    var tt = titles();
    $('podTitles').innerHTML = tt.length ? '<div class="titles">' + tt.map(function (t) { return '<span><b>' + esc(t.t) + '</b>' + esc(t.name) + ' <i>(' + t.n + ')</i></span>'; }).join('') + '</div>' : '';
    $('podRest').innerHTML = (r.length > 3 ? 'Ensuite : ' + esc(r.slice(3).map(function (x) { return x.name; }).join(', ')) : 'Rejouer : OK sur la télécommande ou bouton sur le téléphone de l\'hôte');
    dirty();
  }
  function stopGame() {
    if (G.phase === 'lobby') return;
    GEN++; clearTurnTimers(); clearInterval(confT); G.busy = false; G.vuln = null; G.drawnId = null; G.timerEnd = 0;
    $('fly').innerHTML = ''; $('bubble').innerHTML = ''; $('banner').innerHTML = '';
    toast('Partie arrêtée'); backToLobby();
  }
  function backToLobby() {
    G.phase = 'lobby'; G.players = G.players.filter(function (p) { return !p.bot; });
    G.players.forEach(function (p) { p.hand = []; p.wins = 0; p.said = false; });
    fixHost(); A.music('musique_accueil'); showScene('lobby'); clearInterval(confT); $('confetti').getContext('2d').clearRect(0, 0, 1920, 1080);
    $('lobbyPlayers').innerHTML = ''; dirty();
  }

  /* ---------- connexions perdues ---------- */
  setInterval(function () {
    var now = Date.now(), ch = false;
    humans().forEach(function (p) { var off = now - (p.seen || now) > 30000; if (off !== !!p.off) { p.off = off; ch = true; } });
    if (G.phase === 'lobby') { var before = G.players.length; G.players = G.players.filter(function (p) { return p.bot || now - p.seen < 60000; }); if (G.players.length !== before) { fixHost(); ch = true; } }
    if (ch) { dirty(); if (G.phase === 'play' && cur() && cur().off && !cur().bot) beginTurn(); }
  }, 5000);

  /* ---------- télécommande ---------- */
  function quitApp() { try { tizen.application.getCurrentApplication().exit(); } catch (x) {} }
  // multitâche : quand on passe à une autre appli, on met seulement la musique en pause ; au retour, tout reprend
  var wasMuted = false;
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) { wasMuted = A.muted(); A.mute(true); }
    else { if (!wasMuted) A.mute(false); netState(navigator.onLine !== false && netOk); }
  });
  // coupure d'Internet : message sur la télé, et reprise automatique au retour du réseau
  var netOk = true, netT = null;
  function netState(ok) {
    netOk = ok; clearTimeout(netT);
    if (ok) { $('offline').classList.add('hide'); return; }
    netT = setTimeout(function () { if (!netOk) $('offline').classList.remove('hide'); }, 3000);
  }
  addEventListener('offline', function () { netState(false); });
  addEventListener('online', function () { netState(true); });
  // fenêtre « Quitter Wahid ? »
  var exitSel = 1;
  function exitOpen() { exitSel = 1; $('exitBox').classList.remove('hide'); exitDraw(); }
  function exitClose() { $('exitBox').classList.add('hide'); }
  function exitIsOpen() { return !$('exitBox').classList.contains('hide'); }
  function exitDraw() { $('exYes').classList.toggle('on', exitSel === 0); $('exNo').classList.toggle('on', exitSel === 1); }
  // fenêtre « Confidentialité » (touche bleue, INFO ou P)
  var PV = YF.PRIV;
  $('privHint').textContent = PV.hint; $('privT').textContent = PV.title; $('privK').textContent = PV.keys;
  $('privTxt').innerHTML = PV.full.map(function (x) { return '<h3>' + x[0] + '</h3><p>' + x[1] + '</p>'; }).join('');
  function privIsOpen() { return !$('privBox').classList.contains('hide'); }
  function privOpen() { $('privBox').classList.remove('hide'); $('privTxt').scrollTop = 0; }
  function privClose() { $('privBox').classList.add('hide'); }
  addEventListener('keydown', function (e) {
    var k = e.keyCode;
    if (privIsOpen()) {
      if (k === 38) $('privTxt').scrollTop -= 120; else if (k === 40) $('privTxt').scrollTop += 120;
      else if (k === 10009 || k === 8 || k === 13 || k === 406 || k === 457 || k === 80) privClose();
      e.preventDefault(); return;
    }
    if (k === 406 || k === 457 || k === 80) { if (!exitIsOpen() && (G.phase === 'lobby' || G.phase === 'over')) privOpen(); return; }
    if (exitIsOpen()) {
      if (k === 37 || k === 39) { exitSel = 1 - exitSel; exitDraw(); }
      else if (k === 13) { if (exitSel === 0) quitApp(); else exitClose(); }
      else if (k === 10009 || k === 8) exitClose();
      return;
    }
    if (k === 13) { if (G.phase === 'lobby' && (G.players.length + G.set.bots) >= 1) startGame(); else if (G.phase === 'over') backToLobby(); else if (G.phase === 'roundEnd') nextRound(); }
    if (G.phase === 'lobby') {
      if (k === 38) setOpt('bots', G.set.bots + 1); else if (k === 40) setOpt('bots', G.set.bots - 1);
      else if (k === 37 || k === 39) setOpt('mode', G.set.mode === 'duo' ? 'solo' : 'duo');
      dirty();
    }
    if (k === 10252 || k === 415 || k === 19 || k === 77) { var mu = A.mute(); toast(mu ? 'Musique coupée' : 'Musique remise'); }
    if (k === 10009 || k === 8) {
      if (G.phase === 'lobby') return exitOpen();
      if (G.phase === 'over') return backToLobby();
      if (Date.now() - (G.backAt || 0) < 3000) { G.backAt = 0; return stopGame(); }
      G.backAt = Date.now(); toast('Appuie encore sur Retour pour arrêter la partie');
    }
  });
  try { ['MediaPlayPause', 'MediaPlay', 'MediaPause', 'ColorF3Blue', 'Info'].forEach(function (n) { tizen.tvinputdevice.registerKey(n); }); } catch (x) {}

  A.preload(['the_verse', 'oud1', 'oud2', 'oud3', 'darb_dum', 'darb_tek', 'darb_phrase', 'darb_roll', 'pose1', 'pose2', 'pose3', 'pose4', 'pioche1', 'pioche2', 'pioche3', 'melange', 'distrib', 'voix_wahid', 'voix_contre', 'rate', 'tic', 'whoosh', 'clic']);
  drawSettings(); preloadAll(intro);

  // tests : ?bots=N ajoute N ordinateurs au salon, ?auto=1 lance tout seul
  var nb = Number(Q.get('bots')) || 0;
  if (nb) { G.set.bots = nb; drawSettings(); }
  if (Q.get('duo')) G.set.mode = 'duo';
  if (Q.get('manches')) G.set.rounds = Number(Q.get('manches'));
  if (Q.get('nochrono')) G.set.chrono = false;
  if (Q.get('niveau')) G.set.level = Q.get('niveau');
  if (Q.get('auto')) later(startGame, 5200);
  window.WAHID_TV = { G: G, room: room, start: startGame, onMsg: onMsg, phoneUrl: phoneUrl };
})();
