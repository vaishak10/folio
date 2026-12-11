export type PresetId = "mac" | "project" | "api";

export type Preset = {
  id: PresetId;
  label: string;
  blurb: string;
  source: string;
};

function pretty(value: unknown): string {
  return `${JSON.stringify(value, null, 2)}\n`;
}

const macintosh = {
  name: "Macintosh HD",
  type: "volume",
  children: [
    {
      name: "Applications",
      type: "folder",
      children: [
        {
          name: "Safari.app",
          type: "folder",
          kind: "Application",
          children: [
            {
              name: "Contents",
              type: "folder",
              children: [
                {
                  name: "Info.plist",
                  type: "file",
                  size: 860,
                  modified: "2026-01-04T08:00:00.000Z",
                  content:
                    '<?xml version="1.0"?>\n<plist>\n  <dict>\n    <key>CFBundleName</key>\n    <string>Safari</string>\n  </dict>\n</plist>\n',
                },
              ],
            },
          ],
        },
        { name: "Notes.app", type: "folder", kind: "Application" },
        { name: "Preview.app", type: "folder", kind: "Application" },
      ],
    },
    {
      name: "Users",
      type: "folder",
      children: [
        {
          name: "alex",
          type: "folder",
          children: [
            {
              name: "Desktop",
              type: "folder",
              children: [
                {
                  name: "Read me.txt",
                  type: "file",
                  modified: "2026-04-11T11:05:00.000Z",
                  content:
                    "Folio renders this window from the JSON beside it.\n\nIn Tree mode, a folder is an object with a children array. A file is an object with type set to file. This note is the content field.\n\nSwitch the reader to Keys and the same object falls apart into folders named name, type, and children.\n\nEdit a name or add a file. The window updates as you type.\n",
                },
                {
                  name: "Ideas.md",
                  type: "file",
                  modified: "2026-03-18T09:24:00.000Z",
                  content: "# Ideas\n\nA folder is a list.\nA file is a value.\nThe window is only a renderer.\n",
                },
                {
                  name: "Screenshot 2026-04-02.png",
                  type: "file",
                  kind: "PNG Image",
                  size: 1843200,
                  modified: "2026-04-02T14:12:00.000Z",
                },
              ],
            },
            {
              name: "Documents",
              type: "folder",
              children: [
                {
                  name: "Notes",
                  type: "folder",
                  children: [
                    {
                      name: "Renderer.md",
                      type: "file",
                      modified: "2026-04-11T11:08:00.000Z",
                      content:
                        "Schema\n\nA folder:\n{\n  \"name\": \"Documents\",\n  \"type\": \"folder\",\n  \"children\": []\n}\n\nA file:\n{\n  \"name\": \"Notes.txt\",\n  \"type\": \"file\",\n  \"size\": 120,\n  \"modified\": \"2026-04-11T11:05:00.000Z\",\n  \"content\": \"Hello\"\n}\n\ntype folder, directory, volume, or app → folder\ntype file → file\ncontent, text, or body → the preview\nsize → bytes in the list\nmodified → the date column\n\nKeys mode ignores this shape and walks every value.\n",
                    },
                  ],
                },
                { name: "Resume.pdf", type: "file", size: 248000, modified: "2026-02-02T16:40:00.000Z" },
                {
                  name: "Budget.csv",
                  type: "file",
                  size: 4200,
                  modified: "2026-03-01T12:00:00.000Z",
                  content: "Month,Amount\nJan,1200\nFeb,980\nMar,1104\n",
                },
                {
                  name: "hello.js",
                  type: "file",
                  modified: "2026-03-22T18:16:00.000Z",
                  content: 'export function hello(name) {\n  return `Hello, ${name}`;\n}\n',
                },
              ],
            },
            {
              name: "Downloads",
              type: "folder",
              children: [
                { name: "folio-icons.zip", type: "file", size: 8400000, modified: "2026-04-08T18:02:00.000Z" },
                { name: "Install macOS.dmg", type: "file", size: 12884901888, modified: "2025-11-12T02:10:00.000Z" },
              ],
            },
            {
              name: "Pictures",
              type: "folder",
              children: [
                {
                  name: "Vacation",
                  type: "folder",
                  children: [
                    { name: "harbor.jpg", type: "file", size: 3200000, modified: "2025-08-19T15:33:00.000Z" },
                    { name: "evening.jpg", type: "file", size: 2800000, modified: "2025-08-19T19:12:00.000Z" },
                  ],
                },
                { name: "Portrait.png", type: "file", size: 1500000, modified: "2026-01-20T10:00:00.000Z" },
              ],
            },
            {
              name: "Movies",
              type: "folder",
              children: [{ name: "Walkthrough.mov", type: "file", size: 540000000, modified: "2026-02-14T21:18:00.000Z" }],
            },
            {
              name: "Music",
              type: "folder",
              children: [
                { name: "Late Room.m4a", type: "file", size: 8400000, modified: "2024-12-01T00:12:00.000Z" },
                { name: "Field Notes.mp3", type: "file", size: 6200000, modified: "2025-06-06T08:45:00.000Z" },
              ],
            },
          ],
        },
      ],
    },
    {
      name: "System",
      type: "folder",
      children: [
        {
          name: "Library",
          type: "folder",
          children: [
            {
              name: "Fonts",
              type: "folder",
              children: [{ name: "NewYork.ttf", type: "file", kind: "Font", size: 320000, modified: "2023-09-01T00:00:00.000Z" }],
            },
          ],
        },
      ],
    },
  ],
};

