# Rendelési állapotgép

## 1. Fő állapotok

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
