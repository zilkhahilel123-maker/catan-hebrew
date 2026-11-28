import {
  BoardMode,
  Edge,
  HEX_SIZE,
  Harbor,
  HarborType,
  Hex,
  RESOURCE_TYPES,
  ResourceType,
  SeaHex,
  TerrainType,
  Vertex,
} from './types';

const SQRT3 = Math.sqrt(3);

export const TERRAIN_COUNTS: Record<TerrainType, number> = {
  wood: 4,
  brick: 3,
  sheep: 4,
  wheat: 4,
  ore: 3,
  desert: 1,
};

export const NUMBER_TOKENS: number[] = [
  2, 3, 3, 4, 4, 5, 5, 6, 6, 8, 8, 9, 9, 10, 10, 11, 11, 12,
];

// Official Catan beginner/balanced spiral numbers (placed skipping desert)
const SPIRAL_NUMBERS: number[] = [
  5, 2, 6, 3, 8, 10, 9, 12, 11, 4, 8, 10, 9, 4, 5, 6, 3, 11,
];

export const HARBOR_POOL: HarborType[] = [
  'generic',
  'wheat',
  'ore',
  'generic',
  'sheep',
  'generic',
  'brick',
  'wood',
  'generic',
];

export function getPipCount(token: number | null): number {
  if (token === null || token === 7) return 0;
  return 6 - Math.abs(7 - token);
}

export function axialToWorld(q: number, r: number): { x: number; z: number } {
  const x = HEX_SIZE * SQRT3 * (q + r / 2);
  const z = HEX_SIZE * 1.5 * r;
  return { x, z };
}

function getHexCorner(cx: number, cz: number, i: number): { x: number; z: number } {
  const angleRad = ((60 * i - 30) * Math.PI) / 180;
  return {
    x: cx + HEX_SIZE * Math.cos(angleRad),
    z: cz + HEX_SIZE * Math.sin(angleRad),
  };
}

function coordKey(x: number, z: number): string {
  return `${Math.round(x * 1000)}_${Math.round(z * 1000)}`;
}

export function shuffleArray<T>(items: readonly T[], rng = Math.random): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/** Generate the 19 land coordinates in clockwise spiral order (outer -> inner -> center). */
function getLandSpiralCoords(): Array<{ q: number; r: number }> {
  const ring2: Array<{ q: number; r: number }> = [
    { q: 0, r: -2 },
    { q: 1, r: -2 },
    { q: 2, r: -2 },
    { q: 2, r: -1 },
    { q: 2, r: 0 },
    { q: 1, r: 1 },
    { q: 0, r: 2 },
    { q: -1, r: 2 },
    { q: -2, r: 2 },
    { q: -2, r: 1 },
    { q: -2, r: 0 },
    { q: -1, r: -1 },
  ];
  const ring1: Array<{ q: number; r: number }> = [
    { q: 0, r: -1 },
    { q: 1, r: -1 },
    { q: 1, r: 0 },
    { q: 0, r: 1 },
    { q: -1, r: 1 },
    { q: -1, r: 0 },
  ];
  const center: Array<{ q: number; r: number }> = [{ q: 0, r: 0 }];
  return [...ring2, ...ring1, ...center];
}

/** Generate the 18 sea ring coordinates in clockwise order around radius 3. */
function getSeaRingCoords(): Array<{ q: number; r: number }> {
  const coords: Array<{ q: number; r: number }> = [];
  let q = 0;
  let r = -3;
  // Walk around ring 3 using the 6 axial hex directions starting SE -> S -> SW -> NW -> N -> NE
  const dirs: Array<[number, number]> = [
    [1, 0],
    [0, 1],
    [-1, 1],
    [-1, 0],
    [0, -1],
    [1, -1],
  ];
  for (const [dq, dr] of dirs) {
    for (let step = 0; step < 3; step++) {
      coords.push({ q, r });
      q += dq;
      r += dr;
    }
  }
  return coords;
}

function areHexesAdjacent(a: { q: number; r: number }, b: { q: number; r: number }): boolean {
  const dq = a.q - b.q;
  const dr = a.r - b.r;
  const ds = -a.q - a.r - (-b.q - b.r);
  return Math.max(Math.abs(dq), Math.abs(dr), Math.abs(ds)) === 1;
}

