import {Card} from '@astryxdesign/core/Card';
import {Text} from '@astryxdesign/core/Text';
import {VStack} from '@astryxdesign/core/Stack';
import {easierOf, stepsOf} from '../data/skills';
import {useStore} from '../data/store';
import type {AppData, MapNode} from '../data/types';

const W = 150;
const H = 52;
const GAP_X = 28;
const GAP_Y = 64;

type Placed = {node: MapNode; x: number; y: number; row: number};

/** Rows: the outcome, then the path, then easier concepts by how far down they sit. */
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
  const loose = data.map.nodes.filter(n => !depth.has(n.id));
  const deepest = Math.max(0, ...depth.values());
  loose.forEach(n => depth.set(n.id, deepest + 1));

  const rows: MapNode[][] = [];
  for (const n of [...steps, ...data.map.nodes.filter(n => !steps.includes(n))]) {
    const d = depth.get(n.id)!;
    (rows[d] ??= []).push(n);
  }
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
    row.forEach((n, i) => {
      placed.set(n.id, {node: n, row: d, x: (width - rowWidth) / 2 + i * (W + GAP_X), y: (d + 1) * (H + GAP_Y)});
    });
  });
  return {placed, width, height: (rows.length + 1) * (H + GAP_Y) - GAP_Y, steps};
}

function clip(text: string, max = 20) {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

export function MapGraph({onOpen, onOpenOutcome, highlight}: {onOpen: (id: string) => void; onOpenOutcome: () => void; highlight: Set<string> | null}) {
  const {data} = useStore();
  const {placed, width, height, steps} = layout(data);
  const outcomeX = width / 2 - W / 2;
  const nodes = [...placed.values()];

  return (
    <VStack gap={2}>
        <Card padding={0} className="map-scroll">
          <svg
            ref={el => {
              // On a narrow screen, start with the final destination in view.
              const box = el?.parentElement;
              if (box && !box.dataset.centred) {
                box.dataset.centred = '1';
                box.scrollLeft = (box.scrollWidth - box.clientWidth) / 2;
              }
            }}
            className="map-graph" viewBox={`-8 -8 ${width + 16} ${height + 16}`} width={width + 16} role="img" aria-label="Map of the outcome, its path and the easier concepts underneath">
            <defs>
              <marker id="map-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                <path d="M0 0 L10 5 L0 10 z" className="map-arrow" />
              </marker>
            </defs>
            {/* The last step leads to the outcome. */}
            {steps.length > 0 && placed.get(steps[steps.length - 1].id) && (() => {
              const last = placed.get(steps[steps.length - 1].id)!;
              const x1 = last.x + W / 2;
              const x2 = outcomeX + W / 2 + (x1 > outcomeX + W / 2 ? W / 4 : 0);
              return <path className="map-link map-link-path" d={`M${x1} ${last.y} C${x1} ${H + GAP_Y / 2} ${x2} ${H + GAP_Y / 2} ${x2} ${H + 2}`} markerEnd="url(#map-arrow)" />;
            })()}
            {steps.slice(1).map((s, i) => {
              const a = placed.get(steps[i].id);
              const b = placed.get(s.id);
              if (!a || !b) return null;
              return <line key={s.id} className="map-link map-link-path" x1={a.x + W} y1={a.y + H / 2} x2={b.x - 2} y2={b.y + H / 2} markerEnd="url(#map-arrow)" />;
            })}
            {nodes.flatMap(p =>
              p.node.easierIds.map(id => {
                const c = placed.get(id);
                if (!c) return null;
                const midY = (p.y + H + c.y) / 2;
                return <path key={`${p.node.id}-${id}`} className="map-link" d={`M${p.x + W / 2} ${p.y + H} C${p.x + W / 2} ${midY} ${c.x + W / 2} ${midY} ${c.x + W / 2} ${c.y}`} />;
              }),
            )}
            <g
              className="map-node map-node-outcome"
              role="button"
              tabIndex={0}
              aria-label={`Edit the final destination, ${data.outcome.title}`}
              onClick={onOpenOutcome}
              onKeyDown={e => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onOpenOutcome())}
            >
              <rect x={outcomeX} y={0} width={W} height={H} rx={12} />
              <text x={outcomeX + W / 2} y={H / 2 - 7} textAnchor="middle" className="map-kicker">FINAL DESTINATION</text>
              <text x={outcomeX + W / 2} y={H / 2 + 11} textAnchor="middle">{clip(data.outcome.title)}</text>
            </g>
            {nodes.map(p => {
              const isStep = p.row === 0 && steps.includes(p.node);
              const index = steps.indexOf(p.node);
              return (
                <g
                  key={p.node.id}
                  className={`map-node ${isStep ? 'map-node-step' : ''} ${highlight ? (highlight.has(p.node.id) ? 'is-lit' : 'is-dim') : ''}`}
                  role="button"
                  tabIndex={0}
                  aria-label={`Edit ${p.node.title}`}
                  onClick={() => onOpen(p.node.id)}
                  onKeyDown={e => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onOpen(p.node.id))}
                >
                  <rect x={p.x} y={p.y} width={W} height={H} rx={12} />
                  {isStep && <text x={p.x + W / 2} y={p.y + H / 2 - 7} textAnchor="middle" className="map-kicker">{`STEP ${index + 1}`}</text>}
                  <text x={p.x + W / 2} y={p.y + H / 2 + (isStep ? 11 : 5)} textAnchor="middle">{clip(p.node.title)}</text>
                  {!p.node.lessonId && <circle cx={p.x + W - 10} cy={p.y + 10} r={4} className="map-dot" />}
                </g>
              );
            })}
          </svg>
        </Card>
        <Text color="secondary" size="sm">Arrows run along the path to the final destination. Lines drop to easier concepts. A red dot means no lesson is linked yet. Click anything to edit it.</Text>
    </VStack>
  );
}
