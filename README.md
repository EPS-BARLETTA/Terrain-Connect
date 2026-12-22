# TerrainConnect

Équipes, tournois et fiches de match pour l'EPS, en sport de raquette ou collectif.

- Équipes formées selon le nombre de présents et de terrains : aléatoires, équilibrées d'après les séances passées, ou fixes pour tout le cycle (compétition). Chaque équipe a sa couleur.
- Une ou plusieurs poules, planning par rotation et par terrain, minuteur de rotation.
- Rôles facultatifs tenus par les équipes au repos : arbitre, marqueur, coach.
- Scores notés par le prof, ou par les élèves sur une fiche de marque ouverte par QR code. Le résultat revient au prof par un autre QR code : rien ne passe par Internet.
- Classement par poule, fiche détaillée de chaque élève (sets, points, rôles, points marqués), suivi sur plusieurs séances.

Ouverte depuis le carnet EPS Connect, l'application reçoit la classe avec l'appel (absents et dispensés écartés) et range le bilan de chaque élève dans sa fiche. Ouverte seule, on tape la liste des joueurs et tout reste sur l'appareil.

Tests : `python3 tests/seule.py` (Playwright et Chrome).

Bibliothèques incluses : qrcode-generator (MIT, Kazuhiko Arase) et jsQR (Apache-2.0, Cosmo Wolfe).
