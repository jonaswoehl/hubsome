# Analyse: verschachtelter Editor und Inhalte aus Extensions

Stand: 2026-12-04. Baut auf der Card-Registry auf (`app/src/scripts/editor/editor-card.ts`).

**Umgesetzt (2026-12-04):** Statt Slots an der Card ein Feldtyp `editor` (Kinder als Blockliste in `data`, über die
Definition bekannt, daher rekursiv gesäubert, übersetzt und gerendert). Übersetzung weiter als Kopie je Sprache. Im
Backend verschachtelte Editor-Instanzen (Variante A), kein Baummodell. Tiefe in den Theme-Einstellungen
(`max_depth`, Standard 3, Code-Grenze `editorDepthLimit` = 10). Native Container: `section`, `columns`, `tabs`; FAQ-
Antwort und Hinweistext sind Editor-Felder für Text-Cards. Offen: stabile `id`s, Drag & Drop zwischen Editoren,
Vorlagen (Patterns).

## 1. Ausgangslage

- **Datenmodell:** Inhalt ist eine flache Liste `EditorContent[] = [{ type, data, render_template? }]`. `data` ist immer
  ein String. Bei Cards mit Feldern enthält er JSON.
- **Registry:** Jede Card deklariert `kind`, `output` (`html` | `template` | `code`), `trusted`, optionale `field` und
  `render(data, context)`. Rendering, Sanitizing, Spaltenvalidierung, KI-Übersetzung und die Card-Liste des Backends
  lesen alle aus dieser einen Quelle.
- **Extensions:** `utility.editor.card({...})` registriert Cards mit Feldern. Das Backend baut daraus ein Formular, die
  Extension braucht also keinen Client-Code.
- **Grenze:** Eine Card kann keine anderen Cards enthalten. Spalten, Sektionen mit Hintergrund, Tabs oder ein
  Akkordeon mit beliebigem Inhalt gehen nur über HTML-Cards mit handgeschriebenem Markup.

## 2. Was ein verschachtelter Editor ermöglichen soll

| Anwendungsfall | Struktur |
|---|---|
| Zwei- oder dreispaltige Bereiche | Container mit Slots `column_1 … column_n` |
| Sektion mit Hintergrund, Breite, Abstand | Container mit einem Slot `main` und Feldern für das Styling |
| Tabs, Akkordeon mit freiem Inhalt | Container mit einer *Liste* von Slots (je Tab ein Slot) |
| Hero (Bild + Text + Button) | Vorlage (Pattern) aus vorhandenen Cards, kein eigener Card-Typ |
| Karten-Raster (Teaser) | Container mit Slot, der nur bestimmte Kinder annimmt |

## 3. Datenmodell

### Optionen

| Option | Beschreibung | Bewertung |
|---|---|---|
| **A. Benannte Slots** | `{ id, type, data, slot?: { [code]: EditorContent[] } }` | **Empfohlen.** Mehrere Bereiche pro Card (Spalten, Tabs) sind abbildbar, rekursiv validierbar und für Server und Client gleich zu verarbeiten. |
| B. `children: EditorContent[]` | Eine Kinderliste pro Card | Einfacher, deckt aber Spalten und Tabs nur über Hilfs-Cards ab („Spalte“ als eigene Card). Das ergibt mehr Ebenen und schlechtere Bedienung. |
| C. Flache Liste mit `parent`-Referenz | `{ id, parent, slot, … }` | Kompatibel mit dem heutigen Array, aber jede Operation muss den Baum rekonstruieren. Fehleranfällig bei verwaisten Kindern. |
| D. Kinder als JSON in `data` | Container verwaltet seinen Inhalt selbst | Ausgeschlossen: Sanitizing, Übersetzung und Validierung sähen die Kinder nicht. Das wäre eine Sicherheitslücke. |

### Empfehlung im Detail

