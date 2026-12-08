# Konzept: Lagerbestand

Stand: 2026-12-08.

**Umgesetzt (2026-12-08)**, mit diesen Entscheidungen zu den offenen Fragen (Abschnitt 8):

- `stock_managed` ist für bestehende Artikel aus (Standard der Spalte) und für neue Artikel an (`article.data.create`).
- Stripe-Überverkauf: Die Order wird angelegt und als `stock_oversold` markiert, dazu das Event `order.oversold`.
- Varianten: Jede Variante hat ihren eigenen Bestand.
- Abo-Verlängerungen verringern den Bestand, werden aber nie blockiert.

Abweichend vom Konzept:

- Die Order speichert in `stock_change` (JSONB), was sie abgebucht hat. Eine Stornierung gibt genau das zurück.
  Orders von vor der Umsetzung haben keinen Eintrag und buchen deshalb nichts zurück. Dazu kommen `stock_oversold`
  und `stock_released` an der Order.
- Statt `assertPurchasable`, `reserve` und `release` in `shared/stock.ts` gibt es die Hooks
  `article/stock/check|reserve|release` in `app/src/scripts/hook/article/stock/`. `shared.ts` dort enthält
  `StockError`, `sum` und die Events. `shared/stock.ts` berechnet nur `sold_out`, `purchasable` und
  `stock_available` (`getState`).
- `reserve` sperrt die Zeilen mit `SELECT … FOR UPDATE` (nach uuid sortiert) statt eines bedingten `UPDATE` und gibt
  `{ change, oversold }` zurück.
- `StockError` kennt zusätzlich `not_found`.
- `order/create-from-cart` und `order/create` haben die Option `stock` (`reserve`, `oversell`, `reserved`).
- Events: `article.stock` bei jeder Änderung durch Verkauf oder Storno (statt `article.update`), `article.sold_out`
  wie geplant, dazu `order.cancel` und `order.oversold`.

Die Doku für Nutzer steht in `docs/commerce.md` (Abschnitt „Stock“). Was hier noch folgt, ist das ursprüngliche Konzept.

## 1. Ausgangslage

- `article.stock` (`DECIMAL(15,2)`, Standard `0`) wird nur gespeichert und angezeigt. Kein Verkauf verringert ihn, kein
  Warenkorb und kein Checkout prüft ihn (`docs/commerce.md`).
- In der Artikelliste gilt ein Bestand `<= 0` schon heute als „nicht auf Lager“, aber nur als Anzeige.
- **Variante oder Hauptartikel:** Jede Zeile in `article` hat ihren eigenen `stock`. Ein leerer Wert (`null`) einer
  Variante wird beim Erweitern vom Hauptartikel übernommen (`checkParentOverwrite`), aber nur für die Anzeige.
- **Menge im Warenkorb:** Eine Position mit der Menge n sind n gleiche Verknüpfungen in `resource_has_resource`
  (`cart.shared.sortByAmount`). Mengen sind also immer ganze Zahlen.

### Wo heute verkauft wird

| Weg | Ablauf | Wann ist das Geld da? |
|---|---|---|
| PayPal (`socket/frontend.ts`) | `paypal/create-order` legt die PayPal-Order an → Kunde gibt frei → `paypal/order-status: approved` → **Capture** (`get-order-confirmation`) → `order/create-from-cart` → `payment/create` | erst mit dem Capture, und den löst hubsome selbst aus |
| Stripe Checkout (`stripe/create-checkout`) | Checkout-Session → Kunde zahlt bei Stripe → Webhook → `recordCheckoutPayment` → `order/create-from-cart` | **vor** dem Anlegen der Order, hubsome kann es nicht mehr verhindern |
| Abo-Verlängerung (`recordSubscriptionPayment`) | Provider bucht ab → Webhook → `order/create` | vor dem Anlegen der Order |
| Abo-Start (`stripe/create-subscription-checkout`, PayPal-Abo) | Checkout beim Provider | vor dem Anlegen der Order |
| API `POST /order` | noch `501 not_implemented` | – |
| Backend `order/create` | Listener ist leer | – |

Alle Orders entstehen am Ende in `order/create-from-cart`: `order/create` legt dafür einen eigenen Warenkorb an. Dort
wird der Bestand verringert.

## 2. Ziele

1. Jeder Verkauf verringert den Bestand eines Artikels, dessen Bestand geführt wird.
2. Ein Artikel ohne Bestand oder mit zu wenig Bestand kann nicht gekauft werden.
3. Ein Artikel lässt sich von Hand als ausverkauft markieren, auch wenn er noch Bestand hat. Dann ist kein Kauf möglich.
4. Frontends (Theme-Templates, Frontend-Runtime, REST-API, MCP) können ablesen, ob ein Artikel gerade kaufbar ist.
5. Bestehende Shops ändern ihr Verhalten nicht unbemerkt. Ein Spendenartikel mit Bestand 0 darf nach dem Update nicht
   plötzlich unverkäuflich sein.

## 3. Datenmodell

### Neue Spalten an `article`

