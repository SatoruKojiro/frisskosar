# Frisskosar

This project was generated using [Angular CLI](https://github.com/angular/angular-cli) version 22.1.6.

## Development server

To start a local development server, run:

```bash
ng serve
```

Once the server is running, open your browser and navigate to `http://localhost:4200/`. The application will automatically reload whenever you modify any of the source files.

## Code scaffolding

Angular CLI includes powerful code scaffolding tools. To generate a new component, run:

```bash
ng generate component component-name
```

For a complete list of available schematics (such as `components`, `directives`, or `pipes`), run:

```bash
ng generate --help
```

## Building

To build the project run:

```bash
ng build
```

This will compile your project and store the build artifacts in the `dist/` directory. By default, the production build optimizes your application for performance and speed.

## Running unit tests

To execute unit tests with the [Vitest](https://vitest.dev/) test runner, use the following command:

```bash
ng test
```

## Running end-to-end tests

For end-to-end (e2e) testing, run:

```bash
ng e2e
```

Angular CLI does not come with an end-to-end testing framework by default. You can choose one that suits your needs.

## Additional Resources

For more information on using the Angular CLI, including detailed command references, visit the [Angular CLI Overview and Command Reference](https://angular.dev/tools/cli) page.

## Epic 3 – operatív rendelési teljesítés

Az első változat egy termelő és egy átvételi mód mellett kezeli a rendelés teljes útját:

- a `createOrderWithInventoryReservation` callable Function tranzakcióban ellenőrzi a készletet,
  a katalógusból rögzíti az árat és létrehozza a rendelést;
- az idempotency kulcs ismételt beküldéskor ugyanazt a rendelést adja vissza, új foglalás nélkül;
- a termelő tételenként jelölheti az összekészítést, majd a szerver által ellenőrzött állapotokon
  keresztül eljuthat az átadásig;
- a vásárló a saját rendelését lemondhatja a `processing` állapot végéig, a szerver pedig
  egyszeri tranzakcióban visszaadja a készletet;
- a kliens közvetlen `orders`-írását a [firestore.rules](./firestore.rules) tiltja.

A minimális elfogadási esetek: normál rendelés (3 csomagból 2 + 2 igénylésnél csak az első
sikeres), készlethiány, ismételt beküldés, lemondás és idegen rendelés elérésének tiltása.
Ezeket Functions-emulátoros integrációs próbákkal kell lefuttatni, majd a rendelés és a
termékkészlet végállapotát is ellenőrizni.

A heti kosárajánló nem része ennek a vállalásnak. Stabil rendelési alap után külön, készletet
és költségkeretet figyelembe vevő egyszerű javaslati feladatként vehető fel.

Az Epic 3 kiegészített változata ezt a döntést megvalósítja: a bejelentkezett vásárló
`recommendationProfiles` preferenciái alapján a `getWeeklyRecommendations` callable
készletben lévő termékeket rangsorol, és a kezdőlapon megjeleníti őket. A rendelési
folyamat az aktív `timeSlots` rekordokat is felhasználja, továbbá külön dokumentumokban
naplózza az `orderItems`, `orderEvents`, `inventorySnapshots` és `substitutions` adatokat.
