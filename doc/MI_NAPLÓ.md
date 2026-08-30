# MI napló

## Bejegyzés sablon

- Dátum:
- Feladat / terület:
- Prompt:
- MI-javaslat röviden:
- Ellenőrzés:
- Saját döntés:
- Eredmény:
- Megjegyzés:

## Bejegyzés 001

- Dátum: 2026-08-29
- Feladat / terület: Projekttervezés és dokumentáció
- Prompt: Az alábbi szöveg alapján készíts egy tömör, de szakmailag megalapozott MVP-összefoglalót egy szakdolgozati témához.

	A cél egy helyi termelői zöldségrendeléseket támogató webalkalmazás bemutatása. Ne egyszerű általános webshopként kezeld, hanem emeld ki azokat a termelői sajátosságokat, amelyek mérnöki és szakdolgozati szempontból mélységet adnak a rendszernek.

	Az összefoglaló térjen ki röviden:

	- a probléma és a rendszer céljára,
	- a célfelhasználókra,
	- a termelői folyamat sajátosságaira,
	- az első MVP fő funkcióira,
	- a javasolt technológiai stackre,
	- a backend és adatkezelés fontosabb biztonsági szempontjaira,
	- az MI-funkcióra és annak szerepére,
	- az MI-funkció mérhetőségére,
	- a későbbi, MVP-n kívüli bővítési lehetőségekre,
	- a konkurencia/példarendszerek rövid említésére,
	- valamint az MI-támogatott fejlesztési folyamat követelményeire.
	A technológiai alap:

	- Angular frontend,
	- Firebase Auth hitelesítés,
	- Firebase Firestore adatkezelés,
	- Firebase Storage képtárolás,
	- Firebase Hosting,
	- Cloud Functions vagy Cloud Run backend oldali üzleti műveletekhez.
	A projekt központi sajátosságai legyenek a szezonális és gyorsan változó készlet, súlyra vagy darabra értékesítés, rendelési határidők, átvételi/kiszállítási lehetőségek, időablakok, helyettesítő termékek, komissiózás és a teljes rendelési állapotfolyamat.

	Az első MVP maradjon egyetlen termelőre vagy közösen kezelt termelői kínálatra korlátozva. A többtermelős marketplace, összetett elszámolás, fejlett logisztikai optimalizálás és hasonló komplex funkciók legyenek későbbi lehetőségek.

	A kiemelt MI-funkció egy készletkorlátos, személyre szabott heti zöldségkosár-ajánló legyen. Vegye figyelembe például a háztartás méretét, költségkeretet, kedvelt termékeket, étrendi/allergén korlátozásokat és az aktuális készletet. Fontos, hogy az MI ne kezelje önállóan az ár-, készlet- és allergénszabályokat: ezeket hagyományos programlogika ellenőrizze.

	A konkurenciaelemzésnél említsd meg az Open Food Network és Local Line rendszereket, és vond le azt a következtetést, hogy a termelői rendszer értéke nem pusztán a katalógusban, hanem a készlet-, rendelési-, logisztikai- és teljesítési folyamatokban van.

	A biztonsági résznél emeld ki, hogy a rendelés és készletfoglalás ne közvetlen, ellenőrizetlen kliensoldali Firestore-írás legyen, hanem hitelesített backend művelet és Firestore-tranzakció biztosítsa a konzisztenciát és a túladás elkerülését. Térj ki röviden a szerepkör-alapú Security Rules, Storage-korlátozások, App Check és integrációs tesztek szükségességére.

	A végén szerepeljen, hogy a fejlesztés tudatosan MI-támogatott módon történik: az MI használható tervezéshez, implementációhoz, teszteléshez és dokumentációhoz, de a fejlesztőnek minden MI által generált javaslatot meg kell értenie, ellenőriznie és vállalnia kell, valamint rövid MI-használati naplót kell vezetnie.

	Az első dokumentációs lépésként javasolj egy README-t, amely tartalmazza a problémát, célfelhasználókat, termelői folyamatot, konkurenciaelemzést, első MVP-t, out-of-scope elemeket, adatmodellt, MI-képességet és annak mérési tervét.

	A végeredmény legyen összefüggő, szakdolgozati témaleírás jellegű szöveg, ne pontokba szedett technikai specifikáció. Maradjon tömör, de a fontos szakmai döntéseket és indoklásokat tartalmazza. Ne találj ki a megadott koncepciótól eltérő fő funkciókat.
- MI-javaslat röviden: Készüljön első körben egy részletes README a konkurenciaelemzés, use case-ek, rendelési állapotgép, a problémafelvetéssel, célfelhasználókkal, termelői folyamatokkal, MVP-tervvel, out-of-scope elemekkel, adatmodellel, MI-képességgel és mérési tervvel.
- Ellenőrzés: A README elkészülte után tartalmi ellenőrzés történt, hogy minden kért fejezet szerepel-e, ezenfelül tovább bontom külön dokumentációs helyre az első MVP-hez fontos részeket, elválasztva a README-től.
- Saját döntés: A javaslat elfogadása, további apró változtatásokkal.
- Eredmény: Létrejött az induló README.
- Megjegyzés: A további MI-használatot ugyanebben a naplóban, azonos szerkezetben kell vezetni.

## Bejegyzés 002

- Dátum: 2026-08-30
- Feladat / terület: Epic Issue létrehozás
- Prompt: „Készíts egy részletes Epic issue leírást a Frisskosár projekthez ‘Epic 1: Platform alapok’ címmel. Tartalmazza: cél, üzleti érték, scope (01..05; már létező issuek- tartalmához igazítsd), nem scope, epic szintű elfogadási kritériumok, függőségek, kockázatok és Definition of Done. Vedd példának az README.md-t és a doc mappát.” Itt volt csatolva egy kép a létrehozott al issue-ról, és tartalmukról.
- MI-javaslat röviden: Az MI strukturált Epic leírást javasolt, amely külön bontja a célt, üzleti értéket, scope-ot és az elfogadási kritériumokat. Kiemelte a backend tranzakciós logika, jogosultságkezelés és tesztelés fontosságát. A javaslat DoD részt is adott, hogy egyértelmű legyen a lezárási feltétel.
- Ellenőrzés: A létrehozott issue-kal, amik az Epic-en belül van összehasonlítottam a kapott eredménnyel.
- Saját döntés: A javaslatot elfogadtam, kisebb változtatásokkal.
- Eredmény: Létrejött az Epic 1 issue részletes, egységes szerkezetű leírással; a scope és az elfogadási feltételek egyértelműen rögzítve lettek a megvalósításhoz.
- Megjegyzés: Az első Epic-et fogom sablonként venni a továbbiakban.