function isRedNumber(n: number | null): boolean {
  return n === 6 || n === 8;
}

function hasAdjacentRedNumbers(hexes: Hex[]): boolean {
  for (let i = 0; i < hexes.length; i++) {
    if (!isRedNumber(hexes[i].numberToken)) continue;
    for (let j = i + 1; j < hexes.length; j++) {
      if (!isRedNumber(hexes[j].numberToken)) continue;
      if (areHexesAdjacent(hexes[i], hexes[j])) {
        return true;
      }
    }
  }
  return false;
}

function countAdjacentSameTerrains(hexes: Hex[]): number {
  let count = 0;
  for (let i = 0; i < hexes.length; i++) {
    for (let j = i + 1; j < hexes.length; j++) {
      if (
        hexes[i].terrain === hexes[j].terrain &&
        areHexesAdjacent(hexes[i], hexes[j])
      ) {
        count++;
      }
    }
  }
  return count;
}

function countAdjacentSameNumbers(hexes: Hex[]): number {
  let count = 0;
  for (let i = 0; i < hexes.length; i++) {
    if (hexes[i].numberToken === null) continue;
    for (let j = i + 1; j < hexes.length; j++) {
      if (
        hexes[i].numberToken === hexes[j].numberToken &&
        areHexesAdjacent(hexes[i], hexes[j])
      ) {
        count++;
      }
    }
  }
  return count;
}

function assignTerrains(
  landCoords: Array<{ q: number; r: number }>,
  mode: BoardMode,
  rng: () => number
): TerrainType[] {
  const pool: TerrainType[] = [];
  (Object.keys(TERRAIN_COUNTS) as TerrainType[]).forEach((t) => {
    for (let i = 0; i < TERRAIN_COUNTS[t]; i++) {
      pool.push(t);
    }
  });

  if (mode === 'random') {
    return shuffleArray(pool, rng);
  }

  // Balanced mode: keep desert at center or near center, minimize adjacent identical terrains
  const nonDesertPool = pool.filter((t) => t !== 'desert');
  let bestTerrains: TerrainType[] | null = null;
  let bestScore = Infinity;

  for (let attempt = 0; attempt < 200; attempt++) {
    const shuffled = shuffleArray(nonDesertPool, rng);
    // Insert desert at center (index 18) for balanced board
    const candidate = [...shuffled, 'desert' as TerrainType];
    const tempHexes: Hex[] = landCoords.map((c, idx) => ({
      id: `hex_${idx}`,
      q: c.q,
      r: c.r,
      terrain: candidate[idx],
      numberToken: null,
      x: 0,
      z: 0,
      vertexIds: [],
      edgeIds: [],
    }));
    const adjSame = countAdjacentSameTerrains(tempHexes);
    if (adjSame < bestScore) {
      bestScore = adjSame;
      bestTerrains = candidate;
      if (adjSame === 0) break;
    }
  }
  return bestTerrains ?? shuffleArray(pool, rng);
}

