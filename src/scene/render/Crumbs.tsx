import { useFrame } from '@react-three/fiber';
import {
  memo,
  type RefObject,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
} from 'react';
import * as THREE from 'three';
import type { GraphicsQuality } from '../../game/settings.ts';
import type { CellState } from '../../game/types.ts';
import { CELL, CRUMB_STAGGER_MS, SETTLE_MS } from '../model/constants.ts';
import { crumbOffsets } from '../model/scatter.ts';
import { settle } from '../model/timelines.ts';
import type { SceneAnimState } from './useSceneFrames.ts';

export interface CrumbsProps {
  readonly cells: readonly CellState[];
  readonly size: number;
  readonly seed: number;
  readonly reducedMotion: boolean;
  readonly quality?: GraphicsQuality;
  readonly sceneKey: string;
  readonly animRef: RefObject<SceneAnimState>;
  readonly onError: () => void;
}

interface CrumbCellEntry {
  readonly cell: number;
  readonly x: number;
  readonly z: number;
  readonly isLocked: boolean;
  readonly offsets: readonly (readonly [number, number])[];
}

const MAX_CRUMBS_PER_CELL = 5;
const BASE_CRUMB_CAPACITY = 256 * MAX_CRUMBS_PER_CELL;
const CRUMB_REST_Y = 0.036;

const CRUMB_GEO = new THREE.DodecahedronGeometry(0.068, 0);
const CRUMB_GEO_LOW = new THREE.TetrahedronGeometry(0.068, 0);
const CRUMB_MAT = new THREE.MeshStandardMaterial({
  color: '#ffffff',
  roughness: 0.85,
  metalness: 0.02,
});

const NORMAL_CRUMB_COLOR = new THREE.Color('#8b5627');
const LOCKED_CRUMB_COLOR = new THREE.Color('#361f0d');

const SCRATCH_OBJ = new THREE.Object3D();

function markInstanceColorUpdated(mesh: THREE.InstancedMesh): void {
  if (mesh.instanceColor !== null) {
    mesh.instanceColor.needsUpdate = true;
  }
}

export const Crumbs = memo(function Crumbs({
  cells,
  size,
  seed,
  reducedMotion,
  quality = 'high',
  sceneKey,
  animRef,
  onError,
}: CrumbsProps) {
  const meshRef = useRef<THREE.InstancedMesh | null>(null);
  const dirtyRef = useRef(true);
  const hiddenGhostCellRef = useRef<number | null>(null);
  const onErrorRef = useRef(onError);

  useEffect(() => {
    onErrorRef.current = onError;
  });

  const entries = useMemo(() => {
    const result: CrumbCellEntry[] = [];
    const total = Math.min(size * size, cells.length);
    const halfOffset = ((size - 1) * CELL) / 2;

    for (let cell = 0; cell < total; cell += 1) {
      const state = cells[cell];
      if (state !== 'crumb' && state !== 'locked') continue;

      const row = Math.floor(cell / size);
      const col = cell % size;
      result.push({
        cell,
        x: col * CELL - halfOffset,
        z: row * CELL - halfOffset,
        isLocked: state === 'locked',
        offsets: crumbOffsets(seed, cell),
      });
    }

    return result;
  }, [cells, size, seed]);

  const capacity = Math.max(
    BASE_CRUMB_CAPACITY,
    size * size * MAX_CRUMBS_PER_CELL,
  );

  useLayoutEffect(() => {
    const mesh = meshRef.current;
    if (mesh && mesh.instanceColor === null) {
      mesh.setColorAt(0, NORMAL_CRUMB_COLOR);
      markInstanceColorUpdated(mesh);
    }
    dirtyRef.current = true;
  }, [entries, reducedMotion, sceneKey, capacity, quality]);

  useFrame(() => {
    try {
      const mesh = meshRef.current;
      if (!mesh) return;

      const anim = animRef.current;
      const now = performance.now();
      const ghost = anim.wrongGhost;
      const activeGhostCell =
        ghost !== null && !reducedMotion && now < ghost.endTime
          ? ghost.cell
          : null;

      const needsUpdate =
        dirtyRef.current ||
        anim.crumbAnims.size > 0 ||
        activeGhostCell !== null ||
        hiddenGhostCellRef.current !== null;

      if (!needsUpdate) return;

      let count = 0;

      for (let i = 0; i < entries.length; i += 1) {
        const entry = entries[i];
        if (entry.cell === activeGhostCell) continue;

        let settleY = 0;
        let visible = true;
        const crumbAnim = anim.crumbAnims.get(entry.cell);

        if (crumbAnim !== undefined) {
          if (reducedMotion) {
            anim.crumbAnims.delete(entry.cell);
          } else {
            const elapsed =
              now -
              crumbAnim.startTime -
              (crumbAnim.order - 1) * CRUMB_STAGGER_MS;
            if (elapsed < 0) {
              visible = false;
            } else if (elapsed < SETTLE_MS) {
              settleY = settle(elapsed, false).y;
            } else {
              anim.crumbAnims.delete(entry.cell);
            }
          }
        }

        if (!visible) continue;

        const color = entry.isLocked ? LOCKED_CRUMB_COLOR : NORMAL_CRUMB_COLOR;

        for (let k = 0; k < entry.offsets.length && count < capacity; k += 1) {
          const [dx, dz] = entry.offsets[k];
          const baseScale = entry.isLocked
            ? 0.78 + ((entry.cell + k) % 3) * 0.08
            : 0.85 + ((entry.cell * 3 + k) % 4) * 0.1;

          SCRATCH_OBJ.position.set(
            entry.x + dx,
            CRUMB_REST_Y + settleY,
            entry.z + dz,
          );
          SCRATCH_OBJ.rotation.set(
            (dx + dz) * 3.1,
            (entry.cell * 1.7 + k * 2.3) % (Math.PI * 2),
            (dx - dz) * 2.7,
          );
          SCRATCH_OBJ.scale.set(baseScale, baseScale * 0.72, baseScale);
          SCRATCH_OBJ.updateMatrix();

          mesh.setMatrixAt(count, SCRATCH_OBJ.matrix);
          mesh.setColorAt(count, color);
          count += 1;
        }
      }

      mesh.count = count;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) {
        mesh.instanceColor.needsUpdate = true;
      }

      hiddenGhostCellRef.current = activeGhostCell;
      dirtyRef.current = false;
    } catch {
      onErrorRef.current();
    }
  });

  return (
    <instancedMesh
      key={`crumbs-${capacity}-${quality}`}
      ref={meshRef}
      args={[
        quality === 'low' ? CRUMB_GEO_LOW : CRUMB_GEO,
        CRUMB_MAT,
        capacity,
      ]}
      frustumCulled={false}
    />
  );
});
