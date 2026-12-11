import { useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from "react";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Columns3,
  LayoutGrid,
  List,
  Search,
  X,
} from "lucide-react";
import { FsIcon } from "@/components/fs-icons";
import {
  type FsNode,
  type ListRow,
  type ReadMode,
  type ResolvedMode,
  type SortDir,
  type SortKey,
  collectFavorites,
  findNode,
  findPath,
  folderStats,
  formatDate,
  formatSize,
  initialBrowse,
  listRows,
  modeHint,
  parseSource,
  searchNodes,
  sidebarPlaces,
  sortNodes,
} from "@/lib/fs";
import { DEFAULT_SOURCE, PRESETS, type PresetId, presetIdFor } from "@/lib/samples";

type ViewMode = "icon" | "list" | "columns";
type Browse = { anchorId: string | null; columnPath: string[]; selectedId: string | null };
type MenuEntry =
  | { kind: "item"; id: string; label: string; active?: boolean; onSelect: () => void }
  | { kind: "rule"; id: string };

const EMPTY_BROWSE: Browse = { anchorId: null, columnPath: [], selectedId: null };
const SOURCE_KEY = "folio-source";
const VIEW_KEY = "folio-view";
const MODE_KEY = "folio-mode";
const JSON_KEY = "folio-json";

function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}

