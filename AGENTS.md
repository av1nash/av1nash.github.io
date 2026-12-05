# AGENTS.md

Instructions for AI coding agents working in this repository (`av1nash/blog` → `https://av1nash.github.io`).

## Repository Structure
- `src/content/config.ts`: Zod schemas for `blog` and `notes` collections.
- `src/content/blog/`: Long-form essays, technical deep-dives, and tutorials.
- `src/content/notes/`: Short-form TILs, paper summaries, and quick code snippets.
- `src/layouts/`: `BaseLayout.astro` (page shell) and `PostLayout.astro` (article/note view).
- `src/pages/`: Landing page (`index.astro`), `/blog`, `/blog/rss.xml`, and `/notes`.
- `src/components/`: Reusable UI components (`Header.astro`, `Footer.astro`, `ThemeToggle.astro`).

## Content Schemas

### Blog Post (`src/content/blog/YYYY-MM-DD-slug.md`)
```yaml
---
title: "Post Title"
description: "One-sentence summary."
pubDate: 2026-12-05
tags: ["tag1", "tag2"]
# heroImage: "/images/optional.png"
---
```

### Note (`src/content/notes/YYYY-MM-DD-slug.md`)
```yaml
---
title: "Note Title"
updatedDate: 2026-12-05
topic: "systems"
status: "seed" # "seed" | "evergreen"
---
```

## Conventions
- **Tone**: Concise, technical, and direct.
- **Styling**: Tailwind CSS v4 (`@tailwindcss/vite`) with `dark:` class-based dark mode.
- **Verification**: Always run `npm run build` after changes to verify content schemas and static routes.
