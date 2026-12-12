# InfoPad

A sticky-notes web app: categories and sub-categories, reminders, checklists, voice notes and an overview.
The website is React, Redux Toolkit and Vite. The server is Express with a PostgreSQL database.

## Run it

Needs [Node.js](https://nodejs.org) 24.7 or newer and [PostgreSQL](https://www.postgresql.org/download/) (tested with 17). In the VS Code terminal:

```powershell
npm.cmd install
```

Set up the database once. It asks for the password of PostgreSQL's `postgres` user, which is used once and not saved:

```powershell
node --run db:create
```

Forgot that password? `node --run db:reset-password` lets you choose a new one. It needs Windows admin permission and does not touch your databases.

From then on, double-click **Start InfoPad** in this folder. It closes any copy that is still running, starts everything and opens the website. Keep its window open while you use InfoPad.

In a terminal, this starts everything:

```powershell
node --run dev
```

`node --run` works in every terminal. If `npm.cmd` fails in Command Prompt with "Cannot find module ... npm-cli.js", use the terminal inside VS Code for `npm.cmd install`. The Windows PATH on this computer lists npm's internal folder before `C:\Program Files\nodejs\`.

Then open http://localhost:5173. Demo login: `demo` / `demo1234` (filled in for you, and only available in development).

The setup creates:

- `.env`, with the settings, the database password, and `DATA_KEY`, the key that encrypts your notes. **Keep a private backup. Without it, saved notes cannot be read.** Never share it.
- A PostgreSQL database called `infopad`, and a login of the same name that only InfoPad uses. All accounts, notes and voice clips are in it.

If PostgreSQL is not at `localhost:5432` or its admin is not `postgres`, set `PGHOST`, `PGPORT` or `PGUSER` before running the setup.

Data from the earlier SQLite version, in `server/data`, is copied across during the setup. The old files are left alone. Once you have checked your notes, you can delete that folder.

To look at the data, open the `infopad` database in pgAdmin or any other SQL tool. Notes, voice clips and mobile numbers show as encrypted bytes.

To back up, keep a copy of `.env` and of the database. You need both. This asks for the `postgres` password and saves the database to one file:

```powershell
& "C:\Program Files\PostgreSQL\17\bin\pg_dump.exe" -U postgres -F c -f infopad.backup infopad
```

| Command | What it does |
| --- | --- |
| `node --run dev` | Website and server together, reloading when the code changes |
| `node --run db:create` | One-time database setup |
| `node --run admin:create` | Creates the one super admin and its login, see below |
| `node --run admin:set -- your.name` | A username and password you choose for the super admin. It asks for the password |
| `node --run admin:reset` | A new login for the super admin. The old one stops working, also on remembered devices |
| `node --run test` | Server and security tests, in temporary tables that are removed afterwards |
| `node --run build` | Production website in `dist` |
| `node --run start` | Production server, which also delivers `dist`. Set `APP_ORIGIN` in `.env` to its address first, such as `http://localhost:3001` |

## Super admin

There is exactly one super admin, and it is not a normal account. It signs in at `/manage`: use the Admin link in the footer, or click the year in the copyright line.

`node --run admin:create` makes up the username and password and writes them to `InfoPad private\super-admin.txt` in your Windows user folder, outside this project. Save them in a password manager, then delete the file. The database keeps only a hash of the password, so a lost login can only be replaced: with `admin:set` to choose your own, or `admin:reset` for a random one.

The dashboard is read-only. It shows usernames and join dates, and totals for users, notes, feature use and sharing. It cannot show what is in anybody's notes. The demo account is left out. Gmail drafts and copied note text are counted from the day this was added.

## Notes: saving, Trash and reminders

- Notes save by themselves two seconds after you stop typing, once a category is chosen. Save note saves at once. If the same note was changed on another device, you choose which version to keep.
- Deleted notes go to Trash for 30 days. The server removes older ones when it starts and every hour.
- The super admin sees how many notes were deleted, as an anonymous daily count that stays after the notes are gone. Undo straight after deleting takes it back.
- Search runs in the browser, because the server only has encrypted text.

## Structure

```
server/
  index.js, app.js      start-up and the order of request checks
  routes/               the API addresses: auth, admin, and categories and notes
  repositories/         all database queries
  middleware.js         sessions, security headers, rate limits, errors
  validation.js         what each request may contain
  db.js                 database connection, tables and migrations
  createDatabase.js     the one-time database setup
  createSuperAdmin.js   makes the super admin login
  test/                 tests
shared/rules.js         rules the website and server both use, such as limits and password rules
src/
  store/                Redux: API calls, shared screen state, and the actions that change notes
  context/              toast messages
  pages/, layouts/      one file per screen, and the frame around the logged-in ones
  components/           UI pieces, grouped by screen
  hooks/, lib/          behaviour without UI, and plain functions
  styles/               CSS by area. The import order in index.css matters
legacy/                 the single-page version this was converted from. Safe to delete
```

## Where state lives

| State | Place |
| --- | --- |
| Login, categories and notes | Redux, through RTK Query (`store/api.js`) |
| Screen state several components share, such as open categories | Redux (`store/uiSlice.js`) |
| Toast messages | React Context |
| Form fields and the note being written | The component itself |

## Security

- Passwords are hashed with Argon2id. Nobody can read them back.
- Login uses a random session in an HttpOnly, SameSite=Strict cookie. The database keeps only its hash, and logging out ends it on the server.
- Five wrong passwords pause that username for five minutes. Requests are also limited per address.
- Login gives the same answer for an unknown username and a wrong password, so it does not reveal who has an account.
- Note titles and text, collaborators, mobile numbers and voice files are encrypted with AES-256-GCM. Usernames and category names are not.
- InfoPad's database login has no admin rights, and no rights over your other databases' tables. Values never become part of the SQL text.
- Every query is limited to the logged-in user. Input is validated, and note HTML is cleaned on the server.
- The server listens only on this computer. To put it online, run it behind an HTTPS proxy and set `APP_ORIGIN` to the https address, which also makes cookies HTTPS-only. If the database is on another machine, the connection must use a valid TLS certificate.

- The super admin has its own cookie and session, so no normal login can open the dashboard. The session ends after 30 minutes without activity or 8 hours in total. "Remember this device" stores a random device token in an HttpOnly cookie for 30 days, never the password.
- For the dashboard, the database stores three readable facts about each note: whether it has a checklist, how many people were invited, and its reminder time. Gmail and copy counts are daily totals without a name.

## Not there yet

- Password change and reset, deleting or exporting an account, and deleting a category.
- Collaborators are saved with a note but cannot open it, and no email is sent.
- The overview's checklist points are sample data.
- Reminders alert you while InfoPad is open in the browser. There is no email or phone notification when it is closed.

## Design documents

- [Business requirements (BRD)](https://claude.ai/artifact/SZLcfQSvuYKW5dfALnkmHk)
- [Functional requirements (FRS)](https://claude.ai/artifact/1FtgJ5g8gLwMYtpH1Ki7Te)
- [Figma design](https://www.figma.com/design/qUYukd06TR1HZFxqWWldmD/InfoPad)
- [Published landing page](https://claude.ai/artifact/3YT2bQvo6hXwzCPTCHQASw)