export function FinderApp() {
  const [source, setSource] = useState(DEFAULT_SOURCE);
  const [readMode, setReadMode] = useState<ReadMode>("auto");
  const [view, setView] = useState<ViewMode>("columns");
  const [showJson, setShowJson] = useState(true);
  const [query, setQuery] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("name");
  const [sortDir, setSortDir] = useState<SortDir>("asc");
  const [browse, setBrowse] = useState<Browse>(EMPTY_BROWSE);
  const [back, setBack] = useState<Browse[]>([]);
  const [fwd, setFwd] = useState<Browse[]>([]);
  const [openIds, setOpenIds] = useState<Set<string>>(new Set());
  const [hydrated, setHydrated] = useState(false);
  const seeded = useRef(false);
  const pendingSeed = useRef(false);
  const justSeeded = useRef(false);
  const opening = useRef(false);
  const viewPref = useRef(false);
  const goodRef = useRef<Extract<ReturnType<typeof parseSource>, { ok: true }> | null>(null);

  const parsed = useMemo(() => parseSource(source, readMode), [source, readMode]);
  if (parsed.ok) goodRef.current = parsed;
  const good = parsed.ok ? parsed : goodRef.current;
  const error = parsed.ok ? null : parsed.error;

  useEffect(() => {
    try {
      const saved = localStorage.getItem(SOURCE_KEY);
      if (saved && saved.trim()) setSource(saved);
      const savedView = localStorage.getItem(VIEW_KEY);
      if (savedView === "icon" || savedView === "list" || savedView === "columns") {
        viewPref.current = true;
        setView(savedView);
      }
      const savedMode = localStorage.getItem(MODE_KEY);
      if (savedMode === "auto" || savedMode === "tree" || savedMode === "keys") setReadMode(savedMode);
      const savedJson = localStorage.getItem(JSON_KEY);
      if (savedJson === "0" || savedJson === "1") setShowJson(savedJson === "1");
      else if (window.matchMedia("(max-width: 767px)").matches) setShowJson(false);
    } catch {
      /* storage unavailable */
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(SOURCE_KEY, source);
      localStorage.setItem(VIEW_KEY, view);
      localStorage.setItem(MODE_KEY, readMode);
      localStorage.setItem(JSON_KEY, showJson ? "1" : "0");
    } catch {
      /* storage unavailable */
    }
  }, [hydrated, source, view, readMode, showJson]);

  useEffect(() => {
    if (!hydrated || !parsed.ok) return;
    if (!pendingSeed.current && seeded.current) return;
    const firstSeed = !seeded.current;
    seeded.current = true;
    pendingSeed.current = false;
    justSeeded.current = true;
    const narrow = window.matchMedia("(max-width: 767px)").matches;
    if (narrow && firstSeed) {
      const desktop = collectFavorites(parsed.root).find((node) => node.name === "Desktop");
      const path = desktop ? findPath(parsed.root, desktop.id) : null;
      const home = path && path.length >= 2 ? path[path.length - 2] : null;
      setBrowse({
        anchorId: home && home.id !== parsed.root.id ? home.id : null,
        columnPath: [],
        selectedId: null,
      });
      setOpenIds(new Set());
      setBack([]);
      setFwd([]);
      if (!viewPref.current) setView("icon");
      return;
    }
    const init = initialBrowse(parsed.root);
    setBrowse({
      anchorId: null,
      columnPath: init.columnPath,
      selectedId: init.columnPath[init.columnPath.length - 1] ?? null,
    });
    setOpenIds(new Set(init.openIds));
    setBack([]);
    setFwd([]);
  }, [hydrated, parsed]);

  useEffect(() => {
    if (justSeeded.current) {
      justSeeded.current = false;
      return;
    }
    if (!goodRef.current) return;
    const tree = goodRef.current.root;
    const anchorMissing = browse.anchorId !== null && !findNode(tree, browse.anchorId);
    const pathMissing = browse.columnPath.some((id) => !findNode(tree, id));
    const selectedMissing = browse.selectedId !== null && !findNode(tree, browse.selectedId);
    if (!anchorMissing && !pathMissing && !selectedMissing) return;
    if (anchorMissing) {
      setBrowse(EMPTY_BROWSE);
      setOpenIds(new Set());
      return;
    }
    setBrowse((current) => ({
      ...current,
      columnPath: current.columnPath.filter((id) => findNode(tree, id)),
      selectedId: current.selectedId && findNode(tree, current.selectedId) ? current.selectedId : null,
    }));
  }, [browse, parsed]);

  const root = good?.root ?? null;
  const anchor = root ? (browse.anchorId ? findNode(root, browse.anchorId) ?? root : root) : null;
  const selected = root && browse.selectedId ? findNode(root, browse.selectedId) : null;
  const favorites = root ? collectFavorites(root) : [];
  const places = root ? sidebarPlaces(root, favorites) : [];
  const searching = query.trim().length > 0;
  const sortedChildren = anchor ? sortNodes(anchor.children, sortKey, sortDir) : [];
  const results = root && anchor && searching ? sortNodes(searchNodes(anchor, query), sortKey, sortDir) : [];
  const rows = anchor ? listRows(anchor.children, openIds, sortKey, sortDir) : [];

  function commit(next: Browse, history: boolean) {
    if (history) {
      setBack((stack) => [...stack, browse]);
      setFwd([]);
    }
    setBrowse(next);
  }

  function openAnchor(id: string | null) {
    if (id === browse.anchorId && browse.columnPath.length === 0 && browse.selectedId === null) return;
    commit({ anchorId: id, columnPath: [], selectedId: null }, true);
    setQuery("");
  }

  function goBack() {
    const previous = back[back.length - 1];
    if (!previous) return;
    setBack((stack) => stack.slice(0, -1));
    setFwd((stack) => [...stack, browse]);
    setBrowse(previous);
  }

  function goForward() {
    const next = fwd[fwd.length - 1];
    if (!next) return;
    setFwd((stack) => stack.slice(0, -1));
    setBack((stack) => [...stack, browse]);
    setBrowse(next);
  }

  function openNode(node: FsNode) {
    if (node.nodeKind !== "folder") {
      setBrowse((current) => ({ ...current, selectedId: node.id }));
      return;
    }
    if (opening.current) return;
    opening.current = true;
    window.setTimeout(() => {
      opening.current = false;
    }, 0);
    openAnchor(node.id);
  }

  function choosePreset(id: PresetId) {
    const preset = PRESETS.find((item) => item.id === id);
    if (!preset) return;
    pendingSeed.current = true;
    seeded.current = false;
    setReadMode("auto");
    setSource(preset.source);
    setQuery("");
  }

  function formatSource() {
    try {
      setSource(`${JSON.stringify(JSON.parse(source), null, 2)}\n`);
    } catch {
      /* the editor already shows the parse error */
    }
  }

  function changeView(next: ViewMode) {
    if (!root) {
      setView(next);
      return;
    }
    if ((next === "icon" || next === "list") && view === "columns" && browse.columnPath.length > 0) {
      const nodes = browse.columnPath
        .map((id) => findNode(root, id))
        .filter((node): node is FsNode => Boolean(node));
      let lastFolder: FsNode | null = null;
      for (let index = nodes.length - 1; index >= 0; index -= 1) {
        if (nodes[index].nodeKind === "folder") {
          lastFolder = nodes[index];
          break;
        }
      }
      const tail = nodes[nodes.length - 1];
      if (lastFolder && lastFolder.id !== root.id) {
        setBrowse({
          anchorId: lastFolder.id,
          columnPath: [],
          selectedId: tail && tail.id !== lastFolder.id ? tail.id : null,
        });
      }
    }
    if (next === "columns" && browse.selectedId) {
      const start = browse.anchorId ? findNode(root, browse.anchorId) ?? root : root;
      const path = findPath(start, browse.selectedId);
      if (path && path.length > 1) {
        setBrowse((current) => ({ ...current, columnPath: path.slice(1).map((node) => node.id) }));
      }
    }
    setView(next);
  }

  function toggleSort(key: SortKey) {
    if (sortKey === key) {
      setSortDir((dir) => (dir === "asc" ? "desc" : "asc"));
      return;
    }
    setSortKey(key);
    setSortDir(key === "size" || key === "modified" ? "desc" : "asc");
  }

  function crumbs(): FsNode[] {
    if (!root) return [];
    const anchorPath = browse.anchorId ? findPath(root, browse.anchorId) ?? [root] : [root];
    if (view === "columns" && !searching) {
      const extra: FsNode[] = [];
      for (const id of browse.columnPath) {
        const node = findNode(root, id);
        if (!node) continue;
        if (anchorPath.some((item) => item.id === node.id) || extra.some((item) => item.id === node.id)) continue;
        extra.push(node);
      }
      return [...anchorPath, ...extra];
    }
    if (browse.selectedId) {
      const full = findPath(root, browse.selectedId);
      if (full) return full;
    }
    return anchorPath;
  }

  function clickCrumb(node: FsNode) {
    if (!root) return;
    if (node.id === root.id) {
      openAnchor(null);
      return;
    }
    if (node.nodeKind === "folder") {
      openAnchor(node.id);
      return;
    }
    const path = findPath(root, node.id);
    const parent = path && path.length >= 2 ? path[path.length - 2] : null;
    commit(
      {
        anchorId: parent && parent.id !== root.id ? parent.id : null,
        columnPath: [],
        selectedId: node.id,
      },
      true,
    );
    setQuery("");
  }

  function onBrowserKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    const target = event.target as HTMLElement | null;
    if (target?.closest("input, textarea, select")) return;
    if (!root || !anchor) return;
    if (event.key === "Backspace") {
      event.preventDefault();
      goBack();
      return;
    }
    if (event.key === "Enter" && selected?.nodeKind === "folder") {
      event.preventDefault();
      openNode(selected);
      return;
    }
    if (view === "columns" && !searching) {
      onColumnKey(event);
      return;
    }
    if (view === "list" && !searching) {
      onListKey(event);
      return;
    }
    const items = searching ? results : sortedChildren;
    moveFlat(event, items);
  }

  function moveFlat(event: ReactKeyboardEvent, items: FsNode[]) {
    if (!items.length) return;
    if (!["ArrowDown", "ArrowUp", "ArrowLeft", "ArrowRight"].includes(event.key)) return;
    event.preventDefault();
    const current = items.findIndex((node) => node.id === browse.selectedId);
    const delta = event.key === "ArrowDown" || event.key === "ArrowRight" ? 1 : -1;
    const start = current < 0 ? 0 : current + delta;
    const next = items[Math.min(items.length - 1, Math.max(0, start))];
    if (next) setBrowse((currentBrowse) => ({ ...currentBrowse, selectedId: next.id }));
  }

  function onListKey(event: ReactKeyboardEvent) {
    if (!["ArrowDown", "ArrowUp", "ArrowLeft", "ArrowRight"].includes(event.key)) return;
    if (!rows.length) return;
    event.preventDefault();
    const index = rows.findIndex((row) => row.node.id === browse.selectedId);
    const row = rows[index] ?? rows[0];
    if (!row) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      const delta = event.key === "ArrowDown" ? 1 : -1;
      const next = rows[Math.min(rows.length - 1, Math.max(0, (index < 0 ? 0 : index) + delta))];
      if (next) setBrowse((current) => ({ ...current, selectedId: next.node.id }));
      return;
    }
    if (event.key === "ArrowRight" && row.node.nodeKind === "folder") {
      if (!openIds.has(row.node.id)) {
        setOpenIds((current) => new Set(current).add(row.node.id));
        return;
      }
      const next = rows[index + 1];
      if (next) setBrowse((current) => ({ ...current, selectedId: next.node.id }));
      return;
    }
    if (event.key === "ArrowLeft") {
      if (row.node.nodeKind === "folder" && openIds.has(row.node.id)) {
        setOpenIds((current) => {
          const copy = new Set(current);
          copy.delete(row.node.id);
          return copy;
        });
        return;
      }
      if (row.parentId) setBrowse((current) => ({ ...current, selectedId: row.parentId }));
    }
  }

  function onColumnKey(event: ReactKeyboardEvent) {
    if (!anchor) return;
    if (!["ArrowDown", "ArrowUp", "ArrowLeft", "ArrowRight"].includes(event.key)) return;
    event.preventDefault();
    const cols = columnModel(anchor, browse.columnPath, sortKey, sortDir);
    let active = 0;
    for (let index = cols.length - 1; index >= 0; index -= 1) {
      if (cols[index].selectedId) {
        active = index;
        break;
      }
    }
    const column = cols[active];
    if (!column) return;
    const index = column.nodes.findIndex((node) => node.id === column.selectedId);
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      const delta = event.key === "ArrowDown" ? 1 : -1;
      const start = index < 0 ? 0 : index + delta;
      const next = column.nodes[Math.min(column.nodes.length - 1, Math.max(0, start))];
      if (next) {
        setBrowse((current) => ({
          ...current,
          columnPath: [...current.columnPath.slice(0, active), next.id],
          selectedId: next.id,
        }));
      }
      return;
    }
    if (event.key === "ArrowRight") {
      const node = column.nodes[index] ?? column.nodes[0];
      if (!node || node.nodeKind !== "folder" || node.children.length === 0) return;
      const first = sortNodes(node.children, sortKey, sortDir)[0];
      setBrowse((current) => ({
        ...current,
        columnPath: [...current.columnPath.slice(0, active), node.id, first.id],
        selectedId: first.id,
      }));
      return;
    }
    if (browse.columnPath.length === 0) return;
    const nextPath = browse.columnPath.slice(0, -1);
    setBrowse((current) => ({
      ...current,
      columnPath: nextPath,
      selectedId: nextPath[nextPath.length - 1] ?? null,
    }));
  }

  const trail = crumbs();
  const title = searching ? "Search" : anchor?.name ?? "Folio";
  const counted = (() => {
    if (searching) return results;
    if (!anchor) return [];
    if (view === "columns") {
      const columns = columnModel(anchor, browse.columnPath, sortKey, sortDir);
      return columns[columns.length - 1]?.nodes ?? anchor.children;
    }
    return anchor.children;
  })();
  const stats = folderStats(counted);
  const preset = presetIdFor(source);
  const resolved: ResolvedMode | null = good?.mode ?? null;

  const fileMenu: MenuEntry[] = [
    ...PRESETS.map((item) => ({
      kind: "item" as const,
      id: item.id,
      label: item.label,
      active: preset === item.id,
      onSelect: () => choosePreset(item.id),
    })),
    { kind: "rule", id: "format-rule" },
    { kind: "item", id: "format", label: "Format JSON", onSelect: formatSource },
  ];
  const viewMenu: MenuEntry[] = [
    { kind: "item", id: "icon", label: "Icons", active: view === "icon", onSelect: () => changeView("icon") },
    { kind: "item", id: "list", label: "List", active: view === "list", onSelect: () => changeView("list") },
    { kind: "item", id: "columns", label: "Columns", active: view === "columns", onSelect: () => changeView("columns") },
    { kind: "rule", id: "json-rule" },
    { kind: "item", id: "json", label: "Show JSON", active: showJson, onSelect: () => setShowJson((value) => !value) },
  ];

  return (
    <div className="flex h-dvh flex-col">
      <header className="relative z-30 flex h-11 shrink-0 items-center gap-1 bg-menubar px-2 text-menubar-fg md:px-3">
        <h1 className="mr-1 flex items-center gap-2 px-1 text-sm font-semibold tracking-tight">
          <FolderMark />
          Folio
        </h1>
        <Menu label="File" items={fileMenu} />
        <Menu label="View" items={viewMenu} />
        <div className="ml-auto pr-1">
          <Clock />
        </div>
      </header>

      <div className="min-h-0 flex-1 p-2 md:p-3">
        <section className="folio-window flex h-full min-h-0 flex-col overflow-hidden rounded-window shadow-window">
          <div className="relative flex h-11 shrink-0 items-center bg-chrome px-3">
            <div className="flex items-center gap-2" aria-hidden="true">
              <span className="size-3 rounded-full bg-close" />
              <span className="size-3 rounded-full bg-minimize" />
              <span className="size-3 rounded-full bg-zoom" />
            </div>
            <h2 className="pointer-events-none absolute inset-x-16 truncate text-center font-medium">{title}</h2>
          </div>

          <div className="flex shrink-0 items-center gap-2 border-b border-line bg-chrome px-2 py-1.5">
            <button type="button" className="folio-hit grid size-11 place-items-center rounded-chip text-ink disabled:opacity-35" aria-label="Back" disabled={back.length === 0} onClick={goBack}>
              <ChevronLeft className="size-5" />
            </button>
            <button type="button" className="folio-hit grid size-11 place-items-center rounded-chip text-ink disabled:opacity-35" aria-label="Forward" disabled={fwd.length === 0} onClick={goForward}>
              <ChevronRight className="size-5" />
            </button>
            <label className="relative ml-1 hidden min-w-0 flex-1 sm:block md:max-w-xs">
              <span className="sr-only">Search</span>
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-subtle" />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Escape") {
                    setQuery("");
                    event.currentTarget.blur();
                  }
                }}
                placeholder="Search"
                className="folio-hit h-11 w-full rounded-full border border-line-strong bg-content pr-10 pl-9 text-ink outline-none placeholder:text-subtle"
              />
              {query ? (
                <button type="button" className="absolute top-1/2 right-1 grid size-9 -translate-y-1/2 place-items-center rounded-full text-muted" aria-label="Clear search" onClick={() => setQuery("")}>
                  <X className="size-4" />
                </button>
              ) : null}
            </label>
            <div className="ml-auto flex items-center gap-1">
              <div className="flex rounded-control bg-sidebar p-0.5" role="group" aria-label="View">
                <ViewButton label="Icons" active={view === "icon"} onClick={() => changeView("icon")}>
                  <LayoutGrid className="size-4" />
                </ViewButton>
                <ViewButton label="List" active={view === "list"} onClick={() => changeView("list")}>
                  <List className="size-4" />
                </ViewButton>
                <ViewButton label="Columns" active={view === "columns"} onClick={() => changeView("columns")}>
                  <Columns3 className="size-4" />
                </ViewButton>
              </div>
              <button
                type="button"
                className={cx("folio-hit h-11 rounded-chip px-3 font-medium", showJson ? "bg-selection text-selection-fg" : "text-ink hover:bg-hover")}
                aria-pressed={showJson}
                onClick={() => setShowJson((value) => !value)}
              >
                JSON
              </button>
            </div>
          </div>

          <div className="flex h-11 shrink-0 items-center gap-1 overflow-x-auto border-b border-line bg-content px-3 sm:hidden">
            <Search className="size-4 shrink-0 text-subtle" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search"
              aria-label="Search"
              className="h-11 min-w-0 flex-1 bg-transparent outline-none placeholder:text-subtle"
            />
          </div>

          <div className="flex h-11 shrink-0 items-center gap-1 overflow-hidden border-b border-line bg-content px-2">
            {searching ? (
              <p className="truncate px-2 text-muted">Search in {anchor?.name ?? "JSON"}</p>
            ) : (
              trail.map((node, index) => (
                <span key={node.id} className="flex min-w-0 items-center gap-1">
                  {index > 0 ? <ChevronRight className="size-3.5 shrink-0 text-subtle" /> : null}
                  <button type="button" className="folio-hit truncate rounded-chip px-1.5 py-1 hover:bg-hover" onClick={() => clickCrumb(node)}>
                    {node.name}
                  </button>
                </span>
              ))
            )}
          </div>

          <div className="flex min-h-0 flex-1">
            {showJson ? (
              <JsonPane
                source={source}
                preset={preset}
                readMode={readMode}
                resolved={resolved}
                error={error}
                stale={Boolean(error && good)}
                selected={selected}
                onSource={setSource}
                onMode={setReadMode}
                onPreset={(id) => {
                  if (id === "custom") return;
                  choosePreset(id);
                }}
                onFormat={formatSource}
              />
            ) : null}

            <div className={cx("min-h-0 min-w-0 flex-1 flex-col", showJson ? "hidden md:flex" : "flex")}>
              {root ? (
                <div className="flex gap-1 overflow-x-auto border-b border-line px-2 py-1 md:hidden">
                  <Chip label={root.name} active={browse.anchorId === null} onClick={() => openAnchor(null)} />
                  {(favorites.length ? favorites : places).map((node) => (
                    <Chip key={node.id} label={node.name} active={browse.anchorId === node.id} onClick={() => openAnchor(node.id)} />
                  ))}
                </div>
              ) : null}
              <div className="flex min-h-0 flex-1">
                <aside className="sidebar folio-scroll hidden shrink-0 flex-col overflow-y-auto border-r border-line bg-sidebar px-2 py-2 md:flex">
                  {favorites.length > 0 ? (
                    <SideGroup label="Favorites">
                      {favorites.map((node) => (
                        <SideButton key={node.id} node={node} active={browse.anchorId === node.id} onOpen={() => openAnchor(node.id)} />
                      ))}
                    </SideGroup>
                  ) : null}
                  {places.length > 0 ? (
                    <SideGroup label={favorites.length ? "Places" : "Folders"}>
                      {places.map((node) => (
                        <SideButton key={node.id} node={node} active={browse.anchorId === node.id} onOpen={() => openAnchor(node.id)} />
                      ))}
                    </SideGroup>
                  ) : null}
                  {root ? (
                    <SideGroup label="Locations">
                      <SideButton node={root} active={browse.anchorId === null} onOpen={() => openAnchor(null)} />
                    </SideGroup>
                  ) : null}
                </aside>

                <div
                  className="flex min-h-0 min-w-0 flex-1 flex-col outline-none"
                  tabIndex={0}
                  onKeyDown={onBrowserKeyDown}
                >
                  {!root || !anchor ? (
                    <Empty message="Fix the JSON to render folders." />
                  ) : searching ? (
                    <SearchResults
                      nodes={results}
                      root={root}
                      query={query}
                      selectedId={browse.selectedId}
                      onSelect={(node) => setBrowse((current) => ({ ...current, selectedId: node.id }))}
                      onOpen={openNode}
                    />
                  ) : view === "icon" ? (
                    <IconView nodes={sortedChildren} selectedId={browse.selectedId} onOpen={openNode} onSelect={(node) => setBrowse((current) => ({ ...current, selectedId: node.id }))} />
                  ) : view === "list" ? (
                    <ListView
                      rows={rows}
                      selectedId={browse.selectedId}
                      openIds={openIds}
                      sortKey={sortKey}
                      sortDir={sortDir}
                      onSort={toggleSort}
                      onSelect={(node) => setBrowse((current) => ({ ...current, selectedId: node.id }))}
                      onOpen={openNode}
                      onToggle={(id) =>
                        setOpenIds((current) => {
                          const copy = new Set(current);
                          if (copy.has(id)) copy.delete(id);
                          else copy.add(id);
                          return copy;
                        })
                      }
                    />
                  ) : (
                    <ColumnView
                      anchor={anchor}
                      columnPath={browse.columnPath}
                      sortKey={sortKey}
                      sortDir={sortDir}
                      onPick={(index, node) =>
                        setBrowse((current) => ({
                          ...current,
                          columnPath: [...current.columnPath.slice(0, index), node.id],
                          selectedId: node.id,
                        }))
                      }
                    />
                  )}
                  {selected && view !== "columns" ? <PreviewStrip node={selected} /> : null}
                </div>
              </div>
            </div>
          </div>

          <footer className="flex h-9 shrink-0 items-center justify-between gap-3 border-t border-line bg-chrome px-3 text-xs text-muted">
            <p className={cx("min-w-0 truncate", error && "text-danger")} title={error ?? undefined}>
              {error
                ? error
                : `${stats.count} ${stats.count === 1 ? "item" : "items"}${stats.bytesKnown ? ` · ${formatSize(stats.bytes)}` : ""}`}
            </p>
            <p className="hidden min-w-0 truncate sm:block">{selected ? selected.rule : resolved ? modeHint(resolved) : ""}</p>
          </footer>
        </section>
      </div>
    </div>
  );
}

