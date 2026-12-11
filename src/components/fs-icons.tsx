import type { FsNode } from "@/lib/fs";

type IconProps = {
  node: Pick<FsNode, "name" | "nodeKind" | "kindLabel" | "extension" | "valueType">;
  size: number;
  selected?: boolean;
};

export function FsIcon({ node, size, selected = false }: IconProps) {
  if (node.kindLabel === "Volume") return <VolumeIcon size={size} selected={selected} />;
  if (node.kindLabel === "Application" || node.extension === "app") {
    return <AppIcon name={node.name} size={size} selected={selected} />;
  }
  if (node.nodeKind === "folder") return <FolderIcon size={size} selected={selected} />;
  return <DocIcon node={node} size={size} selected={selected} />;
}

function FolderIcon({ size, selected }: { size: number; selected: boolean }) {
  const back = selected ? "var(--color-selection-fg)" : "var(--color-folder-deep)";
  const front = selected ? "var(--color-selection-fg)" : "var(--color-folder)";
  return (
    <svg width={size} height={Math.round(size * 0.82)} viewBox="0 0 64 52" aria-hidden="true">
      <path
        fill={back}
        d="M6.5 8.5h14.2c1.1 0 2.1.5 2.8 1.3l2.2 2.6c.5.6 1.2.9 2 .9H57c3 0 5.2 2.6 4.8 5.5L57.2 44.2A6 6 0 0 1 51.3 49H11.2a6 6 0 0 1-5.9-4.9L2.2 16.4C1.6 13.2 4 8.5 6.5 8.5z"
        opacity={selected ? 0.55 : 1}
      />
      <path
        fill={front}
        d="M3.2 18.5h57.6c1.5 0 2.6 1.4 2.2 2.9l-4.6 21.2A6 6 0 0 1 52.6 48H10.4a6 6 0 0 1-5.8-4.6L1 21.3c-.4-1.5.7-2.8 2.2-2.8z"
      />
    </svg>
  );
}

function VolumeIcon({ size, selected }: { size: number; selected: boolean }) {
  const fill = selected ? "var(--color-selection-fg)" : "var(--color-ink)";
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <rect x="3" y="5" width="18" height="12" rx="2" fill="none" stroke={fill} strokeWidth="1.6" />
      <path d="M7 20h10" stroke={fill} strokeWidth="1.6" strokeLinecap="round" />
      <path d="M9 17v3M15 17v3" stroke={fill} strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

function DocIcon({
  node,
  size,
  selected,
}: {
  node: Pick<FsNode, "extension" | "valueType" | "kindLabel">;
  size: number;
  selected: boolean;
}) {
  const mark = docMark(node);
  const showMark = size >= 36 && mark.length > 0;
  const markFill = selected ? "var(--color-selection)" : "var(--color-selection)";
  return (
    <svg width={Math.round(size * 0.78)} height={size} viewBox="0 0 48 60" aria-hidden="true">
      <path
        d="M10 3h18.2L42 16.2V51a6 6 0 0 1-6 6H10a6 6 0 0 1-6-6V9a6 6 0 0 1 6-6z"
        fill="var(--color-doc)"
        stroke="var(--color-doc-edge)"
        strokeWidth="1.6"
      />
      <path d="M28 3.4V14a3 3 0 0 0 3 3h11.2" fill="var(--color-doc-fold)" />
      {showMark ? (
        <text
          x="24"
          y="44"
          textAnchor="middle"
          fontSize={mark.length > 3 ? 8 : 9}
          fontFamily="var(--font-sans)"
          fontWeight="600"
          fill={markFill}
        >
          {mark}
        </text>
      ) : null}
    </svg>
  );
}

function docMark(node: Pick<FsNode, "extension" | "valueType" | "kindLabel">): string {
  if (node.extension) return node.extension.slice(0, 4).toUpperCase();
  if (node.valueType === "number") return "#";
  if (node.valueType === "boolean") return "Y/N";
  if (node.valueType === "null") return "NULL";
  if (node.valueType === "string") return "TXT";
  return "";
}

function AppIcon({ name, size, selected }: { name: string; size: number; selected: boolean }) {
  const tile = selected ? "var(--color-selection-fg)" : "var(--color-selection)";
  const ink = selected ? "var(--color-selection)" : "var(--color-selection-fg)";
  const key = name.toLowerCase();
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <rect x="4" y="4" width="56" height="56" rx="14" fill={tile} />
      {key.includes("safari") ? (
        <g fill="none" stroke={ink} strokeWidth="2.4">
          <circle cx="32" cy="32" r="12" />
          <path d="M27 37.5 37 27" strokeLinecap="round" />
        </g>
      ) : key.includes("notes") ? (
        <g fill="none" stroke={ink} strokeWidth="2.2" strokeLinecap="round">
          <path d="M22 26h20M22 32h20M22 38h12" />
        </g>
      ) : key.includes("preview") ? (
        <g fill="none" stroke={ink} strokeWidth="2.4">
          <circle cx="32" cy="32" r="7" />
          <path d="M18 32c3.5-6 8-9 14-9s10.5 3 14 9c-3.5 6-8 9-14 9s-10.5-3-14-9z" />
        </g>
      ) : (
        <text
          x="32"
          y="41"
          textAnchor="middle"
          fontSize="26"
          fontFamily="var(--font-sans)"
          fontWeight="600"
          fill={ink}
        >
          {(name.replace(/\.app$/i, "").trim().charAt(0) || "A").toUpperCase()}
        </text>
      )}
    </svg>
  );
}
