# Arbeitszeit

Einfache Android-App (installierbare PWA) zur Erfassung von Arbeitszeiten – komplett offline, Daten bleiben lokal auf dem Gerät.

**Funktionen:** Start/Pause/Stopp mit Live-Timer · Projekt & Notiz · manuelle Einträge bearbeiten/löschen · Summen für Tag/Woche/Monat · Soll/Ist-Saldo · automatische Pause · CSV-Export · JSON-Sicherung & Wiederherstellung · Dunkelmodus.

## Installation auf dem Handy
1. GitHub Pages für das Repo aktivieren (Settings → Pages → Branch `main`, Ordner `/`).
2. Auf dem Android-Handy in Chrome `https://belabene.github.io/` öffnen.
3. Menü (⋮) → **App installieren** / **Zum Startbildschirm hinzufügen**.

## Android-APK
Fertige APK: [`apk/arbeitszeit.apk`](apk/arbeitszeit.apk) (Debug-signiert, für die private Installation).
Selbst bauen: `cd android && gradle assembleDebug` (Android SDK 34 nötig).
Auf dem Handy „Installation aus unbekannten Quellen“ für den Browser/Dateimanager erlauben.