| Spalte | Typ | Standard | Bedeutung |
|---|---|---|---|
| `stock_managed` | `BOOLEAN` | `0` | Der Bestand wird geführt: Verkäufe verringern ihn, ohne Bestand kein Kauf. Ohne diesen Schalter ist `stock` wie bisher nur eine Information, und der Artikel ist unbegrenzt verkäuflich (Spenden, digitale Güter, Dienstleistungen). |
| `sold_out_manual` | `BOOLEAN` | `0` | Von Hand ausverkauft. Gilt unabhängig von `stock_managed` und vom Bestand. |

`stock` bleibt, wie es ist. Mit `stock_managed = 0` als Standard ändert sich nach dem Update für keinen bestehenden
Artikel etwas. Siehe aber die offene Frage 1.

### Berechnete Eigenschaften (in `article.shared.extend`)

Diese Eigenschaften werden nicht gespeichert, sondern beim Erweitern berechnet. Damit stehen sie überall zur Verfügung,
wo ein Artikel ausgeliefert wird: im Cache, in Templates (`@root.article`), in der REST-API, im MCP und in Webhooks.

| Eigenschaft | Wert |
|---|---|
| `sold_out` | `sold_out_manual` **oder** (`stock_managed` **und** `stock < 1`) |
| `purchasable` | `published` **und nicht** `sold_out` |
| `stock_available` | `stock_managed` ? max(0, floor(`stock`)) : `null` (`null` heißt unbegrenzt). Für Anzeigen wie „nur noch 3 verfügbar“. |

Varianten: Die Werte werden erst **nach** dem Übernehmen der Werte des Hauptartikels berechnet. Verringert wird aber
immer die Zeile, die verkauft wurde, also die Variante. Ein geteilter Bestand von Hauptartikel und Varianten ist nicht
vorgesehen (offene Frage 3).

Die Typen `ArticleRaw`, `Article`, `ArticleInsert` und `ArticleUpdate` bekommen die neuen Felder. Die REST-API liefert
sie automatisch mit, weil sie aus dem Cache liest. `sold_out` und `purchasable` sind nur lesbar.

## 4. Prüfen und Verringern

Ein neues Modul `app/src/scripts/shared/stock.ts`, genutzt von den Hooks:

```ts
/** wirft StockError, wenn ein Artikel der Liste nicht in der Menge kaufbar ist */
assertPurchasable(items: { uuid, amount }[]): void
/** verringert den Bestand aller Artikel mit geführtem Bestand in einer Transaktion - alles oder nichts */
reserve(items: { uuid, amount }[], options: { allow_negative?: boolean }): Promise<StockChange[]>
/** gibt Bestand zurück (Fehlschlag nach reserve, Stornierung) */
release(changes: StockChange[]): Promise<void>
```

`reserve` läuft in **einer** Transaktion (`transaction()` aus `database/setup/connection.ts`). Für jeden Artikel wird
genau eine bedingte Anweisung ausgeführt, so dass zwei gleichzeitige Käufe nicht beide das letzte Stück bekommen:

```sql
UPDATE article SET stock = stock - $amount
WHERE uuid = $uuid AND stock_managed AND NOT sold_out_manual AND stock >= $amount
RETURNING stock
```

Gibt die Anweisung keine Zeile zurück, wird die ganze Transaktion zurückgerollt und ein `StockError` mit dem Artikel
geworfen. Artikel ohne geführten Bestand werden nur auf `sold_out_manual` geprüft. Danach werden die betroffenen
Artikel im Cache aktualisiert (`core.cache.core.updateResource("article", uuid)`).

### Wo geprüft und wo verringert wird

| Stelle | Prüfen | Verringern | Bei zu wenig Bestand |
|---|---|---|---|
| `cart/add-article`, `cart/set-article` | ja, mit der Menge, die danach im Warenkorb liegt | nein | Fehler, der Artikel kommt nicht in den Warenkorb |
| `paypal/create-order`, `stripe/create-checkout` | ja, der ganze Warenkorb | nein | Fehler an das Frontend (`paypal/order-error` (neu), `stripe/checkout-error`), es wird keine Zahlung angelegt |
| `paypal/order-status: approved` | – | **ja, vor dem Capture** | kein Capture, der Kunde zahlt nicht, Fehler an das Frontend. Schlägt der Capture fehl, wird der Bestand zurückgegeben. |
| `order/create-from-cart` | – | ja, wenn nicht schon geschehen (PayPal reicht die `StockChange`s durch) | bricht ab, die Order wird nicht angelegt |
| Stripe-Webhook (`recordCheckoutPayment`) | – | ja, mit `allow_negative` | Das Geld ist schon da. Die Order wird trotzdem angelegt, der Bestand kann negativ werden. Die Order bekommt einen Vermerk „überverkauft“ und ein Event `order.oversold` (offene Frage 2). |
| Abo-Verlängerung | – | ja, mit `allow_negative` | Eine laufende Verlängerung wird nie blockiert |
| Abo-Start | ja, beim Anlegen des Checkouts | beim Anlegen der ersten Order | wie bei Stripe |

