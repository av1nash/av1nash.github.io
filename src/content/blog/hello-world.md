---
title: "Rebuilding My Personal Site with Astro"
description: "Moving from Jekyll to a flat, self-documenting Astro architecture with separate Blogs and Notes collections."
pubDate: 2026-12-05
tags: ["astro", "architecture", "web"]
---

I migrated `av1nash.github.io` from Jekyll to Astro to separate long-form technical writing from quick digital garden notes.

## Why Separate Blogs and Notes?

- **Blogs** (`src/content/blog/`): Polished essays, deep-dives, and tutorials with descriptions, tags, and an RSS feed.
- **Notes** (`src/content/notes/`): Short-form TILs, paper takeaways, and snippets with a `topic` and `status` (`seed` or `evergreen`).