function assignNumbers(
  hexes: Hex[],
  mode: BoardMode,
  rng: () => number
): void {
  if (mode === 'balanced') {
    // Rotate starting corner of spiral for variety while keeping spiral order valid
    const startShift = Math.floor(rng() * 6) * 2;
    const outer = hexes.slice(0, 12);
    const rotatedOuter = [...outer.slice(startShift), ...outer.slice(0, startShift)];
    const ordered = [...rotatedOuter, ...hexes.slice(12, 18), hexes[18]];

    let numIdx = 0;
    for (const h of ordered) {
      if (h.terrain === 'desert') {
        h.numberToken = null;
      } else {
        h.numberToken = SPIRAL_NUMBERS[numIdx++];
      }
    }

    if (!hasAdjacentRedNumbers(hexes)) {
      return;
    }
  }

  // Random (or fallback if spiral ever hit a desert swap): shuffle & repair until no adjacent 6/8
  let bestFallback: Array<number | null> | null = null;
  for (let attempt = 0; attempt < 500; attempt++) {
    const nums = shuffleArray(NUMBER_TOKENS, rng);
    let idx = 0;
    for (const h of hexes) {
      h.numberToken = h.terrain === 'desert' ? null : nums[idx++];
    }
    if (!hasAdjacentRedNumbers(hexes)) {
      if (mode === 'random' || countAdjacentSameNumbers(hexes) <= 1) {
        return;
      }
      bestFallback = hexes.map((h) => h.numberToken);
      if (countAdjacentSameNumbers(hexes) === 0) return;
    }
  }

  if (bestFallback) {
    hexes.forEach((h, i) => {
      h.numberToken = bestFallback![i];
    });
    return;
  }

  // Deterministic guaranteed repair via swapping red numbers with non-red neighbors
  for (let pass = 0; pass < 100 && hasAdjacentRedNumbers(hexes); pass++) {
    for (let i = 0; i < hexes.length; i++) {
      if (!isRedNumber(hexes[i].numberToken)) continue;
      const conflict = hexes.some(
        (other, j) =>
          j !== i &&
          isRedNumber(other.numberToken) &&
          areHexesAdjacent(hexes[i], other)
      );
      if (!conflict) continue;

      const safeSwap = hexes.find(
        (cand, j) =>
          j !== i &&
          cand.terrain !== 'desert' &&
          !isRedNumber(cand.numberToken) &&
          !hexes.some(
            (other, k) =>
              k !== i &&
              k !== j &&
              isRedNumber(other.numberToken) &&
              areHexesAdjacent(cand, other)
          )
      );
      if (safeSwap) {
        const tmp = hexes[i].numberToken;
        hexes[i].numberToken = safeSwap.numberToken;
        safeSwap.numberToken = tmp;
      }
    }
  }
}

export interface GeneratedBoard {
  hexes: Hex[];
  seaHexes: SeaHex[];
  vertices: Record<string, Vertex>;
  edges: Record<string, Edge>;
  harbors: Harbor[];
  robberHexId: string;
}