Damit ist der Kauf bei PayPal und bei allem, was über den Warenkorb läuft, wirklich verhindert. Bei Stripe ist das
Zeitfenster zwischen dem Start des Checkouts und dem Webhook offen. Es lässt sich nur mit einer Reservierung schließen
(Abschnitt 7).

### Stornierung

`order/cancel` ist heute leer. Mit dem Lagerbestand bekommt es eine erste Aufgabe: Status auf `cancelled` setzen und
den Bestand der Positionen zurückbuchen. Das gilt nur für Artikel, deren Bestand geführt wird und die noch existieren.
Die Menge steht im Snapshot der Order.

Damit eine Order nicht zweimal zurückbucht, kommt an `order` eine Spalte `stock_released BOOLEAN DEFAULT 0`.

## 5. Frontends

- **Templates:** `{{#if purchasable}}…{{else}}Ausverkauft{{/if}}` oder `{{#if sold_out}}`. Mit `stock_available` lassen
  sich Hinweise wie „nur noch 3“ anzeigen.
- **Frontend-Runtime und Sockets:** Wird ein Artikel abgelehnt, sendet der Server einen Fehler mit dem Code
  `sold_out` oder `insufficient_stock` und der UUID des Artikels. Beim Warenkorb zusätzlich, wie viel noch geht.
- **REST-API und MCP:** `sold_out`, `purchasable` und `stock_available` kommen mit jedem Artikel. Der Filter
  `?filter=sold_out:false` funktioniert über die bestehende Filterlogik.
- **Webhooks und Events:** `article.update` bei jeder Änderung des Bestands (wie bei einer Bearbeitung), zusätzlich
  `article.sold_out`, sobald `sold_out` von `false` auf `true` wechselt (z. B. für eine Benachrichtigung).
- **Doku:** `docs/commerce.md` (Tabelle der Artikelfelder, Kaufablauf), `docs/themes.md` (Beispiel).

## 6. Backend

- **Artikel bearbeiten:** In der Kachel „Lager“ der Schalter „Bestand führen“ (`stock_managed`) mit Erklärung, darunter
  `stock` und der Schalter „Als ausverkauft markieren“ (`sold_out_manual`). Ein Badge zeigt den berechneten Zustand
  („Ausverkauft“, „Von Hand ausverkauft“, „Unbegrenzt“).
- **Artikelliste:** Die Kennzahl und der Schnellfilter „Nicht auf Lager“ nutzen `sold_out:true` statt `stock<:0`. Die
  Spalte Bestand zeigt „∞“, wenn der Bestand nicht geführt wird.
- **Order bearbeiten:** Hinweis „überverkauft“ an der Order, sobald der Webhook-Fall eintritt.
- **Duplizieren:** Die Kopie übernimmt `stock_managed`. `sold_out_manual` wird zurückgesetzt, `stock` bleibt wie heute
  `0`.

## 7. Bewusst nicht im ersten Schritt

- **Reservierung während des Checkouts** (Bestand für z. B. 30 Minuten blockieren, solange eine Stripe-Session offen
  ist, und wieder freigeben, wenn sie abläuft). Das schließt die Lücke bei Stripe, braucht aber eine eigene Tabelle und
  einen Ablauf-Job. Kann später auf `reserve` und `release` aufsetzen.
- **Bestandshistorie** (wer hat wann wie viel gebucht). Sinnvoll für Inventur und Fehlersuche, eine eigene Tabelle
  `stock_movement`.
- **Geteilter Bestand** von Hauptartikel und Varianten.
- **Mindestbestand mit Benachrichtigung.**

## 8. Offene Fragen

1. **Standard für `stock_managed`:** Für bestehende Artikel `0`, damit nichts bricht. Und für **neue** Artikel? `1`
   setzt die Anforderung „ohne Bestand kein Kauf“ strenger um, macht aber jeden neuen Artikel mit Bestand 0 sofort
   unverkäuflich.
2. **Stripe-Überverkauf:** Order anlegen und als überverkauft markieren (Vorschlag), oder automatisch erstatten?
3. **Varianten:** Eigener Bestand je Variante (Vorschlag) oder Bestand des Hauptartikels für alle?
4. **Abo-Verlängerungen:** Bestand verringern (Vorschlag: ja, aber nie blockieren) oder ganz ausnehmen?

## 9. Umsetzung in Schritten

1. Schema (`article`: `stock_managed`, `sold_out_manual`; `order`: `stock_released`), Typen, `article/create`,
   `article/update`, Duplizieren, berechnete Felder in `extend`.
2. `shared/stock.ts` mit `assertPurchasable`, `reserve` und `release`, mit Tests zu Gleichzeitigkeit und Rollback.
3. Prüfungen in `cart/*`, `paypal/create-order` und `stripe/create-checkout`. Verringern in
   `order/create-from-cart`, im PayPal-Capture vor dem Capture, und in den Webhooks mit `allow_negative`.
4. `order/cancel` mit Rückbuchung.
5. Backend-Views (Artikel bearbeiten, Artikelliste, Order), Fehlercodes für Frontends, Events, Doku.
