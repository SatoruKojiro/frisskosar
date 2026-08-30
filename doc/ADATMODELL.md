# Adatmodell

## 1. Fő gyűjtemények

- `users`
- `products`
- `inventorySnapshots`
- `orders`
- `orderItems`
- `orderEvents`
- `reviews`
- `pickupPoints`
- `deliveryZones`
- `timeSlots`
- `substitutions`
- `recommendationProfiles`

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
