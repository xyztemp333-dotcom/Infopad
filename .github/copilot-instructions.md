# InfoPad AI Agent Guide

## Architecture
- Website: React, React Router, Redux Toolkit and Vite, with no SSR. Server: Express 5 and PostgreSQL through `pg`. `legacy/` is the old static version, kept for reference: do not edit it.
- `shared/rules.js` holds limits and rules used by both sides. Change them there, not in two places.
- `src/App.jsx` owns the routes. Logged-in pages render inside `src/layouts/AppLayout.jsx`.
- Category paths use the separator ` / ` and are up to three levels (for example `Personal / Marriage / Haldi`). The server stores a parent id; `store/selectors.js` builds the paths. Build links with `boardUrl()`.
- The note body is a `contenteditable` element owned by the browser. React must not render children into it. Formatting goes through `lib/editorCommands.js` and `hooks/useRichText.js`.

## State
- Server data goes through RTK Query in `store/api.js`. Change notes and categories through `store/actions.js`, which saves to the server first and then updates the store.
- Shared screen state goes in `store/uiSlice.js`. Context is only for toasts. Keep form and editor drafts in their component.
- The open note saves through `hooks/useAutosave.js`. `store/unsaved.js` knows what is not saved yet: use it before anything that would close the editor.
- Components read data with `useWorkspace()` and `useTree()`.
- Do not store notes, passwords or session tokens in `localStorage`.

## Server and security
- Request checks run in the order set in `server/app.js`. Validate every body with a strict schema in `server/validation.js`.
- All SQL lives in `server/repositories/`, passes values as `$1`, `$2` and filters by user id.
- Use `db.transaction()` with `lockUser()` when a check and a write belong together, and only `tx` inside it.
- Encrypt personal content with the vault in `server/lib/crypto.js`, and clean note HTML before saving it.
- Changes need the `x-requested-with: infopad` header. Keep cookies HttpOnly and SameSite=Strict.
- Do not log or return passwords, tokens or keys, and do not make login reveal whether a username exists.
- Never commit `.env`, `server/data` or database backups. Change tables by adding a migration in `server/db.js`.

## UI and styling
- Plain CSS in `src/styles/`. The import order in `index.css` matters: `glass.css`, `voice-share.css` and `header.css` override earlier files. Some rules use IDs (`#cat`, `#ntitle`, `#editor`, `#app`), so keep those IDs.
- Reuse `colorOf` and `tintOf` for category colours, and `Icon` for icons.
- Support light and dark via `light-dark()`, and keep the `prefers-reduced-motion` fallbacks.
- Keep additions keyboard and screen-reader friendly: `aria-*`, live regions and visible focus.

## Run and verify
- First time only: `node --run db:create`. Then `node --run dev`, `node --run test`, `node --run build`. Demo login in development is `demo` / `demo1234`.
- Add a test in `server/test/` for any change to login, permissions or stored data.
- There are no automated UI tests. Check login, category creation and dragging, saving, editing, deleting and restoring a note, search, the bell, rich text and checklists, and sharing, at desktop and mobile widths and in light and dark.
