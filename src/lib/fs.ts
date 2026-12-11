export type ValueType = "object" | "array" | "string" | "number" | "boolean" | "null";
export type NodeKind = "folder" | "file";
export type ReadMode = "auto" | "tree" | "keys";
export type ResolvedMode = "tree" | "keys";
export type SortKey = "name" | "kind" | "size" | "modified";
export type SortDir = "asc" | "desc";

export type FsNode = {
  id: string;
  name: string;
  nodeKind: NodeKind;
  kindLabel: string;
  extension: string;
  size: number;
  sizeKnown: boolean;
  modified: string | null;
  preview: string | null;
  jsonPath: string;
  rule: string;
  valueType: ValueType;
  children: FsNode[];
  meta: { key: string; value: string }[];
};

export type ParseResult =
  | { ok: true; root: FsNode; mode: ResolvedMode }
  | { ok: false; error: string };

const CHILD_KEYS = ["children", "items", "contents"] as const;
const LABEL_KEYS = ["name", "title", "label", "id"] as const;
const STRUCTURAL = new Set([
  "name",
  "title",
  "label",
  "id",
  "type",
  "kind",
  "children",
  "items",
  "contents",
  "size",
  "modified",
  "mtime",
  "date",
  "datemodified",
  "content",
  "text",
  "body",
  "preview",
  "extension",
  "ext",
]);

const KIND_BY_EXT: Record<string, string> = {
  png: "PNG Image",
  jpg: "JPEG Image",
  jpeg: "JPEG Image",
  gif: "GIF Image",
  webp: "WebP Image",
  heic: "HEIC Image",
  svg: "SVG Image",
  mp4: "MPEG-4 Movie",
  mov: "QuickTime Movie",
  mp3: "MP3 Audio",
  wav: "WAV Audio",
  m4a: "AAC Audio",
  aac: "AAC Audio",
  pdf: "PDF Document",
  zip: "ZIP Archive",
  gz: "Gzip Archive",
  dmg: "Disk Image",
  js: "JavaScript",
  jsx: "JavaScript",
  ts: "TypeScript",
  tsx: "TypeScript",
  css: "Stylesheet",
  html: "HTML",
  json: "JSON",
  md: "Markdown",
  txt: "Plain Text",
  csv: "CSV Document",
  ttf: "Font",
  otf: "Font",
  plist: "Property List",
  app: "Application",
};

const FAVORITE_NAMES = [
  "Applications",
  "Desktop",
  "Documents",
  "Downloads",
  "Pictures",
  "Movies",
  "Music",
];

