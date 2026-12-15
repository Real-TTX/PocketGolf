# PocketGolf

Multiplayer-Minigolf im Browser für [MatGame](https://github.com/Real-TTX/MatGame). Spiele neun Bahnen pro Kurs, ziele über die Bande und schubse fremde Kugeln aus der Ideallinie.

![Drei Kugeln vor einem Stapel Sandwichkekse in der Krümelküche](src/PocketGolf.Web/wwwroot/img/cover.webp)

## Eine Runde spielen

Öffne **PocketGolf** im MatGame-Portal. Wähle im Clubhaus einen Kurs, einen Modus und die Anzahl der Bots. Erstelle eine Lobby und teile den Raumcode oder den Einladungslink. Der Gastgeber startet die Partie. MatGame übernimmt die Anmeldung und erlaubt Gäste, sofern der Server sie freigibt.

| Modus | Wertung |
|---|---|
| Nacheinander | Ein Schlag pro Zug. Sobald alle Kugeln ruhen, ist der nächste Spieler an der Reihe. Die niedrigste Gesamtschlagzahl gewinnt. |
| Alle gleichzeitig | Jeder darf schlagen, sobald die eigene Kugel ruht. Die niedrigste Gesamtschlagzahl gewinnt. |
| Duell | Zwei Teilnehmer spielen im Wechsel. Wer weniger Schläge für eine Bahn braucht, gewinnt sie. Bei Gleichstand wird die Bahn geteilt. |

Ein Raum fasst bis zu acht Menschen und Bots. Für eine Solorunde einen der beiden ersten Modi mit null Bots starten. Nach zwölf Schlägen endet die Bahn für die betreffende Kugel. Nach einem Verbindungsabbruch bleibt der Platz für 60 Sekunden reserviert.

### Steuerung

- **Kamera und Zielrichtung** steuerst du mit der Maus ohne Tastendruck. Seitwärts drehst du dich um die Kugel, hoch und runter änderst du die Neigung. Die gestrichelte Linie zeigt die Schlagrichtung. Mit dem **Mausrad** zoomst du, ein Klick aufs Rad setzt Zoom und Neigung zurück.
- **Beim Rundenstart** übernimmt die Kugelkamera die Maus automatisch. **Esc** öffnet das Spielmenü und gibt den Mauszeiger frei. Mit **Weiterspielen** steuerst du wieder die Kamera. Im Multiplayer läuft die Partie im Menü weiter. Falls der Browser nach längerer Wartezeit in der Lobby noch einen Klick braucht, klicke einmal ins Spielfeld. Dieser Klick löst keinen Schlag aus.
- **Schwingen** geht mit der linken Maustaste. Halte sie gedrückt und ziehe die Maus nach unten zum Ausholen. Mit einer seitlichen Bewegung kannst du jetzt noch nachzielen. Ziehe die Maus wieder nach oben, um zu schlagen. Je schneller du kurz vor dem Treffer vorziehst, desto stärker wird der Schlag. An der Bande wird der Schläger beim Ausholen durchscheinend. Mit **Esc** oder durch Loslassen vor dem Treffer brichst du ab.
- **Auf dem Touchscreen** ziehst du zum Zielen seitwärts und zum Schlagen nach unten und wieder hoch. Zum Zielen funktionieren auch die Pfeiltasten und die Pfeile neben dem Schlagknopf.
- **Springen** kannst du während des Rollens mit der **Leertaste** oder der Taste **Springen**. Das kostet etwas Schwung und keinen zusätzlichen Schlag. Rollt die Kugel nach der Landung weiter, kannst du erneut springen. Im Duell und im Zugmodus darf nur der aktive Spieler springen.
- **Im Stand** kannst du auch die **Leertaste** oder den Schlagknopf halten und zum Schlagen loslassen. Der Ring um die Kugel zeigt die Stärke. Beim Aufladen kannst du mit den Pfeiltasten oder durch seitliches Ziehen nachzielen. **Esc** bricht das Aufladen ab.

Über **Übersicht** lässt sich die Bahn von oben betrachten. Über das Lautsprechersymbol kannst du die Spielgeräusche ausschalten. Der Browser merkt sich die Einstellung.

### Lupfer, Bandenschläge und Einlochen

- Drücke vor dem Aufladen **J** oder tippe auf **Lupfer**. Die Auswahl gilt für einen Schlag. Beim Aufladen zeigt der hellblaue Bogen die freie Flugbahn. Auf dem Mond fliegst du länger. Landest du außerhalb der Bahn, kehrst du zur letzten Schlagposition zurück. Der Versuch zählt als ein Schlag.
- Spiele flach gegen die Bande, um die Ecke zu kommen. Kräftige Treffer federn stärker zurück. Die gelbe Verlängerung der Ziellinie zeigt die ungefähre Richtung nach dem ersten Bandenkontakt oder die Stoßrichtung einer ruhenden Mitspielerkugel. Gefälle, bewegliche Hindernisse und weitere Kontakte können das Ergebnis verändern.
- Ein voller Treffer gibt fast den ganzen Schwung an die andere Kugel weiter. Streifst du sie seitlich, laufen die Kugeln in unterschiedliche Richtungen. Auch in der Luft können sie zusammenstoßen. Ein Treffer kostet den getroffenen Spieler keinen Schlag.
- **Am Lochrand** zählt das Tempo. Ein mittiger Putt verträgt mehr Schwung als ein seitlicher. Ist die Kugel zu schnell, kann sie an der gegenüberliegenden Kante hochspringen oder seitlich abprallen.

## Kurse und Kugeln

| Spielwelt | So spielt sich der Kurs |
|---|---|
| Korsarenkai | Auf dem Fährdeck und in der Kielspur lenkt die Strömung deinen Schlag. |
| Mondstation Selene | Weniger Schwerkraft verlängert Sprünge. Staubfelder bremsen vor der nächsten Kurve. |
| Oase der Winde | Sand kostet Schwung. Am Dünenkamm führen zwei Wege um das Hindernis. |
| Comic-Kiez | Enge Zickzackkurven für Bandenschläge und türkisfarbene Felder, die der Kugel Schub geben. |
| Alpengrün | Steile Anstiege und schnelle Abfahrten. Auf Eis rollt die Kugel besonders weit. |
| Zinnenburg | Unter dem Fallgatter zählt das Timing. Im Zwinger führen die Wege wieder auf einer schmalen Brücke zusammen. |
| Spukmoor | Das feuchte Grün rollt schnell, Moos bremst. Auf den Stegen schwingen Hindernisse durch die Schlaglinie. |
| Krümelküche | Springe vom Pfannenwender, bremse im Honig und erwische die richtige Stellung des Schwenklöffels. |
| Neonviertel | Kurze Bahnen mit 12 bis 32 Metern, farbigen Portalpaaren und Lichtwänden, die bei hohem Tempo durchlässig werden. |
| Orbit-Express | 56 bis 128 Meter lange Bahnen mit großen Höhenunterschieden, niedriger Schwerkraft und einem Beschleunigerring im Finale. |

Alle 90 Bahnen haben eine eigene Linienführung und Schlagaufgabe. Zu Beginn jeder Bahn erscheint der Spieltipp. Während der Runde lässt er sich über die Hilfe erneut lesen.

| Welt | Bahn 1 | Bahn 2 | Bahn 3 | Bahn 4 | Bahn 6 | Bahn 8 |
|---|---|---|---|---|---|---|
| Korsarenkai | Tonnenlinie | Schräges Fährdeck | Trichter aus Ankertauen | Rollende Fässer | Ebbe im Watt | Gegenläufige Kielwirbel |
| Mondstation Selene | Fangschleife | Repulsorkrater | Klappende Solarpaneele | Andockstrahl | Mondgeysir | Doppelte Ionenweiche |
| Oase der Winde | Krugtore | Wanderdüne | Teppichspuren | Wasserrad | Kristall-Doppelbande | Quellfassung mit Tempolimit |
| Comic-Kiez | Plakatsäulen | Ampelschub | Luftschlauch | Gegenläufige Rolltreppen | Waschbürsten | Skatesprung mit Klebelandung |
| Alpengrün | Holzstoßbande | Geröllrinne | Schmaler Grat | Weidegatter | Schmelzwasserbach | Federnde Kuhglocken |
| Zinnenburg | Einweg-Drehkreuz | Schachhof | Schildbande | Mühlkanal | Gegengewicht | Stoßramme |
| Spukmoor | Wandernde Irrlichter | Moorgrund | Fluchkurve | Pulsierender Bannkreis | Rippengang | Spiegelnder Zeitpuls |
| Krümelküche | Pfannenwender | Honigbremse | Gabelzinken | Butterabfahrt | Schwenklöffel | Kuchenkarussell |
| Neonviertel | Reklameportal | Lichtwand | Münzschlitz | Tanzmatte | Sprung aufs Dach | Spiegelpuls |
| Orbit-Express | Schleuse | Doppelter Düsensprung | Plasmaspur | Asteroidengürtel | Hochfläche | Reaktortunnel |

Auf den Bahnen 5, 7 und 9 warten diese Abkürzungen und Hindernisse.

| Welt | Bahn 5 | Bahn 7 | Finale auf Bahn 9 |
|---|---|---|---|
| Korsarenkai | Auf dem Frachter landen | Unter der angehobenen Kranlast durchspielen | Vom Schiffsbug über den Kraken springen |
| Alpengrün | Über die Schneeschanze springen | Auf Eis die Slalomtore schneiden | Im Lawinenfeld Schwung für die Abfahrt holen |
| Mondstation Selene | Einen Transitring im Flug treffen | Den rollenden Ball um den Magnetkern ziehen lassen | Mit der Schwerkraftschleuder aufs Landefeld fliegen |
| Comic-Kiez | Den Flipperstößel treffen | Über die schräge Graffiti-Bande in den Hinterhof spielen | Am Flipperpilz in die Seitengasse abprallen |
| Oase der Winde | Im Sandtrichter versinken und an der Quelle auftauchen | Gegen zwei seitliche Luftströme zielen | Den Sandwirbel für die Dünenkurve nutzen |
| Zinnenburg | Über die abgesenkte Zugbrücke rollen | Durch drei versetzte Mauerscharten zielen | Zwei Fallgatter mit verschiedenem Takt passieren |
| Spukmoor | Mit dem Runentor durch Grabsteine rollen | Am schwingenden Gruftpendel vorbeiputten | Mit dem Spiegelportal die Moorschleife abkürzen |
| Krümelküche | Durchs Abflussrohr rollen | Zwischen zwei gegenläufigen Quirlen hindurchspielen | Vom Toaster über den Mixer springen |
| Neonviertel | Zwischen zwei Portalpaaren wählen | Zwei Lichtwände mit Schwung durchbrechen | Den Pfeil im Spielautomaten abpassen |
| Orbit-Express | Zwei Wurmlöcher verbinden | Über das Tal zur Andockspur schießen | Durch den Ring quer über die Schlucht fliegen |

Unter **Ausrüstung** kannst du zwölf Kugeln mit sieben Schlägern kombinieren. Die Vorschau zeigt beide zusammen. Deine Auswahl bleibt im Browser gespeichert. Beim Zuschauen im Duell und im Modus **Nacheinander** folgt die Kamera der aktiven Kugel. Du siehst, wie der Spieler seinen Schläger ausrichtet, ausholt und schlägt.

Mit **Galaxie** spielst du einen kleinen Gasplaneten mit Ringen und Mond. Sein Sternenschweif folgt der Flugbahn auch beim Springen. Der **Feuerball** lässt die Bahn dort kurz brennen, wo er den Boden berührt. Beim Sprung fliegen nur Funken hinterher. Die Spuren sind auch für Mitspieler sichtbar und verändern weder den Kugelradius noch das Rollverhalten. Unter **Ausrüstung → Kugeln → Spur** kannst du alle zwölf Varianten ausprobieren.

Jede Kugel hat eine eigene Animation beim **Einlochen**. Der Feuerball lässt eine Feuersäule aus dem Loch schießen, Galaxie kreist in ein schwarzes Loch und der Koi springt aus dem Wasser. Unter **Ausrüstung → Kugeln → Einlochen** kannst du sie in der 3D-Vorschau ausprobieren. Treffen mehrere Kugeln fast gleichzeitig, siehst du zuerst deinen eigenen Effekt. Bei reduzierter Bewegung bleiben die Verzierungen ruhig, die Leuchtspuren und Einlocheffekte entfallen und die Vorschau zeigt ein Standbild.

Im Reiter **Schläger** siehst du eine Vorschau vom Ausholen bis zum Abschlag. Beim Inferno wachsen die Flammen mit dem Ausholen. Die Schlagstärke bestimmt, wie viele Funken beim Ballkontakt fliegen und wie weit sie streuen. Wellenreiter wirft Gischt auf, Gletscher lässt Eiskristalle wachsen, und Kirschblüte verteilt Blütenblätter. Hochvolt schickt Blitze über den Schaft. Bei Eklipse kreisen Sterne um eine kleine Sonnenfinsternis. Der Profi bleibt bei einer leuchtenden Zielmarke und einem kurzen Funkeln.

## Eigene Bahnen

Im **Bahneditor** gibt es drei Speicherplätze im aktuellen Browser. Jeder Kurs hat eine bis neun Bahnen. Wähle eine Spielwelt und passe Länge, Breite, Brücke oder Tunnel an. Verschiebe die fünf Punkte für Kurven und ändere die Höhe des ausgewählten Punktes. Wähle ein Bauteil und tippe auf die Bahn. Ein Portal braucht einen Ein- und einen Ausgang. Rot markierte Teile stehen zu dicht zusammen.

**Bahn testen** öffnet die aktuelle Bahn als private Probe. Über das Pausenmenü gelangst du zurück. **Lobby erstellen** startet eine Lobby mit dem gesamten Kurs, dem gewählten Modus und den Bots. Der Server prüft den Entwurf und überträgt die Bahnen an alle Teilnehmer. Sie brauchen nur den Raumcode oder den Link. Eigene Kurse zählen nicht für die Profilstatistik. Die Administration kann den Bahneditor unter `/Admin/PocketGolf` deaktivieren.

## Administration

Unter `/Admin/PocketGolf` sehen MatGame-Administratoren die Räume und ihre Belegung. Hier lassen sich Welten freigeben, Raumgrößen begrenzen und Bots begrenzen oder ausschalten. Diese Vorgaben gelten für neu erstellte Räume. Unter **Administration → Spiele** lässt sich das gesamte Spiel aktivieren oder deaktivieren.

## Entwickeln

Die Repositories `MatGame` und `PocketGolf` liegen nebeneinander. Das Spiel ist eine .NET-10-Razor-Klassenbibliothek mit selbst gehostetem Three.js-Client und SignalR. Der Server simuliert Schläge, Kollisionen, Rampen und Bots. Der Browser zeichnet die empfangenen Spielstände. Abgeschlossene Ergebnisse speichert das Modul im PostgreSQL-Schema `pocketgolf`.

Der Browser bereitet in der Lobby die erste Bahn und während der Partie jeweils die nächste vor. Ein Web Worker baut die statische Geometrie auf. Der Browser bereitet die Shader im selben WebGL-Kontext vor, den die Partie nutzt. Fehlt die vorbereitete Bahn oder weichen die Daten vom aktuellen Serverstand ab, baut der Client sie beim Wechsel direkt auf.

Mit `?frames=motion1` am SignalR-Hub meldet ein Client Unterstützung für kompakte Bewegungsdaten an. Sobald alle verbundenen Spieler diese unterstützen, überträgt der Server zwischen vollständigen Spielständen nur die Bewegungs- und Spieldaten. Jede dieser Nachrichten enthält die aktuellen Positionen aller Kugeln. Bei Änderungen der Besetzung, der Bahn oder der abgeschlossenen Ergebnisse und spätestens nach 40 Revisionen folgt ein vollständiger Spielstand.

```powershell
# Im PocketGolf-Repository
dotnet test PocketGolf.slnx -c Release
node --test tests/browser/*.test.mjs

# Im MatGame-Repository mit enthaltener PocketGolf-Integration
./scripts/redeploy.ps1
```

Mit dem lokalen MatGame-Stack ist das Spiel unter [localhost:2770/pocketgolf/](http://localhost:2770/pocketgolf/) erreichbar. Für Browser-Partien muss der Reverse Proxy SignalR unter `/pocketgolf/hub` durchlassen.

Three.js und SignalR stehen unter der MIT-Lizenz. Für Inter und Barlow gilt die SIL Open Font License. Die Lizenzen liegen bei den jeweiligen Dateien unter `wwwroot/lib` und `wwwroot/fonts`.