```ts
type EditorContent = {
    /** stabil, beim Anlegen vergeben - für Übersetzung, KI-Änderungen, Drag & Drop, spätere Kommentare */
    id?: string;
    type: string;
    data?: string | null;
    render_template?: string | null;
    /** nur bei Containern: die Inhalte ihrer Bereiche */
    slot?: Record<string, EditorContent[]>;
};

type EditorCardSlot = {
    code: string;                 // z. B. "column_1", "main"
    label: string;
    /** welche Cards hinein dürfen - nach kind oder type, Standard: alle außer code */
    accept?: { kind?: EditorCardDefinition["kind"][]; type?: string[] };
    min?: number;
    max?: number;
};

type EditorCardDefinition = {
    // … wie heute …
    slot?: EditorCardSlot[] | ((data) => EditorCardSlot[]);   // Funktion: Anzahl Spalten / Tabs aus den Feldern
    render: (data, context, slot: Record<string, string>) => EditorCardOutput | string | null;
};
```

- **`slot` ist optional.** Bestehende Inhalte bleiben gültig, eine Migration ist nicht nötig.
- **`id` ist optional** und wird beim Speichern ergänzt (`normalize`). Alte Inhalte bekommen beim nächsten Speichern IDs.
- **Maximale Tiefe:** 3 Ebenen, serverseitig erzwungen. Das schützt vor Rekursionsangriffen über API oder Mitglieder und
  vor Inhalten, die im Backend nicht mehr bedienbar sind.
- **`output` eines Containers** ergibt sich aus dem strengsten Kind. Ein Container mit einem `template`-Kind ist selbst
  `template`. In einer Beschreibung (`output="html"`) dürfen deshalb nur Container stehen, deren gesamter Baum `html` ist.

## 4. Was sich ändern muss: Server

| Stelle | Änderung | Gewicht |
|---|---|---|
| `types/index.ts` | `EditorContent.slot`, `id`, `EditorCardSlot`, `render(…, slot)` | S |
| `editor-card.ts` | Rekursive Helfer: `walkEditorContent(content, visit)`, `normalize` mit Slot-Validierung (`accept`, `min`, `max`, Tiefe), `output` eines Baums | M |
| `shared/editor.ts` (`toEditorBlocks`) | Rekursive Prüfung gegen die erlaubten Typen der Spalte, auch für Kinder | S |
| `shared/sanitize.ts` (`sanitizeEditorWrite`) | **Rekursiv.** Sonst schmuggelt eine nicht vertrauenswürdige Quelle `js` oder `embed` in einen Slot. Sicherheitskritisch, braucht eigene Tests | M |
| `shared/convert.ts` (`compileEditorContent`) | Rekursiv von innen nach außen: erst die Slots zu HTML, dann `render(data, context, slotHtml)`. `css` und `js` werden global gesammelt, `once` gilt für den ganzen Baum | M |
| `ai/feature/translate.ts` | Texte über Pfade mit Slots sammeln (`[slot, "main", 2, "alt"]`). `getEditorCardText`/`setEditorCardText` werden zu baumweiten Funktionen | S |
| `routes/mcp/index.ts` | Rekursives zod-Schema (`z.lazy`), Tiefe begrenzen | S |
| KI-Werkzeuge (`ai/tool/*`, Assistent) | Erzeugen heute flache Listen. Sie müssen Slots kennen oder bewusst flach bleiben (dokumentieren) | S–M |
| Doku (`themes.md`, `api.md`) | Datenmodell, Container-Cards, Slots für Extensions | S |

**Übersetzung mit Struktur (Folgeschritt):** Heute wird pro Sprache der komplette Inhalt als JSON gespeichert.
Ändert jemand die Struktur in der Standardsprache (neue Spalte, verschobenes Bild), laufen die Übersetzungen
auseinander. Mit stabilen `id`s könnten Übersetzungen nur noch die Texte je `id` und Pfad speichern und die
Struktur immer aus der Standardsprache übernehmen. Für verschachtelte Inhalte wiegt das deutlich schwerer als heute.
Das ist eine eigene Entscheidung und sollte vor dem Bau der Container getroffen werden.

## 5. Was sich ändern muss: Client (`static/assets/scripts/editor.ts`, `partials/input/editor.hbs`)

Dieser Teil macht den Großteil des Aufwands aus. Der Editor geht heute an vielen Stellen von einer flachen Liste aus:

| Stelle heute | Problem bei Verschachtelung | Lösung |
|---|---|---|
| `editor.querySelectorAll(".editor-card")` in `buildData`, `updateDeleteButtons`, `initializeExistingCards` | Findet auch Kinder in Slots und serialisiert sie doppelt | Auf direkte Kinder einer Liste beschränken (`:scope > .editor-card-container > .editor-card`) und `buildData` rekursiv über Slot-Container aufbauen |
| `initializeSortable(editorInput, …)` | Eine Liste, Ziehen nur innerhalb | Je Slot eine sortierbare Liste. Ziehen zwischen Slots braucht eine Gruppen-Logik und eine Prüfung von `accept` beim Ablegen |
| Card-Auswahl (`/`-Befehl, Plus-Buttons) | Fügt immer in die Hauptliste ein | Ziel-Liste merken (`elementToAddCardTo` + Slot) und nach `accept` filtern |
| „Letzte Card darf nicht gelöscht werden“ | Gilt global | Pro Slot: ein leerer Slot zeigt einen Platzhalter mit Plus-Button |
| Nummerierung per CSS-Counter | Zählt quer durch alle Ebenen | `counter-reset` pro Slot, Anzeige z. B. `2.1` |
| Server-Rendering bestehender Inhalte (`{{#foreach content}}`) | Flach | Rekursives Partial `card-slot` |
| Fokus, Minimieren, Readonly, `fixed` | Pro Card | Funktioniert pro Card weiter. `fixed` muss Slots einschließen |

Empfehlung: Den Editor vor diesem Schritt in ein kleines Modell aufteilen (Baum im Speicher, das DOM daraus
gerendert), statt den Zustand weiter aus dem DOM zu lesen. Heute ist das DOM die Datenquelle (`input.data-card`).
Bei verschachtelten Inhalten wird das zur Hauptfehlerquelle.

## 6. Wie Extensions Inhalte definieren

Es gibt vier Ebenen, von einfach zu mächtig. Ebene 1 ist umgesetzt.

### Ebene 1: Cards mit Feldern (umgesetzt)

```js
utility.editor.card({
    type: "rating", kind: "element", title: "Rating", output: "html",
    field: [{ code: "stars", label: "Stars", type: "number" }],
    render: (data, context) => `<p>${"★".repeat(Number(data.stars) || 0)}</p>`
});
```

Das Backend baut das Formular. Escaping, URL-Prüfung und Markdown kommen aus dem `context`. Die KI-Übersetzung
erfasst Felder mit `translate: true`.

### Ebene 2: Container-Cards mit Slots

```js
utility.editor.card({
    type: "pricing-table", kind: "element", title: "Pricing table", output: "html",
    field: [{ code: "columns", label: "Columns", type: "select", option: [{ value: "2", label: "2" }, { value: "3", label: "3" }] }],
    slot: data => Array.from({ length: Number(data.columns) || 2 }, (_, index) => ({
        code: `column_${index + 1}`, label: `Column ${index + 1}`, accept: { kind: ["text", "element"] }
    })),
    render: (data, context, slot) => `<div class="pricing">${Object.values(slot).map(html => `<div>${html}</div>`).join("")}</div>`
});
```

- Die Extension bekommt das **bereits gerenderte und gesäuberte** HTML der Slots. Sie sieht die Kinder nicht als Daten
  und kann sie daher nicht am Sanitizing vorbei verändern.
- Wird `columns` verkleinert, bleibt der Inhalt überzähliger Slots erhalten und wird im Backend als „nicht mehr
  angezeigt“ markiert, nicht gelöscht.

### Ebene 3: Vorlagen (Patterns)

```js
utility.editor.pattern({
    code: "hero", title: "Hero", kind: "element",
    content: [
        { type: "section", data: "{\"background\":\"dark\"}", slot: { main: [
            { type: "image", data: "{\"size\":\"full\"}" },
            { type: "markdown-wysiwyg", data: "# Überschrift" },
            { type: "button", data: "{\"label\":\"Jetzt starten\",\"url\":\"/start\"}" }
        ] } }
    ]
});
```

- Eine Vorlage fügt eine **Kopie** vorhandener Cards ein und hat kein eigenes Rendering. Fällt die Extension weg,
  bleibt der Inhalt vollständig funktionsfähig.
- Themes könnten Vorlagen auch ohne Code in `config.json` liefern (`editor.pattern: [...]`). Das ist der einfachste Weg,
  dass ein Theme „seine“ Bausteine mitbringt.
