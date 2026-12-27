<div align="center">

![BalanceTVProvider — contracts, statuses and amounts in one live register](docs/images/00-hero.svg)

# BalanceTVProvider

### A chronicle of a table that stopped waiting for a human

**BalanceTVProvider · v1.4.0 · by GSV**

</div>

---


> **Disclaimer.** BalanceTVProvider is an unofficial, independent product. It is not affiliated with, endorsed by, or sponsored by NTV-Plus (АО «НТВ-Плюс»). «НТВ+» / «НТВ-ПЛЮС» are trademarks of their respective owner and are used only to describe the portal’s purpose — checking and accounting NTV-Plus contracts.

## Three numbers

All NTV-Plus contract accounting rests on three things:

**10 digits** of the contract number. **12 characters** of the card number. **One last name** of the subscriber.

That is enough to find out the balance, status, package list and amount payable. The only question is how many people and hours it takes to bring those answers together.

| Before | Now |
|---|---|
| - Open the personal account.<br>- Remember the password for the right contract.<br>- Enter the number, wait for the answer.<br>- Copy the figures into Excel.<br>- Repeat for the next contract.<br>- Don't forget which object has not been checked yet. | - Open one register.<br>- Pick an object.<br>- Click “Request object”.<br>- Watch rows fill in with balance, status and packages.<br>- Export XLSX or get a Telegram notification. |

---

## What changed the course of things

The “Quick balance check” page had neither login nor personal account. Just a form and three fields that are already in the accounting table.

That meant one simple thing: **if an answer can be obtained for one contract, it can be obtained for a hundred too — one by one, with pauses, without manual copying.**

That is how the portal idea was born: the contract directory lives in one place, and checks run by themselves, collecting results into a live register.

> **The key shift:** the portal does not sign in to the personal account and stores no one else's passwords. It works with what NTV-Plus itself shows through the public form.

![Before and after: from manual Excel to a live register](docs/images/01-before-after.svg)

---

## What a working day looks like

The register is not a static table but an accounting workspace:

- **Objects** — office, warehouse, site, cottage: each has its own set of contracts and its own summary.
- **Contract row** — name, number, card, full name, e-mail, status, balance, packages, SMS, plan and amount payable.
- **Paid by year** — a year mark highlighted for two months; you can see what is paid ahead and where it is time to remind.
- **Money** — “Main TV”, “Extra packages”, “Archive/VIP cinema”, balance before top-up; totals are calculated automatically.
- **Order and columns** — rows are dragged by the ☰ handle, extra columns are hidden; the setting is remembered per user.
- **Bulk actions** — select rows, request selected, move to another object or delete.

The interface is deliberately calm: less decoration, more figures on screen. The portal color is chosen with a color dot right in the header (as on the platform) — red by default, but any color can be picked; light and dark themes are available.

---

## Mechanics

![Request path: contracts → queue → public form → parsing → register](docs/images/02-how-it-works.svg)

1. **Accounting.** Contracts are entered into objects once: contract number (10 digits) or card number (12 characters or alphanumeric), last name, e-mail, note.
2. **Queue.** The check runs sequentially with a configurable pause between requests; progress is visible in the console and the process can be stopped.
3. **Request.** It goes only to the public NTV-Plus form — without stored passwords or personal account cookies.
4. **Parsing.** The answer turns into clear fields: status, balance, packages, SMS information, amount payable.
5. **Result.** The register row is updated, the event goes into history; with Telegram enabled, a notification arrives.

The portal does not create unnecessary load: there is a delay between requests, and the flow is limited by the real number of contracts.

---

## Tools around the register

**Scheduler.** Jobs by schedule: time, weekdays, object or all objects, a separate “Telegram on events” flag. Timezone — your choice.

**Check history.** Recent manual and scheduled runs with results: how many checked, how many errors, what changed. History can be cleared.

**Run console.** Step-by-step log: which requests went out, where a pause was, where an error occurred. The window can be minimized, dragged, resized, the log copied.

