# Use case-ek

## 1. Szereplők

- Vendég felhasználó: Regisztráció nélkül böngészi a termékeket és azok adatait.
- Regisztrált vásárló: Termékeket rendel, rendeléseit kezeli és értékeléseket ír.
- Termelő / termelői operátor: Kezeli a termékeket, készletet és a beérkezett rendeléseket.
- Adminisztrátor: A rendszer működését, felhasználókat és logisztikai beállításokat kezeli.
- Rendszer: Automatikusan végrehajtja a háttérben szükséges ellenőrzéseket és műveleteket.

## 2. Fő üzleti use case-ek

### UC-01: Katalógus böngészése

- Szereplő: vendég felhasználó, regisztrált vásárló
- Cél: termékek és szezonális kínálat megtekintése

### UC-02: Termékadatok megtekintése

- Szereplő: vendég felhasználó, regisztrált vásárló
- Cél: részletes termékadatok ellenőrzése

### UC-03: Regisztráció

- Szereplő: vendég felhasználó
- Cél: új vásárlói fiók létrehozása

### UC-04: Bejelentkezés

- Szereplő: regisztrált vásárló, termelő, adminisztrátor
- Cél: hitelesített hozzáférés

### UC-05: Kosár kezelése

- Szereplő: regisztrált vásárló
- Cél: termékek összegyűjtése rendelés előtt

### UC-06: Rendelés leadása

- Szereplő: regisztrált vásárló
- Cél: tranzakciós rendelés létrehozása

### UC-07: Készletfoglalás párhuzamos rendeléseknél

- Szereplő: rendszer
- Cél: túladás megakadályozása

### UC-08: Rendelési határidő kezelése

- Szereplő: rendszer, termelő/adminisztrátor
- Cél: rendelési időszak lezárása

### UC-09: Komissiózási lista előállítása

- Szereplő: termelő/operátor
- Cél: összekészítés támogatása

### UC-10: Helyettesítő termék kezelése

- Szereplő: termelő/operátor, vásárló
- Cél: hiányzó termékek pótlása szabályozott módon

### UC-11: Rendelési státusz frissítése

- Szereplő: termelő/adminisztrátor
- Cél: rendelés életciklusának követése

### UC-12: Vásárlói rendeléskövetés

- Szereplő: regisztrált vásárló
- Cél: saját rendelés státuszának megtekintése

### UC-13: Értékelés beküldése

- Szereplő: regisztrált vásárló
- Cél: termék-visszajelzés

### UC-14: Termék és készlet karbantartása

- Szereplő: termelő/adminisztrátor
- Cél: katalógus és készlet frissítése

### UC-15: Átvételi pontok és kiszállítási zónák kezelése

- Szereplő: adminisztrátor
- Cél: logisztikai szabályok fenntartása

### UC-16: Személyre szabott zöldségkosár-ajánló

- Szereplő: regisztrált vásárló
- Cél: készletkorlátos kosárjavaslat

## 3. Rendszer szintű use case-ek

### UC-17: Jogosultságkezelés

- Szereplő: rendszer
- Cél: szerepkör-alapú hozzáférés

### UC-18: Biztonságos adatírás

- Szereplő: rendszer
- Cél: üzleti műveletek backend oldali validálása

### UC-19: Értesítés küldése

- Szereplő: rendszer
- Cél: fontos események kommunikálása
