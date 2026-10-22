# Adatmodell

## 1. Fő gyűjtemények

- `users` – A rendszerben regisztrált vásárlók és termelők alapvető adatait tárolja.
- `products` – Az értékesített termékek adatait, például nevét, árát és leírását tartalmazza.
- `inventorySnapshots` – A termékek készletének időbeli állapotait és változásait rögzíti.
- `orders` – A vásárlók által leadott rendelések fő adatait és aktuális állapotát tárolja.
- `orderItems` – Egy rendelésen belül szereplő termékeket, mennyiségeket és árakat tartalmazza.
- `orderEvents` – A rendelésekhez kapcsolódó eseményeket és állapotváltozásokat naplózza.
- `reviews` – A vásárlók által a termékekhez írt értékeléseket és véleményeket tárolja.
- `pickupPoints` – A személyes átvételhez használható átvételi pontok adatait tartalmazza.
- `deliveryZones` – A kiszállítási területeket és az azokhoz kapcsolódó információkat kezeli.
- `timeSlots` – A rendelés átvételéhez vagy kiszállításához választható időpontokat tárolja.
- `substitutions` – A nem elérhető termékek helyettesítésére vonatkozó lehetőségeket és döntéseket rögzíti.
- `recommendationProfiles` – A felhasználók vásárlási szokásai alapján létrehozott ajánlási profilokat tartalmazza.
- `orderRequests` – A vásárló és az idempotency kulcs egyedi párját az elkészült rendeléshez köti.

## 2. Fő kapcsolatok

- Egy `user` több `order` rekordhoz kapcsolódhat.
- Egy `order` több `orderItem` és több `orderEvent` rekordot tartalmaz.
- Egy `product` több `inventorySnapshot` és `review` rekordhoz kapcsolódhat.
- Egy `order` kapcsolódhat `pickupPoint`, `deliveryZone` és `timeSlot` rekordokhoz.
- Egy `orderItem` opcionálisan `substitution` rekordokhoz kötődhet.

### Epic 3 megvalósítási invariánsok

- A rendelés `items` mezője a rendelés létrehozásakor a `products` aktuális `name`, `price`,
  `image` és termelői adataiból készül; a kliens által küldött ár és végösszeg nem mérvadó.
- A `totalPrice` a szerveren, a pillanatképekből számított összeg. A későbbi katalógusár-változás
  nem módosítja a korábban vállalt rendelést.
- A `products.stockQuantity` csökkentése és az `orders` létrehozása egy Firestore tranzakció.
  Az `orderRequests/{userId}_{idempotencyKey}` rekord megakadályozza az ismételt foglalást.
- Az `orderItem.packed` tételenként rögzíti az összekészítést. A lemondás ugyanabban a
  tranzakcióban, egyszeri `cancelled` átmenettel adja vissza a készletet.
- A kliens közvetlenül nem írhat `orders`, `orderItems` vagy `orderRequests` dokumentumot;
  a jogosultság- és állapotellenőrzést callable Functions végzik.
- Az `orders` létrehozásakor a szerver külön `orderItems`, `orderEvents` és
  `inventorySnapshots` dokumentumokat is létrehoz. Így a rendelési pillanatkép,
  az állapotnapló és a készletmozgás külön is lekérdezhető.
- A `timeSlots` aktív rekordjai a kosárban választhatók, a rendelés `timeSlotId` mezője
  pedig megőrzi a választást.
- A `substitutions` rekordok termelői javaslatot és vásárlói döntést tárolnak.
- A `recommendationProfiles/{userId}` rekord preferenciái alapján a heti ajánló
  készletben lévő termékeket rangsorol; a heti ajánló nem foglal készletet.

## 3. Adatmodell diagram

```mermaid
erDiagram
    USERS ||--o{ ORDERS : places
    USERS ||--o{ REVIEWS : writes
    USERS ||--|| RECOMMENDATION_PROFILES : has

    ORDERS ||--|{ ORDER_ITEMS : contains
    ORDERS ||--o{ ORDER_EVENTS : logs
    ORDERS }o--|| PICKUP_POINTS : pickup_at
    ORDERS }o--|| DELIVERY_ZONES : delivered_to
    ORDERS }o--|| TIME_SLOTS : scheduled_in

    PRODUCTS ||--o{ ORDER_ITEMS : referenced_by
    PRODUCTS ||--o{ INVENTORY_SNAPSHOTS : tracked_in
    PRODUCTS ||--o{ REVIEWS : receives

    ORDER_ITEMS ||--o{ SUBSTITUTIONS : may_have
    SUBSTITUTIONS }o--|| PRODUCTS : substitute_product
    SUBSTITUTIONS }o--|| PRODUCTS : original_product
```
