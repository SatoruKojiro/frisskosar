# Helyi termelői zöldségrendelő rendszer - Első MVP összefoglaló

Ez a dokumentum az első MVP tartalmához tartozó, már elkészült anyagokat fogja össze egy helyen:

- célfelhasználók,
- termelői folyamat,
- konkurenciaelemzés,
- use case-ek,
- rendelési állapotgép,
- adatmodell.

## 0. Probléma

A helyi termelői zöldségértékesítés tipikus nehézsége, hogy a készlet gyorsan változik, a szezonális elérhetőség erősen ingadozik, a teljesítés pedig időablakokhoz, átvételi pontokhoz vagy kiszállítási zónákhoz kötött.

Egy általános webshop modell ezeket csak részben kezeli. A cél ezért egy olyan rendszer, amelyben a készletkorlátos rendelés, a határidők, a helyettesítések és a termelői teljesítési folyamat a termékmag része.

## 1. Célfelhasználók

- Vásárlók, akik helyi termelőtől szeretnének zöldséget rendelni.
- Termelők vagy termelői közösség üzemeltetői, akik a készletet, a rendelések állapotát és a teljesítést kezelik.
- Adminisztrátorok, akik a katalógust, a logisztikai paramétereket és a rendelési folyamatot felügyelik.

## 2. Termelői folyamat és domain sajátosságok

A rendszer nem általános webshop logikára épül, hanem termelői működésre szabott:

- szezonális, gyorsan változó készlet,
- súlyra vagy darabra értékesített termékek,
- rendelési határidők és lezárási idősávok,
- átvételi pontok és kiszállítási zónák,
- időablakok szerinti teljesítés,
- helyettesítő termékek kezelése,
- komissiózási lista,
- teljes rendelési állapotgép.

## 3. Konkurenciaelemzés (kiindulópont)

Piackutatási irányként az Open Food Network és a Local Line működése releváns. A fő tanulság:

- a katalógus önmagában kevés,
- a valós üzleti értéket a készletkezelés, rendelési határidő, átvétel vagy kiszállítás, és a termelői teljesítés adja.

Ennek megfelelően a saját rendszer fókusza a magyar kis termelői folyamatokra hangolt működés és a készletkorlátos rendelési logika.

## 4. Use case-ek

### 4.1 Szereplők

- Vendég felhasználó
- Regisztrált vásárló
- Termelő / termelői operátor
- Adminisztrátor
- Rendszer

### 4.2 Fő üzleti use case-ek

#### UC-01: Katalógus böngészése

- Szereplő: vendég felhasználó, regisztrált vásárló
- Cél: termékek és szezonális kínálat megtekintése

#### UC-02: Termékadatok megtekintése

- Szereplő: vendég felhasználó, regisztrált vásárló
- Cél: részletes termékadatok ellenőrzése

#### UC-03: Regisztráció

- Szereplő: vendég felhasználó
- Cél: új vásárlói fiók létrehozása

#### UC-04: Bejelentkezés

- Szereplő: regisztrált vásárló, termelő, adminisztrátor
- Cél: hitelesített hozzáférés

#### UC-05: Kosár kezelése

- Szereplő: regisztrált vásárló
- Cél: termékek összegyűjtése rendelés előtt

#### UC-06: Rendelés leadása

- Szereplő: regisztrált vásárló
- Cél: tranzakciós rendelés létrehozása

#### UC-07: Készletfoglalás párhuzamos rendeléseknél

- Szereplő: rendszer
- Cél: túladás megakadályozása

#### UC-08: Rendelési határidő kezelése

- Szereplő: rendszer, termelő/adminisztrátor
- Cél: rendelési időszak lezárása

#### UC-09: Komissiózási lista előállítása

- Szereplő: termelő/operátor
- Cél: összekészítés támogatása

#### UC-10: Helyettesítő termék kezelése

- Szereplő: termelő/operátor, vásárló
- Cél: hiányzó termékek pótlása szabályozott módon

#### UC-11: Rendelési státusz frissítése

- Szereplő: termelő/adminisztrátor
- Cél: rendelés életciklusának követése

#### UC-12: Vásárlói rendeléskövetés

- Szereplő: regisztrált vásárló
- Cél: saját rendelés státuszának megtekintése

#### UC-13: Értékelés beküldése

- Szereplő: regisztrált vásárló
- Cél: termék-visszajelzés

#### UC-14: Termék és készlet karbantartása

- Szereplő: termelő/adminisztrátor
- Cél: katalógus és készlet frissítése

#### UC-15: Átvételi pontok és kiszállítási zónák kezelése

- Szereplő: adminisztrátor
- Cél: logisztikai szabályok fenntartása

#### UC-16: Személyre szabott zöldségkosár-ajánló

- Szereplő: regisztrált vásárló
- Cél: készletkorlátos kosárjavaslat

### 4.3 Rendszer szintű use case-ek

#### UC-17: Jogosultságkezelés

- Szereplő: rendszer
- Cél: szerepkör-alapú hozzáférés

#### UC-18: Biztonságos adatírás

- Szereplő: rendszer
- Cél: üzleti műveletek backend oldali validálása

#### UC-19: Értesítés küldése

- Szereplő: rendszer
- Cél: fontos események kommunikálása

## 5. Rendelési állapotgép

### 5.1 Fő állapotok

