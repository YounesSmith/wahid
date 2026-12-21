/* Wahid — textes de confidentialité (télé et téléphone), en français et en anglais */
(function () {
  'use strict';
  var YF = window.YF = window.YF || {};
  var URL_PP = 'https://younessmith.github.io/wahid/confidentialite.html';
  var T = {
    fr: {
      title: 'Confidentialité',
      hint: 'Confidentialité : touche bleue ou INFO',
      keys: '▲ ▼ pour faire défiler · Retour pour fermer',
      full: [
        ['Données utilisées', 'Prénom : chaque joueur écrit un prénom ou un pseudo pour être reconnu pendant la partie. Photo (facultative) : un joueur peut prendre une photo de son visage avec son téléphone, seulement après l\'avoir accepté. Elle est réduite à une petite image et affichée sur la télé à côté de son prénom. Aucun compte n\'est créé. Le jeu ne demande ni courriel, ni numéro de téléphone, ni localisation, ni paiement.'],
        ['Pourquoi', 'Le prénom et la photo servent uniquement à afficher la place de chaque joueur sur la télé pendant la partie.'],
        ['Où vont ces données', 'Le prénom, la photo et les actions de jeu passent du téléphone à la télé par un service public de messagerie en temps réel (MQTT, connexion chiffrée). Ils ne sont enregistrés sur aucun serveur du jeu.'],
        ['Combien de temps', 'La télé efface tout quand l\'application est fermée. Le prénom et la photo restent seulement sur le téléphone du joueur, pour ne pas les retaper à chaque partie.'],
        ['Tes droits', 'Le bouton « Supprimer ma photo » du téléphone efface la photo du téléphone et de la télé. Effacer les données du navigateur du téléphone efface aussi le prénom. Sans photo, on peut jouer normalement.'],
        ['Publicité et suivi', 'Aucune publicité, aucun suivi, aucune donnée vendue ou partagée.'],
        ['Enfants', 'Jeu familial : un enfant doit avoir l\'accord d\'un parent avant d\'ajouter sa photo.'],
        ['Contact', 'boutuil.younes@hotmail.com · Politique complète : ' + URL_PP]
      ],
      join: 'Ton prénom (et ta photo si tu en ajoutes une) sert seulement à t\'afficher sur la télé pendant la partie. Rien n\'est enregistré sur un serveur.',
      link: 'Politique de confidentialité',
      askT: 'Ta photo',
      ask: 'Ta photo sera réduite et affichée sur la télé à côté de ton prénom, seulement pendant la partie. Elle reste sur ton téléphone et n\'est enregistrée sur aucun serveur. Tu peux la supprimer quand tu veux. Pour un enfant, demande l\'accord d\'un parent.',
      yes: 'J\'accepte, prendre la photo',
      no: 'Non merci',
      del: 'Supprimer ma photo',
      deleted: 'Photo supprimée'
    },
    en: {
      title: 'Privacy',
      hint: 'Privacy: blue key or INFO',
      keys: '▲ ▼ to scroll · Return to close',
      full: [
        ['Data used', 'First name: each player enters a first name or nickname to be recognized during the game. Photo (optional): a player can take a picture of their face with their phone, only after agreeing to it. It is reduced to a small image and shown on the TV next to their name. No account is created. The game does not ask for an email, phone number, location or payment.'],
        ['Why', 'The name and photo are only used to show each player\'s place on the TV during the game.'],
        ['Where the data goes', 'The name, photo and game actions travel from the phone to the TV through a public real-time messaging service (MQTT, encrypted connection). They are not stored on any game server.'],
        ['How long', 'The TV deletes everything when the app is closed. The name and photo stay only on the player\'s phone, so they do not have to be entered again for each game.'],
        ['Your rights', 'The "Delete my photo" button on the phone deletes the photo from the phone and the TV. Clearing the phone\'s browsing data also deletes the name. Players can play normally without a photo.'],
        ['Advertising and tracking', 'No advertising, no tracking, no data sold or shared.'],
        ['Children', 'Family game: a child needs a parent\'s permission before adding a photo.'],
        ['Contact', 'boutuil.younes@hotmail.com · Full policy: ' + URL_PP]
      ],
      join: 'Your first name (and your photo if you add one) is only used to show you on the TV during the game. Nothing is stored on a server.',
      link: 'Privacy policy',
      askT: 'Your photo',
      ask: 'Your photo will be reduced and shown on the TV next to your name, only during the game. It stays on your phone and is not stored on any server. You can delete it at any time. For a child, ask a parent for permission.',
      yes: 'I agree, take the photo',
      no: 'No thanks',
      del: 'Delete my photo',
      deleted: 'Photo deleted'
    }
  };
  YF.PRIV = T[YF.LANG === 'en' ? 'en' : 'fr'];
  YF.PRIV.url = URL_PP;
})();
