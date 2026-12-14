# Product_Hospitals

Hospital portal for the hms-core healthcare platform (working codename): the hospital shell (sign-in, home, staff
users) and the in-patient apps. Angular 22. Each app is built and deployed on its own. The apps send
`X-HMS-Portal: hospital`, so only hospital departments open here.

```
Shell/                     portal home, sign-in, staff users          dev :4600   prod /
```

The in-patient apps are added phase by phase, see `docs/step-4-hospital-plan.md` in the docs repo:

```
Modules/Wards              wards, rooms, beds, bed board               dev :4601   prod /wards/
Modules/Admissions         admit, transfer, discharge                  dev :4602   prod /admissions/
Modules/WardRound          in-patients, round notes, ward orders       dev :4603   prod /ward-round/
Modules/Nursing            charts, notes, medicine rounds, handover    dev :4604   prod /nursing/
Modules/Reports            admissions, occupancy, length of stay       dev :4605   prod /hospital-reports/
```

Wards, Admissions and Ward round use the `ipd` API module, Nursing the `nursing` API module. Outpatient work uses
the clinic apps (Appointments, OPD, EMR, Prescription) and the common apps (Patients, Billing, Reporting), all
served on the hospital host and opened as the hospital portal.

## Shared code

`@kaushik-shagun/hms-core` and `@kaushik-shagun/hms-ui` come from GitHub Packages (repo Product_Shared_Web).
`.npmrc` points the `@kaushik-shagun` scope there; your own user `.npmrc` must hold the sign-in, see the
Product_Shared_Web README. The hospital apps are listed in `HOSPITAL_MODULES` in `hms-core`.

## Commands

```powershell
npm install
npm run start:shell
npm run build:all
```

The dev server sends `/api` and `/connect` to the API gateway on http://localhost:5000 (`proxy.conf.json`);
`npm run start:shell:live` uses the test server instead. Signing in needs the Gateway and Identity APIs running
(see the Product_Backend README). On localhost a clinic or common app opened from the hospital Shell keeps the
hospital portal through `?portal=hospital`.

## Add a service app

```powershell
npx ng g application wards --project-root=Modules/Wards --prefix=hms --routing --style=scss --ssr=false
node scripts/configure-app.mjs wards 4601 /wards/
node scripts/new-module-app.mjs wards Modules/Wards "Wards" "Wards, rooms and beds" "Bed board|Set-up" ipd
```

Then add the app to `.github/workflows/web.yml` and to the hospital host in the Caddyfile (Product_Backend).

## Rules

- A service app never imports another service app. Shared code goes in Product_Shared_Web.
- Access token in memory only: never localStorage/sessionStorage.
- No brand names in code: use `BrandService`.
- No comments in code.
