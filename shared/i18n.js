/* Wahid — langue : anglais automatique quand l'appareil n'est pas en français.
   Le jeu est écrit en français ; en anglais, chaque texte affiché est traduit à la volée. */
(function () {
  'use strict';
  var YF = window.YF = window.YF || {};
  var q = new URLSearchParams(location.search);
  var nav = (navigator.languages && navigator.languages[0]) || navigator.language || 'fr';
  var lang = (q.get('lang') || nav).toLowerCase().indexOf('fr') === 0 ? 'fr' : 'en';
  YF.LANG = lang;
  try { document.documentElement.lang = lang; } catch (e) {}

  // [motif, remplacement] — du plus précis au plus général
  var R = [
    // --- télé ---
    [/^Préparation du thé…$/, 'Brewing the tea…'],
    [/^Scanne pour jouer$/, 'Scan to play'],
    [/^ou code $/, 'or code '],
    [/^Chacun pour soi$/, 'Every player for themselves'],
    [/^Équipes de deux$/, 'Teams of two'],
    [/^Chrono \(15 s par tour\)$/, 'Timer (15 s per turn)'],
    [/^Réglages de la partie$/, 'Game settings'],
    [/^Connexion Internet perdue$/, 'Internet connection lost'],
    [/^Vérifie la connexion de la télé\. La partie reprendra dès que le réseau revient\.$/, "Check the TV's connection. The game will resume as soon as the network is back."],
    [/^Quitter Wahid \?$/, 'Quit Wahid?'],
    [/^L'hôte lance la partie depuis son téléphone \(ou touche OK\)$/, "The host starts the game from their phone (or press OK)"],
    [/^Scanne le QR code avec ton téléphone$/, 'Scan the QR code with your phone'],
    [/^En attente des joueurs · /, 'Waiting for players · '],
    [/^Au tour de $/, 'Now playing: '],
    [/^ à contrer ou piocher$/, ' to stack or draw'],
    [/^Il faut 4 joueurs en Duo : j'ajoute des ordinateurs$/, 'Duo needs 4 players: adding computers'],
    [/^Il faut 2 joueurs : j'ajoute un ordinateur$/, 'You need 2 players: adding a computer'],
    [/^Bonne partie !$/, 'Have a good game!'],
    [/^Trop tard, (.+) !$/, 'Too late, $1!'],
    [/^Et ça continue ! \+/, 'And it keeps going! +'],
    [/^Couleur : /, 'Color: '],
    [/^Changement de sens !$/, 'Reverse!'],
    [/^Passe ton tour, (.+) !$/, '$1, skip your turn!'],
    [/^Carte interdite ! Tu pioches (\d+) cartes$/, 'Wrong card! You draw $1 cards'],
    [/^Carte interdite ! (.+) pioche (\d+)$/, 'Wrong card! $1 draws $2'],
    [/^(.+) pioche \+(\d+) !$/, '$1 draws +$2!'],
    [/^(.+) pioche 2 cartes$/, '$1 draws 2 cards'],
    [/^(.+) contre (.+) !$/, '$1 calls out $2!'],
    [/^Équipe (.+) gagne !$/, 'Team $1 wins!'],
    [/^(.+) gagne la manche !$/, '$1 wins the round!'],
    [/^(.+) gagne !$/, '$1 wins!'],
    [/^Plus aucune carte !$/, 'No cards left!'],
    [/^Bravo (.+) !$/, 'Well done, $1!'],
    [/^Ensuite : /, 'Next: '],
    [/^Rejouer : OK sur la télécommande ou bouton sur le téléphone de l'hôte$/, "Play again: OK on the remote or the button on the host's phone"],
    [/^Partie arrêtée$/, 'Game stopped'],
    [/^Musique coupée$/, 'Music off'],
    [/^Musique remise$/, 'Music on'],
    [/^Appuie encore sur Retour pour arrêter la partie$/, 'Press Return again to stop the game'],
    [/^À toi !$/, 'Your turn!'],
    [/^Hôte$/, 'Host'],
    [/^Manche unique$/, 'Single round'],
    [/^Manche (\d+) \/ (\d+)$/, 'Round $1 / $2'],
    [/^Manche (\d+)$/, 'Round $1'],
    // --- téléphone ---
    [/^Choisis la couleur$/, 'Choose the color'],
    [/^Connexion à la télé…$/, 'Connecting to the TV…'],
    [/^Photo illisible, réessaie$/, "Couldn't read the photo, try again"],
    [/^✓ Visible sur la télé$/, '✓ Visible on the TV'],
    [/^La photo n'est pas arrivée\. Reprends-la\.$/, "The photo didn't arrive. Take it again."],
    [/^Envoi à la télé…$/, 'Sending to the TV…'],
    [/^Rejoindre une partie$/, 'Join a game'],
    [/^Entre le code affiché sur la télé$/, 'Enter the code shown on the TV'],
    [/^Valider$/, 'OK'],
    [/^Changer ma photo$/, 'Change my photo'],
    [/^Prends-toi en photo \(facultatif\)$/, 'Take a selfie (optional)'],
    [/^Ajouter ma photo$/, 'Add my photo'],
    [/^Ton prénom$/, 'Your first name'],
    [/^Rejoindre$/, 'Join'],
    [/^Écris ton prénom$/, 'Enter your first name'],
    [/^Connexion…$/, 'Connecting…'],
    [/^La partie est complète$/, 'The game is full'],
    [/^8 joueurs maximum$/, '8 players maximum'],
    [/^La partie a déjà commencé$/, 'The game has already started'],
    [/^Attends la prochaine !$/, 'Wait for the next one!'],
    [/^Un instant…$/, 'One moment…'],
    [/^Salut (.+) !$/, 'Hi $1!'],
    [/^Réglages$/, 'Settings'],
    [/^Ordinateurs$/, 'Computers'],
    [/^Niveau$/, 'Level'],
    [/^Chrono 15 s$/, '15 s timer'],
    [/^Manches$/, 'Rounds'],
    [/^Lancer la partie$/, 'Start the game'],
    [/^En attente que l'hôte lance la partie…$/, 'Waiting for the host to start the game…'],
    [/^Distribution des cartes…$/, 'Dealing the cards…'],
    [/^Regarde la télé !$/, 'Look at the TV!'],
    [/^Joue la carte piochée ou passe$/, 'Play the card you drew or pass'],
    [/^Réponds au \+(\d+) ou pioche !$/, 'Answer the +$1 or draw!'],
    [/^C'est ton tour !$/, "It's your turn!"],
    [/^Au tour de (.+)$/, "$1's turn"],
    [/^Sens des aiguilles d'une montre$/, 'Clockwise'],
    [/^Sens inverse$/, 'Counter-clockwise'],
    [/^Piocher \+(\d+)$/, 'Draw +$1'],
    [/^Piocher$/, 'Draw'],
    [/^Garder et passer$/, 'Keep and pass'],
    [/^Arrêter$/, 'Stop'],
    [/^Trier : par chiffre$/, 'Sort: by number'],
    [/^Trier : par couleur$/, 'Sort: by color'],
    [/^ n'a plus qu'une carte… a-t-il dit « Wahid » \?$/, ' has one card left… did they say "Wahid"?'],
    [/^À toi de jouer !$/, 'Your turn!'],
    [/^Ce n'est pas ton tour$/, "It's not your turn"],
    [/^Arrêter la partie et revenir à l'accueil \?$/, 'Stop the game and go back to the home screen?'],
    [/^Il faut (\d+) manches? pour gagner$/, function (m, n) { return n + ' round' + (n > 1 ? 's' : '') + ' needed to win'; }],
    [/^Manche suivante$/, 'Next round'],
    [/^Arrêter la partie$/, 'Stop the game'],
    [/^La manche suivante arrive…$/, 'The next round is coming…'],
    [/^Les titres$/, 'Titles'],
    [/^Rejouer$/, 'Play again'],
    [/^Quitter le jeu sur la télé$/, 'Quit the game on the TV'],
    [/^L'hôte peut relancer une partie$/, 'The host can start a new game'],
    [/^Fermer Wahid sur la télé \?$/, 'Close Wahid on the TV?'],
    // --- mots isolés et morceaux ---
    [/^Oui$/, 'Yes'], [/^Non$/, 'No'], [/^Aucun$/, 'None'],
    [/^(\d+) cartes?$/, function (m, n) { return n + ' card' + (n > 1 ? 's' : ''); }],
    [/^1 manche$/, '1 round']
  ];
  // remplacements à l'intérieur d'un texte (après les règles entières)
  var W = [
    [/(\d+) joueurs?/g, function (m, n) { return n + ' player' + (n > 1 ? 's' : ''); }],
    [/(\d+) ordinateurs?/g, function (m, n) { return n + ' computer' + (n > 1 ? 's' : ''); }],
    [/(\d+) manches? gagnées?/g, function (m, n) { return n + ' round' + (n > 1 ? 's' : '') + ' won'; }],
    [/(\d+) cartes? en main/g, function (m, n) { return n + ' card' + (n > 1 ? 's' : '') + ' in hand'; }],
    [/(\d+) manches/g, '$1 rounds'],
    [/ · chrono/g, ' · timer'],
    [/\bPartie ([A-Z0-9]{5})\b/g, 'Game $1'],
    [/Équipe Émeraude/g, 'Team Emerald'], [/Équipe Bleue/g, 'Team Blue'], [/Équipe /g, 'Team '],
    [/Bleu Majorelle/g, 'Majorelle Blue'], [/Émeraude/g, 'Emerald'], [/Grenat/g, 'Garnet'], [/Safran/g, 'Saffron'], [/\bBleue\b/g, 'Blue'],
    [/\bFacile\b/g, 'Easy'], [/\bMoyen\b/g, 'Medium'], [/\bDifficile\b/g, 'Hard'],
    [/Roi du \+4/g, 'King of +4'], [/Le Vigilant/g, 'The Watchful'], [/Le Distrait/g, 'The Absent-minded'], [/La Tortue/g, 'The Turtle']
  ];
  function tr(s) {
    if (lang === 'fr' || !s || !/[A-Za-zÀ-ÿ]/.test(s)) return s;
    var lead = s.match(/^\s*/)[0], trail = s.match(/\s*$/)[0], core = s.trim(), out = core;
    for (var i = 0; i < R.length; i++) { if (R[i][0].test(core)) { out = core.replace(R[i][0], R[i][1]); break; } }
    for (var j = 0; j < W.length; j++) out = out.replace(W[j][0], W[j][1]);
    // un texte qui commence ou finit par une espace garde ses espaces (morceaux de phrase)
    if (out === core) {
      var raw = s;
      for (var k = 0; k < R.length; k++) { if (R[k][0].test(raw)) return raw.replace(R[k][0], R[k][1]); }
      return s.replace(core, out);
    }
    return lead + out + trail;
  }
  YF.tr = tr;
  if (lang === 'fr') return;

  function walk(n) {
    if (n.nodeType === 3) { var t = tr(n.nodeValue); if (t !== n.nodeValue) n.nodeValue = t; return; }
    if (n.nodeType !== 1 || n.tagName === 'SCRIPT' || n.tagName === 'STYLE') return;
    if (n.placeholder) { var p = tr(n.placeholder); if (p !== n.placeholder) n.placeholder = p; }
    for (var c = n.firstChild; c; c = c.nextSibling) walk(c);
  }
  var _confirm = window.confirm;
  window.confirm = function (m) { return _confirm.call(window, tr(m)); };
  function start() {
    walk(document.body);
    new MutationObserver(function (list) {
      list.forEach(function (m) {
        if (m.type === 'characterData') walk(m.target);
        else for (var i = 0; i < m.addedNodes.length; i++) walk(m.addedNodes[i]);
      });
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
  }
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
})();