function columnModel(anchor: FsNode, columnPath: string[], sortKey: SortKey, sortDir: SortDir) {
  const columns: { nodes: FsNode[]; selectedId: string | null }[] = [];
  let nodes = sortNodes(anchor.children, sortKey, sortDir);
  for (let index = 0; index <= columnPath.length; index += 1) {
    const selectedId = columnPath[index] ?? null;
    columns.push({ nodes, selectedId });
    if (!selectedId) break;
    const node = nodes.find((item) => item.id === selectedId);
    if (!node || node.nodeKind !== "folder") break;
    nodes = sortNodes(node.children, sortKey, sortDir);
  }
  return columns;
}

function Menu({ label, items }: { label: string; items: MenuEntry[] }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (!ref.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        className="folio-hit rounded-chip px-2.5 py-1.5 text-menubar-fg hover:bg-menubar-hover"
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => setOpen((value) => !value)}
      >
        {label}
      </button>
      {open ? (
        <div role="menu" className="absolute left-0 top-full z-20 mt-1 w-56 rounded-control border border-line bg-content p-1 text-ink shadow-menu">
          {items.map((item) =>
            item.kind === "rule" ? (
              <div key={item.id} className="my-1 h-px bg-line" />
            ) : (
              <button
                key={item.id}
                type="button"
                role="menuitemcheckbox"
                aria-checked={Boolean(item.active)}
                className="flex min-h-11 w-full items-center gap-2 rounded-chip px-2 text-left hover:bg-hover"
                onClick={() => {
                  item.onSelect();
                  setOpen(false);
                }}
              >
                <Check className={cx("size-4 shrink-0 text-selection", !item.active && "opacity-0")} aria-hidden />
                {item.label}
              </button>
            ),
          )}
        </div>
      ) : null}
    </div>
  );
}

