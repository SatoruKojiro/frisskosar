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
- Saját döntés: A javaslat elfogadása, további enyhébb részletes változtatásokkal.
- Eredmény: Létrejött az induló README.
- Megjegyzés: A további MI-használatot ugyanebben a naplóban, azonos szerkezetben kell vezetni.

## Bejegyzés 002

- Dátum: 2026-08-30
- Feladat / terület: Epic Issue létrehozás
- Prompt: „Készíts egy részletes Epic issue leírást a Frisskosár projekthez ‘Epic 1: Platform alapok’ címmel. Tartalmazza: cél, üzleti érték, scope (01..05; már létező issuek- tartalmához igazítsd), nem scope, epic szintű elfogadási kritériumok, függőségek, kockázatok és Definition of Done. Vedd példának az README.md-t és a doc mappát.” Itt volt csatolva egy kép a létrehozott al issue-ról, és tartalmukról.
- MI-javaslat röviden: Az MI strukturált Epic leírást javasolt, amely külön bontja a célt, üzleti értéket, scope-ot és az elfogadási kritériumokat. Kiemelte a backend tranzakciós logika, jogosultságkezelés és tesztelés fontosságát. A javaslat DoD részt is adott, hogy egyértelmű legyen a lezárási feltétel.
- Ellenőrzés: A létrehozott issue-kal, amik az Epic-en belül van összehasonlítottam a kapott eredménnyel.
- Saját döntés: El utasítva részletes áttekintés után, nem megfelelő MVP célkitűzés.
- Eredmény: Az egész Epic és a hozzá tartozó issue-k teljes kézi átírása, és annak további sablonként használat a jövőben. 
- Megjegyzés: Beláttam hogy az MI nem ugyan arra gondolt most mint én.

## Bejegyzés 003

- Dátum: 2026-09-16
- Feladat / terület: Deployment Error
- Prompt: „A következő hibára jutott a következő parancs, segíts a problema okát megtalálni: PS C:\Users\bardi\repo\frisskosarproject\Frisskosar> firebase deploy

=== Deploying to 'afrisskosar'...

i  deploying storage, firestore, functions, apphosting, auth
Running command: npm --prefix "$RESOURCE_DIR" run lint
npm notice run lint
npm notice run eslint --ext .js,.ts .
Running command: npm --prefix "$RESOURCE_DIR" run build
npm notice run build
npm notice run tsc
+  functions: Finished running predeploy script.
i  storage: ensuring required API firebasestorage.googleapis.com is enabled...
i  firebase.storage: checking storage.rules for compilation errors...
+  firebase.storage: rules file storage.rules compiled successfully
i  firestore: ensuring required API firestore.googleapis.com is enabled...
i  firestore: ensuring required API firestore.googleapis.com is enabled...
i  firestore: reading indexes from firestore.indexes.json...
i  cloud.firestore: checking firestore.rules for compilation errors...
+  cloud.firestore: rules file firestore.rules compiled successfully
i  functions: preparing codebase default for deployment
i  functions: ensuring required API cloudfunctions.googleapis.com is enabled...
i  functions: ensuring required API cloudbuild.googleapis.com is enabled...
i  artifactregistry: ensuring required API artifactregistry.googleapis.com is enabled...
i  functions: Loading and analyzing source code for codebase default to determine what to deploy
Serving at port 8108


Error: User code failed to load. Cannot determine backend specification. Timeout after 10000. See https://firebase.google.com/docs/functions/tips#avoid_deployment_timeouts_during_initialization'"

- MI-javaslat röviden: A Functions deploy timeout oka az volt, hogy a functions/src/index.ts nem exportált egyetlen deployolható függvényt sem. El kell távolítani az üres Functions targetet a firebase.json fájlból.
- Ellenőrzés: A kért javaslat után most egy rollout-ra hibát adott.
- Saját döntés: Elfogadom, de további hiba javítás kell
- Eredmény: A hiba ki lett javítva, most más a probléma
- Megjegyzés: Hibát hibára halmoztam.

## Bejegyzés 004

- Dátum: 2026-09-16
- Feladat / terület: Deployment Error
- Prompt: „A következő hibára jutott a következő parancs, segíts a problema okát megtalálni: PS C:\Users\bardi\repo\frisskosarproject\Frisskosar> firebase deploy

