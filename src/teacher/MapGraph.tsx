import {useCallback, useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent, type ReactNode} from 'react';
import {below, easierOf, mapWithOnly, stepsOf, tagsOf} from '../data/skills';
import {useStore} from '../data/store';
import type {AppData, MapNode, TechniqueTag} from '../data/types';

/** A tag's colour as a fill, from the theme's data colours. */
export function tagFill(color: TechniqueTag['color']) {
  if (color === 'gray') return 'var(--color-text-secondary)';
  if (color === 'yellow') return 'var(--color-data-categorical-orange)';
  return `var(--color-data-categorical-${color})`;
}

const W = 160;
const H = 56;
const GAP_X = 32;
const GAP_Y = 72;

type Placed = {node: MapNode; x: number; y: number; row: number};
type View = {x: number; y: number; k: number};

/** Rows: the destination, then the path, then easier concepts by how far down they sit. */
function layout(data: AppData) {
  const steps = stepsOf(data);
  const depth = new Map<string, number>();
  steps.forEach(s => depth.set(s.id, 0));
  const queue = [...steps];
  while (queue.length) {
    const n = queue.shift()!;
    for (const e of easierOf(data, n)) {
      if (depth.has(e.id)) continue;
      depth.set(e.id, depth.get(n.id)! + 1);
      queue.push(e);
    }
  }
  // Concepts nothing points to yet still show, on their own row at the bottom.
  const loose = data.map.nodes.filter(n => !depth.has(n.id) && !n.pos && n.id !== data.map.rootId);
  const deepest = Math.max(0, ...depth.values());
  loose.forEach(n => depth.set(n.id, deepest + 1));

  const rows: MapNode[][] = [];
  for (const n of [...steps, ...data.map.nodes.filter(n => !steps.includes(n) && depth.has(n.id))]) (rows[depth.get(n.id)!] ??= []).push(n);
  const placed = new Map<string, Placed>();
  const widest = Math.max(1, ...rows.map(r => r?.length ?? 0));
  const width = widest * (W + GAP_X) - GAP_X;
  rows.forEach((row, d) => {
    if (!row) return;
    if (d > 0) {
      // Sit each concept near the things above it, so lines stay short.
      const parentX = (n: MapNode) => {
        const xs = [...placed.values()].filter(p => p.node.easierIds.includes(n.id)).map(p => p.x);
        return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : width;
      };
      row.sort((a, b) => parentX(a) - parentX(b));
    }
    const rowWidth = row.length * (W + GAP_X) - GAP_X;
    row.forEach((n, i) => placed.set(n.id, {node: n, row: d, x: (width - rowWidth) / 2 + i * (W + GAP_X), y: (d + 1) * (H + GAP_Y)}));
  });
  // The final destination sits on top, in the middle.
  const root = data.map.nodes.find(n => n.id === data.map.rootId);
  if (root) placed.set(root.id, {node: root, row: -1, x: width / 2 - W / 2, y: 0});
  // Nodes the admin dropped somewhere stay where they were put.
  for (const n of data.map.nodes) if (n.pos && !placed.has(n.id)) placed.set(n.id, {node: n, row: -2, x: n.pos.x, y: n.pos.y});
  return {placed, width, height: (rows.length + 1) * (H + GAP_Y) - GAP_Y, steps};
}

