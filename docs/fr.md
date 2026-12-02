# Uponor Smatrix

Pilotez votre plancher chauffant Uponor Smatrix depuis Gladys Assistant, **en local** : températures des pièces, humidité, températures cibles et état du chauffage, sans compte ni cloud.

## Installation

1. Dans Gladys, ouvrez **Intégrations**, puis le store des intégrations externes.
2. Cherchez **Uponor Smatrix** et cliquez sur **Installer**.
3. Attendez que le conteneur démarre : l'intégration apparaît dans la liste.

## Configuration

Ouvrez l'onglet **Configuration** et saisissez l'**Adresse du contrôleur** : l'adresse IP (ou le nom d'hôte) de votre contrôleur Uponor Smatrix sur votre réseau local, sans `http://`. Donnez-lui une adresse IP fixe dans votre box pour qu'elle ne change jamais. Vous pouvez modifier l'intervalle de rafraîchissement (60 secondes minimum). Enregistrez, puis utilisez **Tester la connexion** : le nombre de thermostats trouvés s'affiche.

## Appareils

Ouvrez **Découverte** : un appareil apparaît par thermostat (par pièce), portant le nom de la pièce sur le contrôleur. Chacun a les fonctionnalités **Température**, **Humidité** (si le thermostat a la sonde), **Température cible** (modifiable depuis Gladys) et **Chauffage** (vanne ouverte).

## Scènes et tableaux de bord

**Déclencheurs**

- **Chauffage démarré ou arrêté** : la vanne d'une pièce s'est ouverte ou fermée. Variables : `heating`, `temperature`, `setpoint`.
- **Erreur de thermostat** : un thermostat signale un défaut (pile, sonde, radio, vanne...). Variables : `status`, `temperature`.

**Actions**

- **Régler le mode absent** : active ou désactive l'abaissement éco de toutes les pièces.
- **Régler une température cible** : règle la température cible d'une pièce.
- **Rafraîchir les thermostats** : lit le contrôleur immédiatement.

**Widget** : _Vue du chauffage_ affiche en direct les températures des pièces, le mode, le mode absent, les thermostats en erreur, et un bouton pour basculer le mode absent.

## Aide

Une question ou un problème ? Posez-la sur le [forum de la communauté Gladys](https://community.gladysassistant.com) ou ouvrez une issue sur le [dépôt GitHub](https://github.com/gboulvin/gladys-uponor-smatrix/issues).
