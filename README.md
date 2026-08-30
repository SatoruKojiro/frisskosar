# Helyi termelői zöldségrendelő rendszer - Első MVP összefoglaló

Ez a dokumentum az első MVP tartalmához tartozó, már elkészült anyagokat fogja össze egy helyen:

- célfelhasználók,
- termelői folyamat,
- konkurenciaelemzés,
- use case-ek,
- rendelési állapotgép,
- adatmodell.

## 1. Probléma

A helyi termelői zöldségértékesítés tipikus nehézsége, hogy a készlet gyorsan változik, a szezonális elérhetőség erősen ingadozik, a teljesítés pedig időablakokhoz, átvételi pontokhoz vagy kiszállítási zónákhoz kötött.

Egy általános webshop modell ezeket csak részben kezeli. A cél ezért egy olyan rendszer, amelyben a készletkorlátos rendelés, a határidők, a helyettesítések és a termelői teljesítési folyamat a termékmag része.

## 2. Célfelhasználók

- Vásárlók, akik helyi termelőtől szeretnének zöldséget rendelni.
- Termelők vagy termelői közösség üzemeltetői, akik a készletet, a rendelések állapotát és a teljesítést kezelik.
- Adminisztrátorok, akik a katalógust, a logisztikai paramétereket és a rendelési folyamatot felügyelik.

## 3. Termelői folyamat és domain sajátosságok

A rendszer nem általános webshop logikára épül, hanem termelői működésre szabott:

- szezonális, gyorsan változó készlet,
- súlyra vagy darabra értékesített termékek,
- rendelési határidők és lezárási idősávok,
- átvételi pontok és kiszállítási zónák,
- időablakok szerinti teljesítés,
- helyettesítő termékek kezelése,
- komissiózási lista,
- teljes rendelési állapotgép.

## 4. Konkurenciaelemzés (kiindulópont)

Az Open Food Network egy olyan online platform, amely helyi élelmiszer-termelőket, vásárlókat és közösségeket kapcsol össze. A termelők saját termékeket kínálhatnak, a vásárlók pedig ezeket egy online felületen keresztül rendelhetik meg. A rendszer támogatja a termékkatalógus, a rendelések és az értékesítési folyamat kezelését.

A Local Line szintén a helyi termelők értékesítését segítő online rendszer, amely nagyobb hangsúlyt fektet a termelői üzleti folyamatokra. Lehetővé teszi a termékek és készletek kezelését, a rendelések fogadását, valamint az átvételhez és kiszállításhoz kapcsolódó folyamatok szervezését.

A két rendszer alapján látható, hogy egy ilyen platformnál nem elegendő egy egyszerű termékkatalógus. Fontos a készlet pontos kezelése, a rendelési határidők, valamint a rendelések teljesítésének nyomon követése is.

A saját rendszer ezekből a megoldásokból kiindulva elsősorban a magyar kis termelők egyszerűbb működésére, valamint a készletkorlátos rendelések kezelésére helyezi a hangsúlyt.

## 5. Technológiai és biztonsági elvek

- Frontend: Angular.
- Hitelesítés: Firebase Auth.
- Adatkezelés: Firestore.
- Képtárolás: Firebase Storage.
- Hosting: Firebase Hosting.
- Üzleti műveletek: backend oldali (Cloud Functions vagy Cloud Run) hitelesített tranzakciók.
- Védelem: szerepkör-alapú Security Rules, Storage-korlátok, App Check.

## 6. Első MVP

Az első verzió egyetlen termelőre vagy közösen kezelt termelői kínálatra épül.

MVP fókusz:

- bejelentkezés és regisztráció,
- termékkatalógus,
- kosárkezelés,
- tranzakciós rendelésleadás,
- vásárlói és termelői rendeléskezelés,
- rendelési státuszok,
- alap értesítések.

## 7. Out-of-scope elemek

Az első kiadásba nem tartozik bele:

- többtermelős piactér és termelőnkénti elszámolás,
- bonyolult számlázási vagy pénzügyi integráció,
- fejlett logisztikai optimalizálás,
- valós idejű kereslet-előrejelzés történeti adatok nélkül,
- önálló chatbot jellegű MI-funkció, amely nincs a vásárlási folyamatba ágyazva.

## 8. MI-képesség

A projekt fejlesztése tudatosan MI-támogatott folyamatban történik. Az MI-eszközök a fejlesztés több szakaszában is használhatók, például a rendszer megtervezésében, implementációjában, hibakeresésében, tesztelésében és dokumentációjában.

Az MI használata azonban nem helyettesíti a fejlesztői döntéshozatalt. Minden MI által készített vagy javasolt megoldást a fejlesztőnek meg kell értenie, ellenőriznie és szükség esetén módosítania kell. A projektben alkalmazott MI-használatot rövid naplóban kell dokumentálni, amelyből követhető, hogy mire, milyen feladatra és milyen eredménnyel került sor MI-eszköz használatára.

## 9. MI-képesség mérési terve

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

## 10. Tervezett adatmodell összefoglaló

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