function Clock() {
  const [parts, setParts] = useState<{ day: string; time: string } | null>(null);
  useEffect(() => {
    const tick = () => {
      const now = new Date();
      setParts({
        day: now.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" }),
        time: now.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" }),
      });
    };
    tick();
    const id = window.setInterval(tick, 30000);
    return () => window.clearInterval(id);
  }, []);
  return (
    <p className="text-menubar-fg">
      <span className="mr-2 hidden sm:inline">{parts?.day}</span>
      <span className="tabular-nums">{parts?.time ?? ""}</span>
    </p>
  );
}

function FolderMark() {
  return (
    <svg width="16" height="13" viewBox="0 0 64 52" aria-hidden="true">
      <path fill="var(--color-folder)" d="M3 18h58l-5 26H8z" />
      <path fill="var(--color-folder-deep)" d="M8 8h16l6 8h26v6H6z" />
    </svg>
  );
}

function ViewButton({
  label,
  active,
  onClick,
  children,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={active}
      onClick={onClick}
      className={cx("folio-hit grid size-10 place-items-center rounded-chip", active ? "bg-content text-ink shadow-menu" : "text-muted")}
    >
      {children}
    </button>
  );
}

function Chip({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cx(
        "h-11 shrink-0 rounded-full px-3",
        active ? "bg-selection text-selection-fg" : "bg-sidebar text-ink",
      )}
    >
      {label}
    </button>
  );
}

