# Folio

A macOS Finder-style window that turns JSON into a folder and file tree.

Paste or edit JSON on the left. Folio reads it as folders and files and shows the result in icon, list, or column view. Objects and arrays become folders. Strings, numbers, and booleans become files. A tree that already uses `name`, `type`, and `children` is rendered as that structure.

## Presets

- **Macintosh HD** — a home folder (Desktop, Documents, Applications, and the rest)
- **Project** — a small source tree
- **API payload** — arbitrary JSON, not a file tree

## Run

```bash
npm install
npm run dev
```

The app serves on port 8080.

## Stack

React, TanStack Start, Tailwind CSS.
