# PocketGolf

Multiplayer-Minigolf im Browser für [MatGame](https://github.com/Real-TTX/MatGame). Spiele drei Bahnen pro Kurs, ziele über die Bande und schubse fremde Kugeln aus der Ideallinie.

![Drei Kugeln vor einem Stapel Sandwichkekse in der Krümelküche](src/PocketGolf.Web/wwwroot/img/cover.webp)

## Eine Runde spielen

Öffne **PocketGolf** im MatGame-Portal. Wähle im Clubhaus einen Kurs, einen Modus und die Anzahl der Bots. Erstelle eine Lobby und teile den Raumcode oder den Einladungslink. Der Gastgeber startet die Partie. MatGame übernimmt die Anmeldung und erlaubt Gäste, sofern der Server sie freigibt.

| Modus | Wertung |
|---|---|
| Nacheinander | Ein Schlag pro Zug. Sobald alle Kugeln ruhen, ist der nächste Spieler an der Reihe. Die niedrigste Gesamtschlagzahl gewinnt. |
| Alle gleichzeitig | Jeder darf schlagen, sobald die eigene Kugel ruht. Die niedrigste Gesamtschlagzahl gewinnt. |
| Duell | Zwei Teilnehmer spielen im Wechsel. Wer weniger Schläge für eine Bahn braucht, gewinnt sie. Bei Gleichstand wird die Bahn geteilt. |

Ein Raum fasst bis zu acht Menschen und Bots. Für eine Solorunde einen der beiden ersten Modi mit null Bots starten. Nach zwölf Schlägen endet die Bahn für die betreffende Kugel. Nach einem Verbindungsabbruch bleibt der Platz für 60 Sekunden reserviert.

**Steuerung.** Auf der Bahn waagerecht ziehen, die Pfeiltasten drücken oder die Pfeile neben dem Schlagknopf antippen. Leertaste oder Schlagknopf halten und zum Schlagen loslassen. Über **Übersicht** lässt sich die Bahn von oben betrachten.

## Kurse und Kugeln

| Spielwelt | Auf der Bahn |
|---|---|
| Korsarenkai | Segelschiff, Leuchtturm, Möwen und Hafenstege |
| Mondstation Selene | Forschungsstation, Solarpaneele, Satellit und Krater |
| Oase der Winde | Basar, Palmen und Pyramiden hinter den Dünen |
| Comic-Kiez | Bunte Vorstadthäuser, gestreifte Baustellenbaken und enge Hinterhofkurven |
| Alpengrün | Low-Poly-Berge, Baumstämme und Felsengassen |
| Zinnenburg | Fallgatter, Türme und gemauerte Hindernisse |
| Spukmoor | Grabsteine, Irrlichter und verwinkelte Mauern |
| Krümelküche | Riesige Tasse, Keksstapel und Käse auf einer Küchenarbeitsplatte |

Zehn der 24 Bahnen haben Sprungrampen. Unter **Meine Kugel** stehen Clubweiß, Komet, Feuerball, Neon, Sternchen und Achter zur Auswahl. Die Wahl bleibt im Browser gespeichert und ist für die Mitspieler sichtbar.

## Administration

Unter `/Admin/PocketGolf` sehen MatGame-Administratoren die Räume und ihre Belegung. Hier lassen sich Welten freigeben, Raumgrößen begrenzen und Bots begrenzen oder ausschalten. Diese Vorgaben gelten für neu erstellte Räume. Unter **Administration → Spiele** lässt sich das gesamte Spiel aktivieren oder deaktivieren.

## Entwickeln

Die Repositories `MatGame` und `PocketGolf` liegen nebeneinander. Das Spiel ist eine .NET-10-Razor-Klassenbibliothek mit selbst gehostetem Three.js-Client und SignalR. Der Server simuliert Schläge, Kollisionen, Rampen und Bots. Der Browser zeichnet die empfangenen Spielstände. Abgeschlossene Ergebnisse speichert das Modul im PostgreSQL-Schema `pocketgolf`.

```powershell
# Im PocketGolf-Repository
dotnet test PocketGolf.slnx -c Release

# Im MatGame-Repository mit enthaltener PocketGolf-Integration
./scripts/redeploy.ps1
```

Mit dem lokalen MatGame-Stack ist das Spiel unter [localhost:2770/pocketgolf/](http://localhost:2770/pocketgolf/) erreichbar. Für Browser-Partien muss der Reverse Proxy SignalR unter `/pocketgolf/hub` durchlassen.

Three.js und SignalR stehen unter der MIT-Lizenz. Für Inter und Barlow gilt die SIL Open Font License. Die Lizenzen liegen bei den jeweiligen Dateien unter `wwwroot/lib` und `wwwroot/fonts`.