**Directories.** “Packages” and “Subscribers” — shared lists for contract cards; subscribers are pulled from contracts, packages are detected automatically and can be added manually.

**XLSX export.** Export “as on screen” or “all” — respecting filters and selected columns.

---

## Communication that does not get in the way

**Telegram is configured right in the portal** — “Settings → Telegram notifications”:

- your own bot: a token from @BotFather and a list of recipients — Chat IDs with optional names (private chats, groups, channels), as many as you like;
- notifications enabled and a separate “send on manual check” flag;
- a test button — with a result for each recipient: delivered / not delivered;
- settings are stored locally in `data\telegram.json`.

Portal settings live in their own submenu: **“Register”**, **“Directories”**, **“Logs”**, **“Settings”** (portal settings, color, Telegram, users & permissions, built-in help). The whole menu and account controls are combined into a single header row: “+ Object”, “+ Contract”, search, color, theme, log out — always in sight.

---

## People and permissions

The portal is not built for a single person. In **“Settings → Users & permissions”** the administrator creates users, each with their own login and password (stored only as a bcrypt hash).

The user card defines the key thing: **object permissions** — “All objects” (including ones created later) or “Selected only” with checkboxes for existing objects. A user sees and checks only their objects, works with their contracts and export; other objects are closed both on the server and in the interface. Portal settings, Telegram, scheduler, directories and users are administrator-only.

---

## Principles it was built by

- **One button instead of a conveyor.** If an action repeats — it should be launched with one click.
- **Honest request.** Only the public NTV-Plus form; no one else's passwords and no workarounds.
- **Transparency.** Every check step is visible in the console and history.
- **Silence by default.** A notification arrives only if it is enabled and there is an event.
- **Your data is yours.** Simple local storage in `data`, no external dependencies.

---

## How it became self-contained

At first the portal was part of a large set of services. But daily work showed: contract accounting needs no one else's accounts and no extra layers. What it needs is its own sign-in, its own data, a clear service and an installer that sets everything up in a couple of minutes.

Today **BalanceTVProvider** is a standalone product:

- its own sign-in and sessions, JSON storage, HTTP;
- a Windows installer: the portal is installed into Program Files, the `BalanceTVProvider` service is created with auto-start and auto-restart, the port is opened in the firewall;
- the portal opens right after installation; shortcuts appear in the Start menu and on the desktop;
- built-in help, configurable color and theme, Russian and English interface;
- no VPN and no external services — only what contract accounting needs.

BalanceTVProvider is part of the **GSV services mega-platform**: a set of tools united by a single approach to centralized monitoring, auditing and automation management. At the same time the product is fully self-contained.

Author — **by GSV**: [github.com/grigor-sv](https://github.com/grigor-sv)

---

## Version chronicle

![Project path: idea → public form → queue and parser → convenience → standalone product](docs/images/03-roadmap.svg)

- **Idea** — take data from the public quick-check form instead of the personal account.
- **Queue and parsing** — sequential requests with pauses, robust answer parsing, check progress console.
- **Convenience** — objects, register, payment by years, directories, history, scheduler, XLSX.
- **Standalone** — own server, sign-in, data, Inno Setup installer, NSSM service, EXE updates.
- **v1.3.2** — single header row (menu and account controls together), header color picker, multiple users with object permissions (all or selected), multiple Telegram recipients, built-in help, Russian/English interface, “BalanceTVProvider” logo, clean build without VPN, by GSV signature.
- **v1.4.0** — a major look-and-feel overhaul together with broader functionality: the header is arranged into five themed button groups with colour accents, the register is tighter with separate package columns, a dated balance calendar and report with selected-date and current totals arrive, package price history and bulk package properties are added, payment recording now supports a fixed payment date and an automatic next-payment date, and row order can be kept by dragging a centred handle.

---

<div align="center">

**BalanceTVProvider · v1.4.0**

Contract accounting, checks and payments — in one live register.

[Features](README.md) · [Installation](README.md#установка-из-exe-windows) · [Help](README.md)

</div>