function SideGroup({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="mb-2">
      <p className="px-2 pt-2 pb-1 text-xs font-medium text-muted">{label}</p>
      {children}
    </div>
  );
}

function SideButton({ node, active, onOpen }: { node: FsNode; active: boolean; onOpen: () => void }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className={cx(
        "flex min-h-11 w-full items-center gap-2 rounded-chip px-2 text-left",
        active ? "bg-selection text-selection-fg" : "hover:bg-hover",
      )}
    >
      <span className="grid w-5 shrink-0 place-items-center">
        <FsIcon node={node} size={18} selected={active} />
      </span>
      <span className="truncate">{node.name}</span>
    </button>
  );
}

function Empty({ message }: { message: string }) {
  return <div className="grid h-full place-items-center px-6 text-center text-muted">{message}</div>;
}

function IconView({
  nodes,
  selectedId,
  onSelect,
  onOpen,
}: {
  nodes: FsNode[];
  selectedId: string | null;
  onSelect: (node: FsNode) => void;
  onOpen: (node: FsNode) => void;
}) {
  const last = useRef<{ id: string; at: number } | null>(null);
  if (nodes.length === 0) return <Empty message="This folder is empty." />;
  return (
    <div className="folio-scroll min-h-0 flex-1 overflow-auto">
      <div className="icon-grid">
        {nodes.map((node) => {
          const selected = node.id === selectedId;
          return (
            <button
              key={node.id}
              type="button"
              data-node={node.id}
              title={node.name}
              onClick={() => {
                const now = Date.now();
                if (last.current?.id === node.id && now - last.current.at < 500) {
                  last.current = null;
                  onOpen(node);
                  return;
                }
                last.current = { id: node.id, at: now };
                onSelect(node);
              }}
              onDoubleClick={() => onOpen(node)}
              className="flex flex-col items-center gap-1 rounded-chip px-1 py-2 hover:bg-hover"
            >
              <FsIcon node={node} size={56} />
              <span
                className={cx(
                  "line-clamp-2 w-full rounded-chip px-1.5 py-0.5 text-center break-words",
                  selected && "bg-selection text-selection-fg",
                )}
              >
                {node.name}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function ListView({
  rows,
  selectedId,
  openIds,
  sortKey,
  sortDir,
  onSort,
  onSelect,
  onOpen,
  onToggle,
}: {
  rows: ListRow[];
  selectedId: string | null;
  openIds: Set<string>;
  sortKey: SortKey;
  sortDir: SortDir;
  onSort: (key: SortKey) => void;
  onSelect: (node: FsNode) => void;
  onOpen: (node: FsNode) => void;
  onToggle: (id: string) => void;
}) {
  const last = useRef<{ id: string; at: number } | null>(null);
  return (
    <div className="folio-scroll min-h-0 flex-1 overflow-auto">
      <div className="list-grid sticky top-0 z-10 h-11 border-b border-line bg-content px-2 text-xs font-medium text-muted">
        <SortHeader label="Name" sortKey="name" active={sortKey} dir={sortDir} onSort={onSort} />
        <SortHeader label="Kind" sortKey="kind" active={sortKey} dir={sortDir} onSort={onSort} className="list-hide-sm" />
        <SortHeader label="Size" sortKey="size" active={sortKey} dir={sortDir} onSort={onSort} />
        <SortHeader label="Modified" sortKey="modified" active={sortKey} dir={sortDir} onSort={onSort} className="list-hide-sm" />
      </div>
      {rows.length === 0 ? <Empty message="This folder is empty." /> : null}
      {rows.map((row) => {
        const selected = row.node.id === selectedId;
        const open = openIds.has(row.node.id);
        return (
          <div
            key={row.node.id}
            data-node={row.node.id}
            role="treeitem"
            aria-selected={selected}
            aria-expanded={row.node.nodeKind === "folder" ? open : undefined}
            className={cx(
              "list-grid min-h-11 w-full px-2 text-left",
              selected ? "bg-selection text-selection-fg" : "hover:bg-hover",
            )}
            style={{ ["--depth" as string]: row.depth }}
          >
            <div className="row-indent flex min-w-0 items-center">
              {row.node.nodeKind === "folder" ? (
                <button
                  type="button"
                  className="grid size-8 shrink-0 place-items-center"
                  aria-label={open ? `Collapse ${row.node.name}` : `Expand ${row.node.name}`}
                  onClick={() => onToggle(row.node.id)}
                >
                  <ChevronRight className={cx("size-3.5 folio-motion", open && "rotate-90")} />
                </button>
              ) : (
                <span className="size-8 shrink-0" />
              )}
              <button
                type="button"
                className="flex min-w-0 flex-1 items-center gap-2 py-2 text-left"
                onClick={() => {
                  const now = Date.now();
                  if (last.current?.id === row.node.id && now - last.current.at < 500) {
                    last.current = null;
                    onOpen(row.node);
                    return;
                  }
                  last.current = { id: row.node.id, at: now };
                  onSelect(row.node);
                }}
                onDoubleClick={() => onOpen(row.node)}
              >
                <span className="grid w-5 shrink-0 place-items-center">
                  <FsIcon node={row.node} size={18} selected={selected} />
                </span>
                <span className="truncate">{row.node.name}</span>
              </button>
            </div>
            <span className="list-hide-sm truncate text-xs">{row.node.kindLabel}</span>
            <span className="truncate text-xs tabular-nums">{row.node.sizeKnown ? formatSize(row.node.size) : "—"}</span>
            <span className="list-hide-sm truncate text-xs tabular-nums">{formatDate(row.node.modified)}</span>
          </div>
        );
      })}
    </div>
  );
}

function SortHeader({
  label,
  sortKey,
  active,
  dir,
  onSort,
  className,
}: {
  label: string;
  sortKey: SortKey;
  active: SortKey;
  dir: SortDir;
  onSort: (key: SortKey) => void;
  className?: string;
}) {
  const on = active === sortKey;
  return (
    <button type="button" className={cx("flex h-11 items-center gap-1 text-left", className)} onClick={() => onSort(sortKey)}>
      {label}
      <span className={cx("text-xs", !on && "opacity-0")} aria-hidden>
        {on && dir === "desc" ? "↓" : "↑"}
      </span>
    </button>
  );
}

function ColumnView({
  anchor,
  columnPath,
  sortKey,
  sortDir,
  onPick,
}: {
  anchor: FsNode;
  columnPath: string[];
  sortKey: SortKey;
  sortDir: SortDir;
  onPick: (index: number, node: FsNode) => void;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const columns = columnModel(anchor, columnPath, sortKey, sortDir);
  const lastId = columnPath[columnPath.length - 1];
  const selected = lastId ? findInColumns(columns, lastId) : null;
  const fileSelected = selected?.nodeKind === "file";
  const key = columnPath.join("|");

  useEffect(() => {
    const last = scroller.current?.querySelector("[data-last-col]");
    last?.scrollIntoView({ inline: "end", block: "nearest" });
  }, [key, fileSelected]);

  return (
    <div ref={scroller} className="col-scroll folio-scroll flex min-h-0 flex-1 overflow-x-auto">
      {columns.map((column, index) => (
        <div
          key={index}
          data-last-col={!fileSelected && index === columns.length - 1 ? "true" : undefined}
          className="col folio-scroll h-full overflow-y-auto border-r border-line"
          role="listbox"
          aria-label={`Column ${index + 1}`}
        >
          {column.nodes.length === 0 ? <p className="px-3 py-4 text-xs text-muted">Empty</p> : null}
          {column.nodes.map((node) => {
            const active = node.id === column.selectedId;
            return (
              <button
                key={node.id}
                type="button"
                role="option"
                aria-selected={active}
                data-node={node.id}
                onClick={() => onPick(index, node)}
                className={cx(
                  "flex min-h-11 w-full items-center gap-2 px-2 text-left",
                  active ? "bg-selection text-selection-fg" : "hover:bg-hover",
                )}
              >
                <span className="grid w-5 shrink-0 place-items-center">
                  <FsIcon node={node} size={18} selected={active} />
                </span>
                <span className="min-w-0 flex-1 truncate">{node.name}</span>
                {node.nodeKind === "folder" ? <ChevronRight className="size-3.5 shrink-0 opacity-70" /> : null}
              </button>
            );
          })}
        </div>
      ))}
      {selected?.nodeKind === "file" ? (
        <div data-last-col="true" className="preview-col folio-scroll h-full overflow-y-auto bg-content">
          <PreviewColumn node={selected} />
        </div>
      ) : null}
    </div>
  );
}

function findInColumns(columns: { nodes: FsNode[] }[], id: string): FsNode | null {
  for (const column of columns) {
    const found = column.nodes.find((node) => node.id === id);
    if (found) return found;
  }
  return null;
}

function SearchResults({
  nodes,
  root,
  query,
  selectedId,
  onSelect,
  onOpen,
}: {
  nodes: FsNode[];
  root: FsNode;
  query: string;
  selectedId: string | null;
  onSelect: (node: FsNode) => void;
  onOpen: (node: FsNode) => void;
}) {
  if (nodes.length === 0) return <Empty message={`No items named “${query.trim()}”.`} />;
  return (
    <div className="folio-scroll min-h-0 flex-1 overflow-auto py-1">
      {nodes.map((node) => {
        const path = findPath(root, node.id);
        const where = path ? path.slice(0, -1).map((item) => item.name).join(" / ") : "";
        const selected = node.id === selectedId;
        return (
          <button
            key={node.id}
            type="button"
            data-node={node.id}
            onClick={() => onSelect(node)}
            onDoubleClick={() => onOpen(node)}
            className={cx(
              "flex min-h-11 w-full items-center gap-2 px-3 text-left",
              selected ? "bg-selection text-selection-fg" : "hover:bg-hover",
            )}
          >
            <span className="grid w-5 shrink-0 place-items-center">
              <FsIcon node={node} size={18} selected={selected} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate">{node.name}</span>
              <span className={cx("block truncate text-xs", selected ? "text-selection-fg" : "text-muted")}>{where}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

function PreviewStrip({ node }: { node: FsNode }) {
  return (
    <div className="flex max-h-52 shrink-0 gap-3 overflow-auto border-t border-line bg-json px-3 py-3">
      <FsIcon node={node} size={48} />
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium">{node.name}</p>
        <MetaLine node={node} />
        {node.preview ? (
          <pre className="mt-2 max-h-24 overflow-auto font-mono text-xs whitespace-pre-wrap">{node.preview}</pre>
        ) : node.nodeKind === "file" ? (
          <p className="mt-2 text-xs text-subtle">No preview stored in the JSON.</p>
        ) : null}
      </div>
    </div>
  );
}

function PreviewColumn({ node }: { node: FsNode }) {
  return (
    <div className="px-4 py-5">
      <div className="mb-3 flex justify-center">
        <FsIcon node={node} size={72} />
      </div>
      <p className="text-center font-medium text-balance">{node.name}</p>
      <MetaLine node={node} />
      {node.meta.length > 0 ? (
        <dl className="mt-3 space-y-1">
          {node.meta.map((field) => (
            <div key={field.key} className="flex gap-2 text-xs">
              <dt className="text-muted">{field.key}</dt>
              <dd className="min-w-0 truncate">{field.value}</dd>
            </div>
          ))}
        </dl>
      ) : null}
      {node.preview ? (
        <pre className="mt-3 max-h-64 overflow-auto font-mono text-xs whitespace-pre-wrap">{node.preview}</pre>
      ) : (
        <p className="mt-3 text-xs text-subtle">No preview stored in the JSON.</p>
      )}
    </div>
  );
}

function MetaLine({ node }: { node: FsNode }) {
  return (
    <div className="mt-1 space-y-0.5 text-xs text-muted">
      <p>
        {node.kindLabel}
        {node.sizeKnown ? ` · ${formatSize(node.size)}` : ""}
        {node.modified ? ` · ${formatDate(node.modified)}` : ""}
      </p>
      <p>{node.rule}</p>
      <p className="font-mono break-all text-ink">{node.jsonPath}</p>
    </div>
  );
}

function JsonPane({
  source,
  preset,
  readMode,
  resolved,
  error,
  stale,
  selected,
  onSource,
  onMode,
  onPreset,
  onFormat,
}: {
  source: string;
  preset: PresetId | "custom";
  readMode: ReadMode;
  resolved: ResolvedMode | null;
  error: string | null;
  stale: boolean;
  selected: FsNode | null;
  onSource: (value: string) => void;
  onMode: (mode: ReadMode) => void;
  onPreset: (id: PresetId | "custom") => void;
  onFormat: () => void;
}) {
  const blurb = PRESETS.find((item) => item.id === preset)?.blurb;
  return (
    <aside className={cx("json-pane min-h-0 flex-col border-line bg-json", "flex max-md:flex-1 md:shrink-0 md:border-r")}>
      <div className="shrink-0 space-y-2 border-b border-line px-3 py-3">
        <div className="flex items-center justify-between gap-2">
          <p className="font-medium">source.json</p>
          <span className="flex items-center gap-1.5 text-xs text-muted">
            <span className={cx("size-2 rounded-full", error ? "bg-danger" : "bg-ok")} aria-hidden />
            {error ? "Invalid" : resolved === "tree" ? "File tree" : "Every key"}
          </span>
        </div>
        <label className="block">
          <span className="sr-only">Example</span>
          <select
            value={preset}
            onChange={(event) => onPreset(event.target.value as PresetId | "custom")}
            className="folio-hit h-11 w-full rounded-control border border-line-strong bg-content px-2 text-ink"
          >
            {PRESETS.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
            <option value="custom">Custom JSON</option>
          </select>
        </label>
        <div className="flex gap-1">
          {(
            [
              ["auto", "Auto"],
              ["tree", "Tree"],
              ["keys", "Keys"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              aria-pressed={readMode === id}
              onClick={() => onMode(id)}
              className={cx(
                "folio-hit h-9 flex-1 rounded-chip",
                readMode === id ? "bg-content font-medium text-ink shadow-menu" : "text-muted",
              )}
            >
              {label}
            </button>
          ))}
          <button type="button" className="folio-hit h-9 rounded-chip px-3 text-ink hover:bg-hover" onClick={onFormat}>
            Format
          </button>
        </div>
        <p className="text-xs text-pretty text-muted">
          {blurb ??
            (resolved === "keys"
              ? "Objects and arrays become folders. Every other value becomes a file."
              : "A children array is a folder. type file is a file. content is the preview.")}
        </p>
      </div>
      {error ? (
        <p role="alert" className="shrink-0 border-b border-line px-3 py-2 text-xs text-danger">
          {error}
          {stale ? " Showing the last valid tree." : ""}
        </p>
      ) : null}
      <textarea
        value={source}
        onChange={(event) => onSource(event.target.value)}
        spellCheck={false}
        autoCapitalize="off"
        autoCorrect="off"
        aria-label="JSON source"
        className="min-h-0 w-full flex-1 resize-none bg-transparent p-3 font-mono text-xs leading-5 text-ink outline-none"
      />
      <div className="shrink-0 border-t border-line px-3 py-2">
        {selected ? (
          <>
            <p className="truncate font-medium">{selected.name}</p>
            <p className="text-xs text-muted">{selected.rule}</p>
            <p className="font-mono text-xs break-all">{selected.jsonPath}</p>
          </>
        ) : (
          <p className="text-xs text-muted">Select a folder or file to see which JSON produced it.</p>
        )}
      </div>
    </aside>
  );
}