const project = {
  name: "folio",
  type: "folder",
  children: [
    {
      name: "package.json",
      type: "file",
      modified: "2026-04-11T09:00:00.000Z",
      content: '{\n  "name": "folio",\n  "private": true\n}\n',
    },
    {
      name: "src",
      type: "folder",
      children: [
        {
          name: "main.tsx",
          type: "file",
          content: 'import { render } from "./render";\n\nrender();\n',
        },
        {
          name: "render.ts",
          type: "file",
          content: "export function render() {\n  // The window walks the tree and draws each node.\n}\n",
        },
        {
          name: "components",
          type: "folder",
          children: [
            {
              name: "Window.tsx",
              type: "file",
              content: "export function Window() {\n  return null;\n}\n",
            },
          ],
        },
        {
          name: "styles.css",
          type: "file",
          content: "body {\n  margin: 0;\n}\n",
        },
      ],
    },
    {
      name: "public",
      type: "folder",
      children: [
        {
          name: "favicon.svg",
          type: "file",
          content: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"></svg>\n',
        },
      ],
    },
    {
      name: "README.md",
      type: "file",
      modified: "2026-04-11T09:30:00.000Z",
      content: "Folio reads a folder tree from JSON.\n\nChange the source. The folders follow.\n",
    },
  ],
};

const api = {
  studio: "Northwind",
  active: true,
  founded: 2014,
  team: [
    { name: "Alex Rivera", role: "Design", lead: true },
    { name: "Sam Okonkwo", role: "Engineering", lead: false },
  ],
  release: {
    title: "Folio 1.0",
    channels: ["teaser", "film", "site"],
    notes: "Ships when the folders feel obvious.",
  },
};

export const PRESETS: Preset[] = [
  {
    id: "mac",
    label: "Macintosh HD",
    blurb: "A home folder written as a file tree.",
    source: pretty(macintosh),
  },
  {
    id: "project",
    label: "Project folder",
    blurb: "A repository, using the same rules.",
    source: pretty(project),
  },
  {
    id: "api",
    label: "API payload",
    blurb: "Plain JSON. Every key becomes an item.",
    source: pretty(api),
  },
];

export const DEFAULT_SOURCE = PRESETS[0].source;

export function presetIdFor(source: string): PresetId | "custom" {
  const trimmed = source.trim();
  const match = PRESETS.find((preset) => preset.source.trim() === trimmed);
  return match ? match.id : "custom";
}
