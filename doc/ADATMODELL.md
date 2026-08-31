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

## 2. Fő kapcsolatok

- Egy `user` több `order` rekordhoz kapcsolódhat.
- Egy `order` több `orderItem` és több `orderEvent` rekordot tartalmaz.
- Egy `product` több `inventorySnapshot` és `review` rekordhoz kapcsolódhat.
- Egy `order` kapcsolódhat `pickupPoint`, `deliveryZone` és `timeSlot` rekordokhoz.
- Egy `orderItem` opcionálisan `substitution` rekordokhoz kötődhet.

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
