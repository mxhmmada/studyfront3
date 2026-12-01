# StudyFront

StudyFront is a study notes app (React + Vite + TypeScript + Tailwind/shadcn,
with Supabase for auth, database and file storage). It is built and hosted with
Lovable, which syncs with this GitHub repository.

## Branches and merging

`main` is the main branch, and Lovable deploys from it.

For every set of fixes or changes:

1. Create a new branch from the latest `main`.
2. Give it a short, descriptive name that ends with a number, e.g.
   `critical-bug-fixes-1`, `minor-fixes-2`. The number counts up by one with
   every new branch across the repository (it is the iteration number), so
   check the existing branches for the highest number and use the next one.
3. Commit the work there and push the branch.
4. When the work is finished and checked, merge the branch into `main` and push
   `main`.

Don't commit straight to `main`.

## Checks before merging

```bash
npx tsc -p tsconfig.app.json --noEmit
```

```bash
npm run lint
```

```bash
npm test
```

```bash
npm run build
```

Lint should report no errors. The remaining warnings are in the generated
shadcn files under `src/components/ui/` and are expected.

## Database

- Database changes go in a new file in `supabase/migrations/`. Never edit a
  migration that has already been applied; add a new one instead.
- Write migrations so they are safe to re-run (`IF NOT EXISTS`,
  `DROP POLICY IF EXISTS` before `CREATE POLICY`, and so on).
- A migration pushed through GitHub may not be applied to the live database
  automatically. Tell the user when a change includes one, so they can run it
  in Lovable's SQL editor if needed.
- Every table uses row-level security so users can only reach their own rows.

## Things to know about the code

- Images (cover images and image blocks) are uploaded to the private
  `page-images` Storage bucket and saved in pages as `storage://page-images/...`
  references, which are shown through signed URLs (`src/utils/imageStorage.ts`).
  Don't store images inline as data URLs.
- The page editor is built on BlockNote (`src/components/editor/`), set up to
  behave like Notion: Notion's slash menu, Markdown shortcuts (including `>`
  for toggles and `~text~` for strikethrough), block menu, page header (icon,
  cover, title) and ••• page menu. Spacing in `notion.css` follows Notion's
  measurements; check against Notion before changing it.
- Notion-style block selection (drag a box from the margin, Esc, Shift+↑/↓,
  then Backspace / Cmd+D / copy-cut-paste / drag) lives in
  `src/components/editor/blockSelection.ts` (editor plugin: state, highlight,
  keys) and `useBlockMarquee.ts` (the drag box and margin clicks).
- Every block's left edge lines up with the title's text; list-like blocks
  put their text one 24px step in, and nesting adds exactly 24px. Keep it that
  way when touching `notion.css`.
- The editor hands its document to the app at most every 250ms (and at once
  when leaving the page or closing the tab), so typing doesn't re-render the
  whole app. Don't send changes up on every keystroke again.
- Page blocks are stored in BlockNote's JSON format. `src/lib/blocks.ts`
  converts pages saved by the old editor when they load, and has the helpers
  for page links, search text and word counts.
- Page edits are saved after a short delay and flushed when the tab is hidden or
  closed (`src/hooks/useDatabasePages.ts`).
- Files marked "automatically generated" (for example in
  `src/integrations/supabase/` and `src/integrations/lovable/`) are managed by
  Lovable; don't edit them by hand.
- `.lovable/` is written by Lovable; leave it alone.
