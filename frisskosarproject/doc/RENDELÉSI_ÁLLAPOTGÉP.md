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

## 3. Állapotgép diagram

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
