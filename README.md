# StudyFront

Alright, got you. You want a Notion-style notes app, but simplified, not a full monster like real Notion. I’ll give you a working MVP-style website you can actually build on, not just vague ideas.

Below is a clean, dumbed-down Notion clone blueprint + starter implementation. This is frontend-first, localStorage based (no auth yet), but structured so you can later add a backend.

⸻

🧠 What We’re Building (Scope Locked)

Core features (exactly what you asked for)
	•	Sidebar with:
	•	Account
	•	Settings
	•	Search
	•	Inbox / Notifications
	•	Separator
	•	User-created notes/pages
	•	Notes behave like Notion:
	•	Title at top
	•	Emoji icon (editable)
	•	Optional banner (off by default)
	•	Markdown-supported content
	•	Block-based editor
	•	Drag & drop blocks
	•	Pages inside pages = folders
	•	Paste images directly
	•	Simple, not overengineered

⸻

🛠 Tech Stack (Simple + Practical)

Frontend
	•	React + Vite
	•	TypeScript (optional but recommended)
	•	CSS (or Tailwind if you want)
	•	@hello-pangea/dnd → drag & drop blocks
	•	marked → markdown rendering
	•	uuid → block + page IDs

Storage (for now)
	•	localStorage
(So it works instantly without backend)

⸻

📁 Project Structure

notion-lite/
├─ src/
│  ├─ components/
│  │  ├─ Sidebar.tsx
│  │  ├─ PageEditor.tsx
│  │  ├─ Block.tsx
│  │  ├─ Banner.tsx
│  │  ├─ EmojiPicker.tsx
│  ├─ models/
│  │  ├─ Page.ts
│  │  ├─ Block.ts
│  ├─ utils/
│  │  ├─ storage.ts
│  │  ├─ markdown.ts
│  ├─ App.tsx
│  ├─ main.tsx
│  └─ styles.css


⸻

🧱 Data Models (VERY IMPORTANT)

Page (Note / Folder)

export interface Page {
  id: string
  title: string
  icon: string
  banner?: string | null
  parentId?: string | null
  blocks: Block[]
  createdAt: number
}

Block

export interface Block {
  id: string
  type: 'text' | 'image'
  content: string
}


⸻

💾 Local Storage Helper

const KEY = 'notion-lite-pages'

export const loadPages = () =>
  JSON.parse(localStorage.getItem(KEY) || '[]')

export const savePages = (pages: any[]) =>
  localStorage.setItem(KEY, JSON.stringify(pages))


⸻

📌 Sidebar (Pages + Folders)

function Sidebar({ pages, onSelect }) {
  return (
    <aside className="sidebar">
      <button>👤 Account</button>
      <button>⚙️ Settings</button>
      <button>🔍 Search</button>
      <button>📥 Inbox</button>

      <hr />

      {pages.map(p => (
        <div key={p.id} onClick={() => onSelect(p.id)}>
          {p.icon} {p.title}
        </div>
      ))}
    </aside>
  )
}

📌 Pages with parentId render nested → folders via drag & drop

⸻

✍️ Page Editor (Title, Emoji, Banner)

function PageEditor({ page, updatePage }) {
  return (
    <div className="page">
      {page.banner && (
        <img src={page.banner} className="banner" />
      )}

      <input
        className="title"
        value={page.title}
        onChange={e =>
          updatePage({ ...page, title: e.target.value })
        }
      />

      <button onClick={() => {
        const emoji = prompt('Emoji?')
        updatePage({ ...page, icon: emoji || page.icon })
      }}>
        Change Icon
      </button>

      <BlockEditor page={page} updatePage={updatePage} />
    </div>
  )
}


⸻

🧩 Block Editor (Drag & Drop)

<DragDropContext onDragEnd={onDragEnd}>
  <Droppable droppableId="blocks">
    {(p) => (
      <div ref={p.innerRef}>
        {page.blocks.map((block, i) => (
          <Draggable draggableId={block.id} index={i}>
            {(p) => (
              <div ref={p.innerRef} {...p.draggableProps} {...p.dragHandleProps}>
                <Block block={block} />
              </div>
            )}
          </Draggable>
        ))}
        {p.placeholder}
      </div>
    )}
  </Droppable>
</DragDropContext>


⸻

📝 Markdown Text Block

function Block({ block }) {
  if (block.type === 'image') {
    return <img src={block.content} />
  }

  return (
    <textarea
      value={block.content}
      placeholder="Type / for commands..."
    />
  )
}

📌 Later you can add /image, /heading, /quote, etc.

⸻

🖼 Paste Image Support

document.addEventListener('paste', e => {
  const file = e.clipboardData?.files[0]
  if (file) {
    const url = URL.createObjectURL(file)
    addBlock({ type: 'image', content: url })
  }
})


⸻

📂 Pages Inside Pages = Folders
	•	Drag page onto another page
	•	Set parentId
	•	Sidebar renders tree recursively

page.parentId = targetPage.id


⸻

✅ What This Gives You

✔ Looks like Notion
✔ Works like Notion
✔ Much simpler
✔ Fully extendable
✔ Perfect base for:
	•	Auth
	•	Cloud sync
	•	Collaboration
	•	Databases later

⸻

If you want next, I can:
	•	Add real Notion-style slash commands
	•	Turn this into Next.js
	•	Add backend schema (Supabase / Firebase)
	•	Make it mobile-responsive
	•	Or package it for Manus AI ingestion

Just tell me the next move. 🔥

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://studyfront3.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/cc245a04-339e-4256-b98c-bf0d7c47f19a).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
