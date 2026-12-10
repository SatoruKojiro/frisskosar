# Rendelési állapotgép

## 1. Fő állapotok

- `draft` – A rendelés létrehozva, de még nincs véglegesítve.
- `submitted` – A vásárló leadta a rendelést, amely ellenőrzésre vár.
- `inventory_reserved` – A rendeléshez szükséges termékek készlete lefoglalásra került.
- `confirmed` – A rendelés ellenőrzése sikeres, a rendelés visszaigazolva.
- `processing` – A termelő megkezdte a rendelés összekészítését.
- `substitution_required` – Egy vagy több termék nem elérhető, ezért helyettesítés szükséges.
- `packed` – A rendelés összekészítése és csomagolása elkészült.
- `ready_for_pickup` – A rendelés elkészült és átvehető.
- `out_for_delivery` – A rendelés kiszállítása folyamatban van.
- `completed` – A rendelést a vásárló átvette vagy a kiszállítás megtörtént.
- `cancelled` – A rendelést megszakították vagy törölték.
- `rejected` – A rendelés nem teljesíthető, például készlethiány vagy hibás adatok miatt.

Az `inventory_reserved` állapotból a rendelés már vállalt rendelés: az ár- és mennyiség-
pillanatkép a rendelésben marad. A vásárló `inventory_reserved`, `confirmed` vagy
`processing` állapotig mondhatja le a rendelést. A lemondást kizárólag a szerver végzi,
és csak egyszer növeli vissza a termék készletét. `packed` állapot után a készlet nem
szabadítható fel lemondással.

## 2. Fő átmenetek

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

Az állapotváltásokat az `updateOrderStatus` callable Function ellenőrzi. A termelő csak
a saját `producerIds` listájában szereplő rendelést léptetheti, a vásárló csak a saját
rendelését mondhatja le. Az összekészítés ettől külön, tételenkénti `packed` jelzővel
követhető, így egy megszakadt folyamatnál látható, mely tételek készültek el.

Minden létrehozott vagy megváltoztatott állapot külön `orderEvents` dokumentumot kap.
A helyettesítési javaslat `substitution_required` állapotot hoz létre, a vásárló
elfogadása vagy elutasítása pedig visszaviszi a rendelést `processing` állapotba.

## 3. Állapotgép diagram

```mermaid
stateDiagram-v2
    [*] --> draft
    draft --> submitted: rendelés leadása
    draft --> cancelled: vásárlói törlés

    submitted --> inventory_reserved: készletfoglalás sikeres
    submitted --> rejected: validáció vagy készlethiba

    inventory_reserved --> confirmed: rendelés visszaigazolva
    inventory_reserved --> cancelled: vásárlói lemondás
    confirmed --> processing: komissiózás indul
    confirmed --> cancelled: vásárlói/termelői megszakítás

    processing --> substitution_required: hiányjelentés

    state substitution_required {
        [*] --> javaslat_kesz
        javaslat_kesz --> pending_customer: javaslat elküldve
        pending_customer --> accepted: vásárló elfogadja
        pending_customer --> rejected: vásárló elutasítja
        accepted --> [*]
        rejected --> [*]
    }

    substitution_required --> processing: döntés és készletkorrekció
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