function byteLen(value: string): number {
  return new TextEncoder().encode(value).length;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function asString(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function childKeyOf(record: Record<string, unknown>): (typeof CHILD_KEYS)[number] | null {
  for (const key of CHILD_KEYS) {
    if (Array.isArray(record[key])) return key;
  }
  return null;
}

function looksLikeEntry(value: unknown): boolean {
  const record = asRecord(value);
  if (!record) return false;
  if (childKeyOf(record)) return true;
  const type = asString(record.type).toLowerCase();
  const kind = asString(record.kind).toLowerCase();
  const typed =
    ["file", "folder", "directory", "dir", "volume", "app"].includes(type) ||
    ["file", "folder", "directory", "dir", "volume", "application"].includes(kind);
  const named = LABEL_KEYS.some((key) => asString(record[key]).length > 0);
  return typed && named;
}

export function looksLikeTree(value: unknown): boolean {
  if (Array.isArray(value)) return value.length > 0 && value.every(looksLikeEntry);
  return looksLikeEntry(value);
}

function extensionFromName(name: string): string {
  const base = name.split("/").pop() ?? name;
  if (base.startsWith(".") && base.indexOf(".", 1) === -1) return "";
  const dot = base.lastIndexOf(".");
  if (dot <= 0) return "";
  return base.slice(dot + 1).toLowerCase();
}

function kindFor(nodeKind: NodeKind, extension: string, explicit: string, app: boolean, volume: boolean): string {
  if (volume) return "Volume";
  if (app) return "Application";
  const cleaned = explicit.toLowerCase();
  if (explicit && !["file", "folder", "directory", "dir", "volume", "app"].includes(cleaned)) {
    return explicit;
  }
  if (nodeKind === "folder") return "Folder";
  if (KIND_BY_EXT[extension]) return KIND_BY_EXT[extension];
  if (extension) return `${extension.toUpperCase()} File`;
  return "Document";
}

function valueTypeOf(value: unknown): ValueType {
  if (value === null) return "null";
  if (Array.isArray(value)) return "array";
  switch (typeof value) {
    case "string":
      return "string";
    case "number":
      return "number";
    case "boolean":
      return "boolean";
    default:
      return "object";
  }
}

function blankNode(partial: Omit<FsNode, "size" | "sizeKnown" | "children" | "meta"> & Partial<Pick<FsNode, "children" | "meta">>): FsNode {
  return {
    size: 0,
    sizeKnown: false,
    children: [],
    meta: [],
    ...partial,
  };
}

function finalizeSize(node: FsNode, explicit: number | null) {
  if (explicit !== null) {
    node.size = explicit;
    node.sizeKnown = true;
    return;
  }
  if (node.nodeKind === "file") {
    if (node.preview !== null) {
      node.size = byteLen(node.preview);
      node.sizeKnown = true;
    }
    return;
  }
  let sum = 0;
  let known = false;
  for (const child of node.children) {
    if (child.sizeKnown) {
      sum += child.size;
      known = true;
    }
  }
  if (known) {
    node.size = sum;
    node.sizeKnown = true;
  }
}

function identPath(parent: string, key: string): string {
  if (/^[A-Za-z_$][A-Za-z0-9_$]*$/.test(key)) return `${parent}.${key}`;
  return `${parent}[${JSON.stringify(key)}]`;
}

function ruleForValue(type: ValueType, nodeKind: NodeKind): string {
  if (type === "object") return "Object → folder";
  if (type === "array") return "Array → folder";
  if (type === "string") return "String → file";
  if (type === "number") return "Number → file";
  if (type === "boolean") return "Boolean → file";
  if (type === "null") return "Null → file";
  return nodeKind === "folder" ? "Folder" : "File";
}

function primitivePreview(value: unknown): string {
  if (value === null) return "null";
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return "";
}

function primitiveKind(type: ValueType): string {
  if (type === "string") return "String";
  if (type === "number") return "Number";
  if (type === "boolean") return "Boolean";
  if (type === "null") return "Null";
  return "Document";
}

function arrayItemName(item: unknown, index: number): { name: string; omit?: string } {
  const record = asRecord(item);
  if (record) {
    for (const key of LABEL_KEYS) {
      const label = asString(record[key]);
      if (label) return { name: label, omit: key };
    }
  }
  if (typeof item === "string") {
    const trimmed = item.trim();
    if (trimmed && trimmed.length <= 48) return { name: trimmed };
  }
  if (typeof item === "number" && Number.isFinite(item)) return { name: String(item) };
  return { name: `Item ${index + 1}` };
}

function parseData(value: unknown, name: string, path: string, omitKey?: string): FsNode {
  const type = valueTypeOf(value);
  if (Array.isArray(value)) {
    const node = blankNode({
      id: path,
      name,
      nodeKind: "folder",
      kindLabel: "Folder",
      extension: "",
      modified: null,
      preview: null,
      jsonPath: path,
      rule: "Array → folder",
      valueType: "array",
    });
    node.children = value.map((item, index) => {
      const named = arrayItemName(item, index);
      return parseData(item, named.name, `${path}[${index}]`, named.omit);
    });
    finalizeSize(node, null);
    return node;
  }

  const record = asRecord(value);
  if (record) {
    const node = blankNode({
      id: path,
      name,
      nodeKind: "folder",
      kindLabel: "Folder",
      extension: "",
      modified: null,
      preview: null,
      jsonPath: path,
      rule: "Object → folder",
      valueType: "object",
    });
    node.children = Object.entries(record)
      .filter(([key]) => key !== omitKey)
      .map(([key, child]) => parseData(child, key, identPath(path, key)));
    finalizeSize(node, null);
    return node;
  }

  const preview = primitivePreview(value);
  const node = blankNode({
    id: path,
    name,
    nodeKind: "file",
    kindLabel: primitiveKind(type),
    extension: "",
    modified: null,
    preview,
    jsonPath: path,
    rule: ruleForValue(type, "file"),
    valueType: type,
  });
  finalizeSize(node, null);
  return node;
}

function previewFrom(record: Record<string, unknown>): string | null {
  for (const key of ["content", "text", "body", "preview"] as const) {
    const value = record[key];
    if (typeof value === "string") return value;
    if (typeof value === "number" || typeof value === "boolean") return String(value);
  }
  return null;
}

function modifiedFrom(record: Record<string, unknown>): string | null {
  for (const key of ["modified", "mtime", "dateModified", "date"] as const) {
    const value = asString(record[key]);
    if (value) return value;
  }
  return null;
}

function sizeFrom(record: Record<string, unknown>): number | null {
  return typeof record.size === "number" && Number.isFinite(record.size) ? record.size : null;
}

function metaFrom(record: Record<string, unknown>): { key: string; value: string }[] {
  const meta: { key: string; value: string }[] = [];
  for (const [key, value] of Object.entries(record)) {
    if (STRUCTURAL.has(key.toLowerCase())) continue;
    if (value === null || ["string", "number", "boolean"].includes(typeof value)) {
      meta.push({ key, value: value === null ? "null" : String(value) });
    }
  }
  return meta;
}

function entryName(record: Record<string, unknown>, fallback: string): string {
  for (const key of LABEL_KEYS) {
    const label = asString(record[key]);
    if (label) return label;
  }
  return fallback;
}

function parseTreeValue(value: unknown, nameHint: string, path: string): FsNode {
  const record = asRecord(value);
  if (!record) {
    const named = arrayItemName(value, 0);
    const node = parseData(value, nameHint || named.name, path);
    node.rule = `${valueTypeOf(value) === "string" ? "String" : "Value"} inside the tree → file`;
    return node;
  }

  const type = asString(record.type).toLowerCase();
  const kind = asString(record.kind);
  const name = entryName(record, nameHint);
  const extensionSource = asString(record.extension) || asString(record.ext);
  const extension = (extensionSource || extensionFromName(name)).replace(/^\./, "").toLowerCase();
  const childKey = childKeyOf(record);
  const app =
    type === "app" || extension === "app" || name.toLowerCase().endsWith(".app") || kind.toLowerCase() === "application";
  const volume = type === "volume" || kind.toLowerCase() === "volume";
  let nodeKind: NodeKind = "file";
  if (["folder", "directory", "dir", "volume", "app"].includes(type) || childKey || app || volume) {
    nodeKind = "file";
    if (type === "file") nodeKind = "file";
    else nodeKind = "folder";
  }
  if (type === "file") nodeKind = "file";
  if (["folder", "directory", "dir", "volume"].includes(kind.toLowerCase()) && type !== "file") nodeKind = "folder";

  let rule = nodeKind === "folder" ? "Object with children → folder" : "Object marked as a file → file";
  if (type === "file") rule = 'type "file" → file';
  else if (volume) rule = "Volume → folder";
  else if (app && nodeKind === "folder") rule = "Application package → folder";
  else if (childKey && type !== "file") rule = `${childKey} array → folder`;
  else if (!record.type && !childKey) rule = "Object without children → file";

  const node = blankNode({
    id: path,
    name,
    nodeKind,
    kindLabel: kindFor(nodeKind, extension, kind, app, volume),
    extension,
    modified: modifiedFrom(record),
    preview: nodeKind === "file" ? previewFrom(record) : null,
    jsonPath: path,
    rule,
    valueType: "object",
    meta: metaFrom(record),
  });

  if (nodeKind === "folder" && childKey) {
    const entries = record[childKey] as unknown[];
    node.children = entries.map((entry, index) => {
      const hint = asRecord(entry) ? entryName(asRecord(entry) as Record<string, unknown>, `Item ${index + 1}`) : arrayItemName(entry, index).name;
      return parseTreeValue(entry, hint, `${identPath(path, childKey)}[${index}]`);
    });
  }

  finalizeSize(node, sizeFrom(record));
  return node;
}

function parseTree(value: unknown): FsNode {
  if (Array.isArray(value)) {
    const node = blankNode({
      id: "$",
      name: "JSON",
      nodeKind: "folder",
      kindLabel: "Folder",
      extension: "",
      modified: null,
      preview: null,
      jsonPath: "$",
      rule: "Array of entries → folder",
      valueType: "array",
    });
    node.children = value.map((entry, index) => parseTreeValue(entry, `Item ${index + 1}`, `$[${index}]`));
    finalizeSize(node, null);
    return node;
  }
  return parseTreeValue(value, "Untitled", "$");
}

function wrapFileRoot(node: FsNode): FsNode {
  if (node.nodeKind === "folder") return node;
  const root = blankNode({
    id: "$",
    name: "JSON",
    nodeKind: "folder",
    kindLabel: "Folder",
    extension: "",
    modified: null,
    preview: null,
    jsonPath: "$",
    rule: "Single value wrapped in a folder",
    valueType: "object",
  });
  const child = { ...node, id: "$.value", name: node.name === "JSON" ? "value" : node.name, jsonPath: "$.value" };
  root.children = [child];
  finalizeSize(root, null);
  return root;
}

function formatJsonError(source: string, error: unknown): string {
  const message = error instanceof Error ? error.message : "Invalid JSON";
  const match = /position (\d+)/.exec(message);
  if (!match || /line \d+/i.test(message)) return message;
  const position = Number(match[1]);
  const upto = source.slice(0, position);
  const line = upto.split("\n").length;
  const column = position - upto.lastIndexOf("\n");
  return `${message} (line ${line}, column ${column})`;
}

export function parseSource(raw: string, mode: ReadMode): ParseResult {
  const source = raw.trim();
  if (!source) return { ok: false, error: "Nothing to render yet. Paste a JSON object or array." };
  let value: unknown;
  try {
    value = JSON.parse(source);
  } catch (error) {
    return { ok: false, error: formatJsonError(source, error) };
  }
  try {
    const resolved: ResolvedMode = mode === "keys" || (mode === "auto" && !looksLikeTree(value)) ? "keys" : "tree";
    const root =
      resolved === "keys" ? wrapFileRoot(parseData(value, "JSON", "$")) : wrapFileRoot(parseTree(value));
    return { ok: true, root, mode: resolved };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "Could not read this JSON as folders." };
  }
}

export function findNode(root: FsNode, id: string): FsNode | null {
  if (root.id === id) return root;
  for (const child of root.children) {
    const found = findNode(child, id);
    if (found) return found;
  }
  return null;
}

export function findPath(root: FsNode, id: string): FsNode[] | null {
  if (root.id === id) return [root];
  for (const child of root.children) {
    const nested = findPath(child, id);
    if (nested) return [root, ...nested];
  }
  return null;
}

export function collectFavorites(root: FsNode): FsNode[] {
  const found = new Map<string, FsNode>();
  const walk = (node: FsNode) => {
    if (node.nodeKind === "folder" && FAVORITE_NAMES.includes(node.name) && !found.has(node.name)) {
      found.set(node.name, node);
    }
    for (const child of node.children) walk(child);
  };
  walk(root);
  return FAVORITE_NAMES.map((name) => found.get(name)).filter((node): node is FsNode => Boolean(node));
}

export function sidebarPlaces(root: FsNode, favorites: FsNode[]): FsNode[] {
  const skip = new Set(favorites.map((node) => node.id));
  return root.children.filter((node) => node.nodeKind === "folder" && !skip.has(node.id));
}

export function initialBrowse(root: FsNode): { columnPath: string[]; openIds: string[] } {
  const desktop = collectFavorites(root).find((node) => node.name === "Desktop");
  if (desktop) {
    const path = findPath(root, desktop.id);
    if (path && path.length >= 2) {
      const throughHome = path.slice(1, -1);
      const ids = throughHome.map((node) => node.id);
      return { columnPath: ids, openIds: ids };
    }
  }
  const firstFolder = root.children.find((node) => node.nodeKind === "folder");
  if (!firstFolder) return { columnPath: [], openIds: [] };
  return { columnPath: [firstFolder.id], openIds: [firstFolder.id] };
}

export function sortNodes(nodes: FsNode[], key: SortKey, dir: SortDir): FsNode[] {
  const sign = dir === "asc" ? 1 : -1;
  return [...nodes].sort((a, b) => {
    if (key === "name") {
      if (a.nodeKind !== b.nodeKind) return a.nodeKind === "folder" ? -1 : 1;
      return a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: "base" }) * sign;
    }
    if (key === "kind") {
      const byKind = a.kindLabel.localeCompare(b.kindLabel) * sign;
      return byKind || a.name.localeCompare(b.name);
    }
    if (key === "size") {
      const aSize = a.sizeKnown ? a.size : -1;
      const bSize = b.sizeKnown ? b.size : -1;
      if (aSize !== bSize) return (aSize - bSize) * sign;
      return a.name.localeCompare(b.name);
    }
    const byDate = (a.modified ?? "").localeCompare(b.modified ?? "") * sign;
    return byDate || a.name.localeCompare(b.name);
  });
}