=== Deploying to 'afrisskosar'...

i  deploying storage, firestore, apphosting, auth
i  storage: ensuring required API firebasestorage.googleapis.com is enabled...
i  firebase.storage: checking storage.rules for compilation errors...
+  firebase.storage: rules file storage.rules compiled successfully
i  firestore: ensuring required API firestore.googleapis.com is enabled...
i  firestore: ensuring required API firestore.googleapis.com is enabled...
i  firestore: reading indexes from firestore.indexes.json...
i  cloud.firestore: checking firestore.rules for compilation errors...
+  cloud.firestore: rules file firestore.rules compiled successfully
i  apphosting: Found backend(s) frisskosar
i  storage: latest version of storage.rules already up to date, skipping upload...
i  firestore: latest version of firestore.rules already up to date, skipping upload...
i  firestore: deploying indexes...
+  firestore: deployed indexes in firestore.indexes.json successfully for (default) database
i  apphosting: Zipped source for backend frisskosar
i  apphosting: Uploading source for backend frisskosar...
i  apphosting: Uploaded at gs://firebaseapphosting-sources-914514648297-europe-west4/frisskosar--3144-I9rhm9zI949M-.zip
+  storage: released rules storage.rules to firebase.storage
+  firestore: released rules firestore.rules to cloud.firestore
i  apphosting: You may also track the rollout(s) at:
        https://console.firebase.google.com/project/afrisskosar/apphosting
!  apphosting: Rollout for backend frisskosar failed.
!!  apphosting: FirebaseError: Failed to build your app. Please inspect the build logs at https://console.cloud.google.com/cloud-build/builds;region=europe-west4/4f6a569b-843d-4c56-84cb-101b8dc32a19?project=914514648297

Error: One or more rollouts failed. Please review the errors above and try again."

- MI-javaslat röviden: A hiba oka az Angular csomagok inkompatibilis patch verziója volt: az @angular/platform-server@21.2.23 nem egyezett a többi 21.2.22 csomaggal.
- Ellenőrzés: Egységesítettem az Angular verziókat, frissítettem a lockfile-t, majd build után újra deployoltam.
- Saját döntés: Elfogadom.
- Eredmény: A hiba ki lett javítva.
- Megjegyzés: -

## Bejegyzés 005

- Dátum: 2026-09-17
- Feladat / terület: Cloud Messaging And Trigger Extension
- Prompt: „A következő hibára jutottam, segíts a problema okát megtalálni: ### Error installing extension. Be aware that a parameter misconfiguration might have caused some [extension resources](https://firebase.google.com/docs/extensions/overview-use-extensions?hl=en-US&authuser=0#resources) to not successfully deploy.View details
Use the details below to help resolve this error, then retry installing the extension. If you continue to get this error, we recommend uninstalling the extension to remove any extension resources that might be deployed.

; RESOURCE_ERROR at /deployments/firebase-ext-firestore-send-email/resources/processQueue: {"ResourceType":"gcp-types/cloudfunctions-v2beta:projects.locations.functions","ResourceErrorCode":"400","ResourceErrorMessage":{"code":400,"message":"Validation failed for trigger projects/afrisskosar/locations/eur3/triggers/ext-firestore-send-email-processqueue-060778: Invalid resource state for \"\": Permission denied while using the Eventarc Service Agent. If you recently started to use Eventarc, it may take a few minutes before all necessary permissions are propagated to the Service Agent. Otherwise, verify that it has Eventarc Service Agent role.","status":"FAILED_PRECONDITION","statusMessage":"Bad Request","requestPath":"https://cloudfunctions.googleapis.com/v2beta/projects/afrisskosar/locations/europe-west1/functions","httpMethod":"POST"}}"

- MI-javaslat röviden: Ez nem SendGrid- vagy SMTP-hiba, hanem Google Cloud Eventarc jogosultsági hiba. A projektben add hozzá ezt a service accountot: service-914514648297@gcp-sa-eventarc.iam.gserviceaccount.com, Ehhez a szerepkörhöz: Eventarc Service Agent
- Ellenőrzés: Valóban hiányzott az a szerepkör. Miután hozzáadtam a telepítés sikerült.
- Saját döntés: Elfogadom.
- Eredmény: A hiba ki lett javítva.
- Megjegyzés: -
