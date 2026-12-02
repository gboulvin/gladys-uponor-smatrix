# Uponor Smatrix

Steuern Sie Ihre Uponor-Smatrix-Fußbodenheizung aus Gladys Assistant, **lokal**: Raumtemperaturen, Luftfeuchtigkeit, Solltemperaturen und Heizzustand, ohne Konto und ohne Cloud.

## Installation

1. Öffnen Sie in Gladys **Integrationen** und dann den Store für externe Integrationen.
2. Suchen Sie **Uponor Smatrix** und klicken Sie auf **Installieren**.
3. Warten Sie, bis der Container gestartet ist: Die Integration erscheint in der Liste.

## Konfiguration

Öffnen Sie den Reiter **Konfiguration** und geben Sie die **Adresse des Reglers** ein: die IP-Adresse (oder den Hostnamen) Ihres Uponor-Smatrix-Reglers im Heimnetz, ohne `http://`. Vergeben Sie ihm im Router eine feste IP-Adresse. Optional können Sie das Aktualisierungsintervall ändern (mindestens 60 Sekunden). Speichern Sie und nutzen Sie **Verbindung testen**: Die Anzahl der gefundenen Thermostate wird angezeigt.

## Geräte

Öffnen Sie **Erkennung**: Pro Thermostat (pro Raum) erscheint ein Gerät mit dem Raumnamen des Reglers. Jedes hat die Merkmale **Temperatur**, **Luftfeuchtigkeit** (wenn das Thermostat den Sensor hat), **Solltemperatur** (aus Gladys änderbar) und **Heizen** (Ventil offen).

## Szenen und Dashboards

**Auslöser**

- **Heizung gestartet oder gestoppt**: Das Ventil eines Raums hat geöffnet oder geschlossen. Variablen: `heating`, `temperature`, `setpoint`.
- **Thermostatfehler**: Ein Thermostat meldet einen Fehler (Batterie, Sensor, Funk, Ventil ...). Variablen: `status`, `temperature`.

**Aktionen**

- **Abwesenheitsmodus setzen**: schaltet die Eco-Absenkung aller Räume an oder aus.
- **Solltemperatur setzen**: setzt die Solltemperatur eines Raums.
- **Thermostate aktualisieren**: liest den Regler sofort.

**Widget**: _Heizungsübersicht_ zeigt live die Raumtemperaturen, den Modus, die Abwesenheit, Thermostate mit Fehler und eine Schaltfläche für den Abwesenheitsmodus.

## Hilfe

Eine Frage oder ein Problem? Fragen Sie im [Gladys-Community-Forum](https://community.gladysassistant.com) oder eröffnen Sie ein Issue im [GitHub-Repository](https://github.com/gboulvin/gladys-uponor-smatrix/issues).