export function searchNodes(root: FsNode, query: string): FsNode[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return [];
  const matches: FsNode[] = [];
  const walk = (node: FsNode) => {
    for (const child of node.children) {
      if (child.name.toLowerCase().includes(needle)) matches.push(child);
      walk(child);
    }
  };
  walk(root);
  return matches;
}

export type ListRow = { node: FsNode; depth: number; parentId: string | null };

export function listRows(nodes: FsNode[], openIds: Set<string>, key: SortKey, dir: SortDir, depth = 0, parentId: string | null = null): ListRow[] {
  const rows: ListRow[] = [];
  for (const node of sortNodes(nodes, key, dir)) {
    rows.push({ node, depth, parentId });
    if (node.nodeKind === "folder" && openIds.has(node.id)) {
      rows.push(...listRows(node.children, openIds, key, dir, depth + 1, node.id));
    }
  }
  return rows;
}

export function formatSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "—";
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  const units = ["KB", "MB", "GB", "TB"];
  let value = bytes / 1024;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  const digits = value >= 10 || Math.abs(value - Math.round(value)) < 0.05 ? 0 : 1;
  return `${value.toFixed(digits)} ${units[unit]}`;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function formatDate(iso: string | null): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const hours = date.getUTCHours();
  const hour12 = hours % 12 || 12;
  const minutes = date.getUTCMinutes().toString().padStart(2, "0");
  const suffix = hours < 12 ? "AM" : "PM";
  return `${MONTHS[date.getUTCMonth()]} ${date.getUTCDate()}, ${date.getUTCFullYear()}, ${hour12}:${minutes} ${suffix}`;
}

export function folderStats(nodes: FsNode[]): { count: number; bytes: number; bytesKnown: boolean } {
  let bytes = 0;
  let bytesKnown = false;
  for (const node of nodes) {
    if (node.sizeKnown) {
      bytes += node.size;
      bytesKnown = true;
    }
  }
  return { count: nodes.length, bytes, bytesKnown };
}

export function modeHint(mode: ResolvedMode): string {
  return mode === "tree" ? "File tree · a children array is a folder" : "Every key · objects are folders, values are files";
}