- Für Redakteure ist das oft wertvoller als neue Card-Typen.

### Ebene 4: Eigene Bedienoberfläche im Backend (optional, später)

Für Cards, die mit einem Formular nicht gut bedienbar sind (Karte mit Pin, Bildausschnitt, Tabelle):

```js
utility.editor.card({ …, editor: { script: "editor/rating.js" } });
// editor/rating.js exportiert mount(element, value, onChange) und unmount()
```

- Das Skript läuft im Origin des Backends, also mit der Sitzung des Admins. Das ist vertretbar, weil Extensions schon
  heute Servercode ausführen. Es muss aber **aus dem Extension-Verzeichnis** kommen, nie aus Inhalten.
- Eine kleine, versionierte Client-API (`mount`, `onChange`, Zugriff auf Medien- und Datensatz-Auswahl) verhindert, dass
  Extensions an Interna des Editors koppeln.

### Querschnittsthemen für Extension-Inhalte

| Thema | Vorschlag |
|---|---|
| **Versionierung** | `version` an der Card und `migrate(data, from)`. Ändert eine Extension ihre Felder, werden gespeicherte Daten beim Rendern und Laden migriert |
| **Extension entfernt** | Heute: Card wird beim Rendern ausgelassen, im Backend unverändert erhalten. Optional `fallback(data)`, das statisches HTML liefert und beim Deinstallieren eingefroren wird |
| **Theme-Overrides** | Wie bei `embed`/`list`: Partial `editor-card-<type>` des Themes, wenn vorhanden. Geht nur für `template`-Inhalte (Seiten, Posts), nicht für Beschreibungen, die ohne Handlebars ausgeliefert werden |
| **Übersetzbare Texte im Backend** | Titel und Labels von Extensions gehen heute über das Backend-Wörterbuch und fallen ohne Eintrag auf den Begriff zurück. Besser: `locale/initialize` für Backend-Begriffe oder Labels als `{ en, de }` |
| **Rechte** | `trusted` bleibt der Schalter. Für Container gilt: vertrauenswürdig, sobald ein Kind es ist |

## 7. Vorgehen und Aufwand (grob)

| Phase | Inhalt | Größe |
|---|---|---|
| 0 | Entscheidung: Übersetzung pro `id` statt kompletter Kopie (Abschnitt 4) | Entscheidung |
| 1 | Datenmodell, rekursive Server-Pfade (normalize, sanitize, compile, translate, MCP), Tests für Sanitizing | M |
| 2 | Client: Editor auf ein Baummodell umbauen, Slots, Drag & Drop zwischen Slots | L |
| 3 | Native Container: `section`, `columns`, `tabs` (Akkordeon mit freiem Inhalt) | M |
| 4 | Extension-API: `slot` und `pattern`, Doku, Beispiel-Extension | S–M |
| 5 | Optional: eigene Bedienoberfläche für Extensions (Ebene 4), Versionierung und Migration | M |

## 8. Risiken und offene Entscheidungen

1. **Sanitizing rekursiv**, mit Tiefe und Größe begrenzt. Das ist der wichtigste Punkt für die Sicherheit.
2. **Übersetzungsmodell** (Kopie gegenüber Texten je `id`), siehe Abschnitt 4. Später schwer umzustellen.
3. **Bedienung auf kleinen Bildschirmen:** Mehr als 2 Ebenen sind im Backend kaum noch bedienbar, daher eine harte
   Grenze von 3.
4. **API-Nutzer**, die `content` selbst auswerten, sehen verschachtelte Strukturen. Das HTML (`html`,
   `<feld>_html`) bleibt unverändert. Ankündigen und in `api.md` dokumentieren.
5. **Handlebars in Inhalten nicht vertrauenswürdiger Schreiber (behoben):** HTML- und Markdown-Cards wurden zwar
   gesäubert, `{{…}}` blieb aber stehen und wurde im Inhalt einer Seite als Handlebars gerendert. Inzwischen escapt
   `sanitizeEditorWrite` `{{` beim Speichern (`escapeTemplate`). Das rekursive Sanitizing muss das für jeden Slot
   ebenso tun.