export function generateBoard(
  mode: BoardMode = 'balanced',
  rng: () => number = Math.random
): GeneratedBoard {
  const landCoords = getLandSpiralCoords();
  const terrains = assignTerrains(landCoords, mode, rng);

  const vertices: Record<string, Vertex> = {};
  const vertexByCoordKey = new Map<string, string>();
  let vertexCounter = 0;

  const edges: Record<string, Edge> = {};
  const edgeByVertexPair = new Map<string, string>();
  let edgeCounter = 0;

  const hexes: Hex[] = landCoords.map((coord, idx) => {
    const { x, z } = axialToWorld(coord.q, coord.r);
    const id = `hex_${idx}`;
    const vIds: string[] = [];
    const eIds: string[] = [];

    for (let c = 0; c < 6; c++) {
      const corner = getHexCorner(x, z, c);
      const key = coordKey(corner.x, corner.z);
      let vId = vertexByCoordKey.get(key);
      if (!vId) {
        vId = `v_${vertexCounter++}`;
        vertexByCoordKey.set(key, vId);
        vertices[vId] = {
          id: vId,
          x: Number(corner.x.toFixed(6)),
          z: Number(corner.z.toFixed(6)),
          adjacentHexIds: [],
          adjacentVertexIds: [],
          edgeIds: [],
          building: null,
          harborId: null,
        };
      }
      if (!vertices[vId].adjacentHexIds.includes(id)) {
        vertices[vId].adjacentHexIds.push(id);
      }
      vIds.push(vId);
    }

    for (let c = 0; c < 6; c++) {
      const v1 = vIds[c];
      const v2 = vIds[(c + 1) % 6];
      const pairKey = v1 < v2 ? `${v1}|${v2}` : `${v2}|${v1}`;
      let eId = edgeByVertexPair.get(pairKey);
      if (!eId) {
        eId = `e_${edgeCounter++}`;
        edgeByVertexPair.set(pairKey, eId);
        const vert1 = vertices[v1];
        const vert2 = vertices[v2];
        const dx = vert2.x - vert1.x;
        const dz = vert2.z - vert1.z;
        edges[eId] = {
          id: eId,
          v1,
          v2,
          x: Number(((vert1.x + vert2.x) / 2).toFixed(6)),
          z: Number(((vert1.z + vert2.z) / 2).toFixed(6)),
          angle: Math.atan2(-dz, dx),
          adjacentHexIds: [],
          road: null,
        };

        if (!vert1.adjacentVertexIds.includes(v2)) vert1.adjacentVertexIds.push(v2);
        if (!vert2.adjacentVertexIds.includes(v1)) vert2.adjacentVertexIds.push(v1);
        if (!vert1.edgeIds.includes(eId)) vert1.edgeIds.push(eId);
        if (!vert2.edgeIds.includes(eId)) vert2.edgeIds.push(eId);
      }
      if (!edges[eId].adjacentHexIds.includes(id)) {
        edges[eId].adjacentHexIds.push(id);
      }
      eIds.push(eId);
    }

    return {
      id,
      q: coord.q,
      r: coord.r,
      terrain: terrains[idx],
      numberToken: null,
      x: Number(x.toFixed(6)),
      z: Number(z.toFixed(6)),
      vertexIds: vIds,
      edgeIds: eIds,
    };
  });

  assignNumbers(hexes, mode, rng);

  const desertHex = hexes.find((h) => h.terrain === 'desert') ?? hexes[hexes.length - 1];
  const robberHexId = desertHex.id;

  const seaCoords = getSeaRingCoords();
  const seaHexes: SeaHex[] = seaCoords.map((coord, idx) => {
    const { x, z } = axialToWorld(coord.q, coord.r);
    return {
      id: `sea_${idx}`,
      q: coord.q,
      r: coord.r,
      x: Number(x.toFixed(6)),
      z: Number(z.toFixed(6)),
    };
  });

  // Identify coastal edges (adjacentHexIds.length === 1) and link 9 harbors evenly
  const coastalEdges = Object.values(edges).filter(
    (e) => e.adjacentHexIds.length === 1
  );

  const harborTypes =
    mode === 'random' ? shuffleArray(HARBOR_POOL, rng) : [...HARBOR_POOL];

  const harbors: Harbor[] = [];
  const usedHarborVertices = new Set<string>();
  const harborSeaIndices = [0, 2, 4, 6, 8, 10, 12, 14, 16];

  harborSeaIndices.forEach((seaIdx, hIdx) => {
    const seaHex = seaHexes[seaIdx];
    // Find coastal edges adjacent to this sea hex (center distance <= HEX_SIZE * 1.9)
    const candidateEdges = coastalEdges
      .filter((e) => {
        const dx = e.x - seaHex.x;
        const dz = e.z - seaHex.z;
        const dist = Math.hypot(dx, dz);
        return dist < HEX_SIZE * 1.05;
      })
      .sort((a, b) => {
        const angA = Math.atan2(a.z - seaHex.z, a.x - seaHex.x);
        const angB = Math.atan2(b.z - seaHex.z, b.x - seaHex.x);
        return angA - angB;
      });

    // Pick a candidate edge whose vertices are not used by another harbor
    const chosenEdge =
      candidateEdges.find(
        (e) => !usedHarborVertices.has(e.v1) && !usedHarborVertices.has(e.v2)
      ) ?? candidateEdges[0];

    if (chosenEdge) {
      usedHarborVertices.add(chosenEdge.v1);
      usedHarborVertices.add(chosenEdge.v2);
      const type = harborTypes[hIdx];
      const harborId = `harbor_${hIdx}`;
      vertices[chosenEdge.v1].harborId = harborId;
      vertices[chosenEdge.v2].harborId = harborId;

      const dx = chosenEdge.x - seaHex.x;
      const dz = chosenEdge.z - seaHex.z;
      const angle = Math.atan2(-dz, dx);

      harbors.push({
        id: harborId,
        type,
        ratio: type === 'generic' ? 3 : 2,
        seaHexId: seaHex.id,
        vertexIds: [chosenEdge.v1, chosenEdge.v2],
        x: Number((seaHex.x + dx * 0.28).toFixed(6)),
        z: Number((seaHex.z + dz * 0.28).toFixed(6)),
        angle,
      });
    }
  });

  return {
    hexes,
    seaHexes,
    vertices,
    edges,
    harbors,
    robberHexId,
  };
}

export function getResourcePipsForHex(hex: Hex): number {
  if (hex.terrain === 'desert') return 0;
  return getPipCount(hex.numberToken);
}

export function isValidResource(terrain: TerrainType): terrain is ResourceType {
  return (RESOURCE_TYPES as readonly string[]).includes(terrain);
}