function clip(text: string, max = 22) {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

const clamp = (k: number) => Math.min(2.5, Math.max(0.25, k));

/**
 * The map as a full-screen canvas, like a maps app: drag to move around,
 * pinch or use the zoom buttons to zoom. The tools sit on top as overlays.
 */
export function MapCanvas({
  onOpen,
  order,
  highlight,
  overlay,
  onAddAt,
  onAddUnder,
  only,
  learned,
}: {
  /** Leave out the add props for a read-only map (the student's). */
  onAddAt?: (pos: {x: number; y: number}) => void;
  onAddUnder?: (id: string) => void;
  /** Show only these nodes (plus the top). Links pass through hidden ones. */
  only?: Set<string>;
  /** Nodes to mark as learned. */
  learned?: Set<string>;
  onOpen: (id: string) => void;
  /** The course order to show (1, 2, 3...), when a course is toggled on. */
  order: string[] | null;
  highlight: Set<string> | null;
  overlay: (controls: {zoom: (by: number) => void; fit: () => void}) => ReactNode;
}) {
  const {data: full, update} = useStore();
  const data = only ? mapWithOnly(full, only) : full;
  const isEditable = onAddAt != null && onAddUnder != null;
  const {placed, width, height} = layout(data);
  const remove = (id: string) =>
    update(d => {
      d.map.nodes = d.map.nodes.filter(n => n.id !== id);
      for (const n of d.map.nodes) n.easierIds = n.easierIds.filter(e => e !== id);
    });
  const nodes = [...placed.values()];
  const svgRef = useRef<SVGSVGElement>(null);
  const [view, setView] = useState<View | null>(null);
  const [ghost, setGhost] = useState<{x: number; y: number} | null>(null);
  const drag = useRef<{id: number; x: number; y: number; moved: boolean} | null>(null);
  const pointers = useRef(new Map<number, {x: number; y: number}>());
  const pinch = useRef<number | null>(null);
  // Dragging from a node's + to another node links them: the one dropped on goes underneath.
  const link = useRef<{from: string; id: number; x: number; y: number; moved: boolean} | null>(null);
  const [linking, setLinking] = useState<{from: string; x: number; y: number; over: string | null} | null>(null);
  const nodeAt = (pt: {x: number; y: number}) => nodes.find(p => pt.x >= p.x && pt.x <= p.x + W && pt.y >= p.y && pt.y <= p.y + H)?.node.id ?? null;
  // Linking under is fine unless the target already sits above it, which would make a loop.
  const canLink = (from: string, to: string) => {
    if (from === to) return false;
    const f = data.map.nodes.find(n => n.id === from);
    const t = data.map.nodes.find(n => n.id === to);
    if (!f || !t || f.easierIds.includes(to)) return false;
    return !below(data, t).some(n => n.id === from);
  };

  const fit = useCallback(() => {
    const box = svgRef.current?.getBoundingClientRect();
    if (!box) return;
    // Leave room for the tool panels at the top and bottom.
    const top = box.width < 768 ? 120 : 80;
    const room = box.height - top - 90;
    // On a phone, stay readable and let them drag to see the rest.
    const k = clamp(Math.max(box.width < 768 ? 0.6 : 0, Math.min(1.1, (box.width - 48) / width, room / height)));
    setView({k, x: (box.width - width * k) / 2, y: top + (room - height * k) / 2});
  }, [width, height]);

  useEffect(() => {
    if (!view) fit();
  }, [view, fit]);

  const zoomAt = useCallback((by: number, cx?: number, cy?: number) => {
    const box = svgRef.current?.getBoundingClientRect();
    if (!box) return;
    setView(v => {
      if (!v) return v;
      const px = cx ?? box.width / 2;
      const py = cy ?? box.height / 2;
      const k = clamp(v.k * by);
      return {k, x: px - ((px - v.x) * k) / v.k, y: py - ((py - v.y) * k) / v.k};
    });
  }, []);

  // Pinch on a trackpad (ctrl + wheel) zooms; scrolling moves the map.
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const box = svg.getBoundingClientRect();
      if (e.ctrlKey) zoomAt(Math.exp(-e.deltaY / 100), e.clientX - box.left, e.clientY - box.top);
      else setView(v => (v ? {...v, x: v.x - e.deltaX, y: v.y - e.deltaY} : v));
    };
    svg.addEventListener('wheel', onWheel, {passive: false});
    return () => svg.removeEventListener('wheel', onWheel);
  }, [zoomAt]);

  const onDown = (e: ReactPointerEvent<SVGSVGElement>) => {
    pointers.current.set(e.pointerId, {x: e.clientX, y: e.clientY});
    if (pointers.current.size === 1) drag.current = {id: e.pointerId, x: e.clientX, y: e.clientY, moved: false};
    else pinch.current = null;
  };
  const onMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    const l = link.current;
    if (l && l.id === e.pointerId) {
      if (!l.moved && Math.hypot(e.clientX - l.x, e.clientY - l.y) < 5) return;
      l.moved = true;
      const pt = toMap(e.clientX, e.clientY);
      const over = nodeAt(pt);
      setLinking({from: l.from, ...pt, over: over && canLink(l.from, over) ? over : null});
      return;
    }
    const prev = pointers.current.get(e.pointerId);
    if (!prev) return;
    pointers.current.set(e.pointerId, {x: e.clientX, y: e.clientY});
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      const box = svgRef.current!.getBoundingClientRect();
      if (pinch.current) zoomAt(dist / pinch.current, (a.x + b.x) / 2 - box.left, (a.y + b.y) / 2 - box.top);
      pinch.current = dist;
      if (drag.current) drag.current.moved = true;
      return;
    }
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 5) return;
    if (!d.moved) svgRef.current?.setPointerCapture(e.pointerId);
    d.moved = true;
    setView(v => (v ? {...v, x: v.x + e.clientX - prev.x, y: v.y + e.clientY - prev.y} : v));
  };
  const onUp = (e: ReactPointerEvent<SVGSVGElement>) => {
    const l = link.current;
    if (l && l.id === e.pointerId) {
      link.current = null;
      setLinking(null);
      if (!l.moved) onAddUnder?.(l.from);
      else {
        const to = nodeAt(toMap(e.clientX, e.clientY));
        if (to && canLink(l.from, to))
          update(d => {
            d.map.nodes.find(n => n.id === l.from)?.easierIds.push(to);
          });
      }
      return;
    }
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) pinch.current = null;
  };
  // A click only opens a node if the map wasn't being dragged.
  const open = (fn: () => void) => () => {
    if (!drag.current?.moved) fn();
  };
  const keys = (fn: () => void) => (e: ReactKeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      fn();
    }
  };

  const v = view ?? {x: 0, y: 0, k: 1};
  const toMap = (clientX: number, clientY: number) => {
    const box = svgRef.current!.getBoundingClientRect();
    return {x: (clientX - box.left - v.x) / v.k, y: (clientY - box.top - v.y) / v.k};
  };
  const ordered = (order ?? []).map(id => placed.get(id)).filter((p): p is Placed => p != null);

  return (
    <>
      <svg
        ref={svgRef}
        className="map-canvas"
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        role="application"
        aria-label="Learning map. Drag to move around. Pinch or use the zoom buttons to zoom."
      >
        <defs>
          <pattern id="map-dots" width={24} height={24} patternUnits="userSpaceOnUse" patternTransform={`translate(${v.x} ${v.y}) scale(${v.k})`}>
            <circle cx={2} cy={2} r={1.2} className="map-grid-dot" />
          </pattern>
          <marker id="map-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0 0 L10 5 L0 10 z" className="map-arrow" />
          </marker>
        </defs>
        {/* Empty map: hover shows where a new node would go; click adds it there. */}
        <rect
          width="100%"
          height="100%"
          fill="url(#map-dots)"
          className="map-bg"
          onPointerMove={e => isEditable && setGhost(pointers.current.size === 0 ? toMap(e.clientX, e.clientY) : null)}
          onPointerLeave={() => setGhost(null)}
          onClick={e => {
            if (drag.current?.moved || !onAddAt) return;
            const at = toMap(e.clientX, e.clientY);
            onAddAt({x: Math.round(at.x - W / 2), y: Math.round(at.y - H / 2)});
          }}
        />
        <g transform={`translate(${v.x} ${v.y}) scale(${v.k})`} visibility={view ? 'visible' : 'hidden'}>
          {nodes.flatMap(p =>
            p.node.easierIds.map(id => {
              const c = placed.get(id);
              if (!c) return null;
              const midY = (p.y + H + c.y) / 2;
              const dim = highlight != null && !(highlight.has(p.node.id) && highlight.has(id));
              return <path key={`${p.node.id}-${id}`} className={`map-link ${dim ? 'is-dim' : ''}`} d={`M${p.x + W / 2} ${p.y + H} C${p.x + W / 2} ${midY} ${c.x + W / 2} ${midY} ${c.x + W / 2} ${c.y}`} />;
            }),
          )}
          {ghost && (
            <g className="map-ghost" pointerEvents="none">
              <rect x={ghost.x - W / 2} y={ghost.y - H / 2} width={W} height={H} rx={14} />
            </g>
          )}
          {linking && placed.get(linking.from) && (
            <line
              className="map-link-draft"
              x1={placed.get(linking.from)!.x + W / 2}
              y1={placed.get(linking.from)!.y + H}
              x2={linking.x}
              y2={linking.y}
              pointerEvents="none"
            />
          )}
          {/* The toggled course's own order, joined up 1 → 2 → 3. */}
          {ordered.slice(1).map((b, i) => {
            const a = ordered[i];
            return <line key={`o-${b.node.id}`} className="map-order-link" x1={a.x + W / 2} y1={a.y + H / 2} x2={b.x + W / 2} y2={b.y + H / 2} />;
          })}
          {nodes.map(p => {
            const isTarget = linking?.over === p.node.id;
            const lit = highlight ? (highlight.has(p.node.id) ? 'is-lit' : 'is-dim') : '';
            const tags = tagsOf(data, p.node);
            return (
              <g
                key={p.node.id}
                className={`map-node ${isTarget ? 'map-node-target' : ''} ${learned?.has(p.node.id) ? 'map-node-learned' : ''} ${lit}`}
                role="button"
                tabIndex={0}
                aria-label={`Open ${p.node.title}${learned?.has(p.node.id) ? ', learned' : ''}`}
                onClick={open(() => onOpen(p.node.id))}
                onPointerEnter={() => setGhost(null)}
                onKeyDown={keys(() => onOpen(p.node.id))}
              >
                <title>{p.node.title}</title>
                <rect x={p.x} y={p.y} width={W} height={H} rx={14} />
                <text x={p.x + W / 2} y={p.y + H / 2 + (tags.length ? 0 : 5)} textAnchor="middle">
                  {clip(p.node.title)}
                </text>
                {/* Its techniques, as small coloured dots under the title. */}
                {tags.map((t, i) => (
                    <circle key={t.id} cx={p.x + W / 2 + (i - (tags.length - 1) / 2) * 11} cy={p.y + H - 12} r={3.5} fill={tagFill(t.color)}>
                      <title>{t.label}</title>
                    </circle>
                  ))}
                {learned?.has(p.node.id) && (
                  <g className="map-learned-tick" aria-hidden="true">
                    <circle cx={p.x + W - 12} cy={p.y + 12} r={8} />
                    <path d={`M${p.x + W - 16} ${p.y + 12} l3 3 l5 -6`} />
                  </g>
                )}
                {isEditable && !p.node.lessonId && p.node.id !== data.map.rootId && <circle cx={p.x + W - 11} cy={p.y + 11} r={4} className="map-dot" />}
                {order?.includes(p.node.id) && (
                  <g className="map-order">
                    <circle cx={p.x} cy={p.y} r={12} />
                    <text x={p.x} y={p.y + 4} textAnchor="middle">
                      {order.indexOf(p.node.id) + 1}
                    </text>
                  </g>
                )}
                {/* Hover a node: a plus below it adds an easier concept underneath. */}
                {isEditable && <rect x={p.x} y={p.y + H} width={W} height={28} className="map-hover-pad" />}
                {isEditable && <g
                  className="map-add"
                  role="button"
                  tabIndex={0}
                  aria-label={`Add an easier concept under ${p.node.title}, or drag to another node to link it underneath`}
                  onPointerDown={e => {
                    e.stopPropagation();
                    link.current = {from: p.node.id, id: e.pointerId, x: e.clientX, y: e.clientY, moved: false};
                    svgRef.current?.setPointerCapture(e.pointerId);
                  }}
                  onClick={e => e.stopPropagation()}
                  onKeyDown={e => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      e.stopPropagation();
                      onAddUnder?.(p.node.id);
                    }
                  }}
                >
                  <circle cx={p.x + W / 2} cy={p.y + H + 14} r={11} />
                  <path d={`M${p.x + W / 2 - 5} ${p.y + H + 14} h10 M${p.x + W / 2} ${p.y + H + 9} v10`} />
                </g>}
                {/* Hover a node: an X in its top-right corner deletes it (never the top of the map). */}
                {isEditable && p.node.id !== data.map.rootId && (
                  <g
                    className="map-add map-remove"
                    role="button"
                    tabIndex={0}
                    aria-label={`Delete ${p.node.title}`}
                    onClick={e => {
                      e.stopPropagation();
                      if (!drag.current?.moved) remove(p.node.id);
                    }}
                    onKeyDown={e => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        e.stopPropagation();
                        remove(p.node.id);
                      }
                    }}
                  >
                    <circle cx={p.x + W} cy={p.y} r={10} />
                    <path d={`M${p.x + W - 3.5} ${p.y - 3.5} l7 7 M${p.x + W + 3.5} ${p.y - 3.5} l-7 7`} />
                  </g>
                )}
              </g>
            );
          })}
        </g>
      </svg>
      {overlay({zoom: by => zoomAt(by), fit})}
    </>
  );
}