- `draft`
- `submitted`
- `inventory_reserved`
- `confirmed`
- `processing`
- `substitution_required`
- `packed`
- `ready_for_pickup`
- `out_for_delivery`
- `completed`
- `cancelled`
- `rejected`

### 5.2 Fő átmenetek

- `draft` -> `submitted`
- `submitted` -> `inventory_reserved` vagy `rejected`
- `inventory_reserved` -> `confirmed`
- `confirmed` -> `processing`
- `processing` -> `substitution_required` -> `processing`
- `processing` -> `packed`
- `packed` -> `ready_for_pickup` vagy `out_for_delivery`
- `ready_for_pickup` -> `completed`
- `out_for_delivery` -> `completed`
- megszakítási ág: `draft/submitted/confirmed/processing` -> `cancelled`

### 5.3 Állapotgép diagram

```mermaid
stateDiagram-v2
    [*] --> draft
    draft --> submitted: rendelés leadása
    draft --> cancelled: vásárlói törlés

    submitted --> inventory_reserved: készletfoglalás sikeres
    submitted --> rejected: validáció vagy készlethiba

    inventory_reserved --> confirmed: rendelés visszaigazolva
    confirmed --> processing: komissiózás indul
    confirmed --> cancelled: admin/vásárlói megszakítás

    processing --> substitution_required: hiányzó termék
    substitution_required --> processing: helyettesítés elfogadva
    processing --> packed: összekészítés kész

    packed --> ready_for_pickup: átvételre kész
    packed --> out_for_delivery: kiszállítás indul

    ready_for_pickup --> completed: átvétel megtörtént
    out_for_delivery --> completed: kiszállítás megtörtént

    processing --> cancelled: kivételes megszakítás

    completed --> [*]
    cancelled --> [*]
    rejected --> [*]
```

## 6. Adatmodell

### 6.1 Fő gyűjtemények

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

### 6.2 Fő kapcsolatok

- Egy `user` több `order` rekordhoz kapcsolódhat.
- Egy `order` több `orderItem` és több `orderEvent` rekordot tartalmaz.
- Egy `product` több `inventorySnapshot` és `review` rekordhoz kapcsolódhat.
- Egy `order` kapcsolódhat `pickupPoint`, `deliveryZone` és `timeSlot` rekordokhoz.
- Egy `orderItem` opcionálisan `substitution` rekordokhoz kötődhet.

### 6.3 Adatmodell diagram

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

## 7. Technológiai és biztonsági elvek

- Frontend: Angular.
- Hitelesítés: Firebase Auth.
- Adatkezelés: Firestore.
- Képtárolás: Firebase Storage.
- Hosting: Firebase Hosting.
- Üzleti műveletek: backend oldali (Cloud Functions vagy Cloud Run) hitelesített tranzakciók.
- Védelem: szerepkör-alapú Security Rules, Storage-korlátok, App Check.

## 8. Első MVP

Az első verzió egyetlen termelőre vagy közösen kezelt termelői kínálatra épül.

MVP fókusz:

- bejelentkezés és regisztráció,
- termékkatalógus,
- kosárkezelés,
- tranzakciós rendelésleadás,
- vásárlói és termelői rendeléskezelés,
- rendelési státuszok,
- alap értesítések.

## 9. Out-of-scope elemek

Az első kiadásba nem tartozik bele:

- többtermelős piactér és termelőnkénti elszámolás,
- bonyolult számlázási vagy pénzügyi integráció,
- fejlett logisztikai optimalizálás,
- valós idejű kereslet-előrejelzés történeti adatok nélkül,
- önálló chatbot jellegű MI-funkció, amely nincs a vásárlási folyamatba ágyazva.

## 10. MI-képesség

A projekt fejlesztése tudatosan MI-támogatott folyamatban történik. Az MI-eszközök a fejlesztés több szakaszában is használhatók, például a rendszer megtervezésében, implementációjában, hibakeresésében, tesztelésében és dokumentációjában.

Az MI használata azonban nem helyettesíti a fejlesztői döntéshozatalt. Minden MI által készített vagy javasolt megoldást a fejlesztőnek meg kell értenie, ellenőriznie és szükség esetén módosítania kell. A projektben alkalmazott MI-használatot rövid naplóban kell dokumentálni, amelyből követhető, hogy mire, milyen feladatra és milyen eredménnyel került sor MI-eszköz használatára.

## 11. MI-képesség mérési terve

Javasolt mérőszámok:

- MI segítségével megoldott fejlesztési feladatok száma,
- MI által generált javaslatok elfogadása/elutasítása,
- MI által generált megoldások módosítása vagy javítása,
- MI által okozott hibák vagy hibás javaslatok száma,

Értékelési keret:

- mely fejlesztési feladatoknál volt az MI valóban hasznos,
- mely feladatoknál volt szükség jelentős emberi korrekcióra,
- mennyire volt megbízható az MI által generált kód és dokumentáció,
- milyen típusú hibákat vagy problémákat okozott az MI használata.

## 12. Tervezett adatmodell összefoglaló

Az adatmodell Firestore-központú, de a rendelés és készletfoglalás üzleti műveletei backend oldalon futnak tranzakcióban.

Fő entitások:

- users,
- products,
- inventorySnapshots,
- orders,
- orderItems,
- orderEvents,
- reviews,
- pickupPoints,
- deliveryZones,
- timeSlots,
- substitutions,
- recommendationProfiles.
