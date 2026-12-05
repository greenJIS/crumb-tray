import { useThree } from '@react-three/fiber';
import { memo, useLayoutEffect, useRef } from 'react';
import * as THREE from 'three';
import { REGION_HEX } from '../../components/regionStyles.ts';
import { regionEdges } from '../../game/core.ts';
import { CELL } from '../model/constants.ts';

export interface DoughProps {
  readonly regions: readonly number[];
  readonly size: number;
}

const TILE_WIDTH = CELL * 0.975;
const TILE_HEIGHT = 0.05;
const RIDGE_THICK = 0.065;
const RIDGE_HEIGHT = 0.042;
const RIDGE_LEN = CELL + RIDGE_THICK;
const BASE_TILE_CAPACITY = 256;
const BASE_RIDGE_CAPACITY = 512;

const TILE_GEO = new THREE.BoxGeometry(TILE_WIDTH, TILE_HEIGHT, TILE_WIDTH);
const TILE_MAT = new THREE.MeshStandardMaterial({
  color: '#ffffff',
  roughness: 0.88,
  metalness: 0.0,
});

const RIDGE_GEO = new THREE.BoxGeometry(1, 1, 1);
const RIDGE_MAT = new THREE.MeshStandardMaterial({
  color: '#5a3a1a',
  roughness: 0.78,
  metalness: 0.02,
});

const SCRATCH_OBJ = new THREE.Object3D();
const SCRATCH_COLOR = new THREE.Color();

export const Dough = memo(function Dough({ regions, size }: DoughProps) {
  const tilesRef = useRef<THREE.InstancedMesh | null>(null);
  const ridgesRef = useRef<THREE.InstancedMesh | null>(null);
  const invalidate = useThree((s) => s.invalidate);

  const tileCapacity = Math.max(BASE_TILE_CAPACITY, size * size);
  const ridgeCapacity = Math.max(BASE_RIDGE_CAPACITY, 2 * size * size);

  useLayoutEffect(() => {
    const tiles = tilesRef.current;
    const ridges = ridgesRef.current;
    if (!tiles || !ridges) return;

    const total = Math.min(size * size, regions.length, tileCapacity);
    const halfOffset = ((size - 1) * CELL) / 2;
    let ridgeCount = 0;

    for (let cell = 0; cell < total; cell += 1) {
      const row = Math.floor(cell / size);
      const col = cell % size;
      const x = col * CELL - halfOffset;
      const z = row * CELL - halfOffset;

      SCRATCH_OBJ.position.set(x, -TILE_HEIGHT / 2, z);
      SCRATCH_OBJ.rotation.set(0, 0, 0);
      SCRATCH_OBJ.scale.set(1, 1, 1);
      SCRATCH_OBJ.updateMatrix();
      tiles.setMatrixAt(cell, SCRATCH_OBJ.matrix);

      const hex = REGION_HEX[regions[cell]] ?? '#fbf3e4';
      SCRATCH_COLOR.set(hex);
      tiles.setColorAt(cell, SCRATCH_COLOR);

      const edges = regionEdges(regions, size, cell);
      if (edges.right && ridgeCount < ridgeCapacity) {
        SCRATCH_OBJ.position.set(x + CELL / 2, RIDGE_HEIGHT / 2 - 0.01, z);
        SCRATCH_OBJ.rotation.set(0, 0, 0);
        SCRATCH_OBJ.scale.set(RIDGE_THICK, RIDGE_HEIGHT, RIDGE_LEN);
        SCRATCH_OBJ.updateMatrix();
        ridges.setMatrixAt(ridgeCount, SCRATCH_OBJ.matrix);
        ridgeCount += 1;
      }

      if (edges.bottom && ridgeCount < ridgeCapacity) {
        // Offset height by 0.001 so perpendicular ridges do not z-fight at corners.
        SCRATCH_OBJ.position.set(x, RIDGE_HEIGHT / 2 - 0.0105, z + CELL / 2);
        SCRATCH_OBJ.rotation.set(0, 0, 0);
        SCRATCH_OBJ.scale.set(RIDGE_LEN, RIDGE_HEIGHT - 0.001, RIDGE_THICK);
        SCRATCH_OBJ.updateMatrix();
        ridges.setMatrixAt(ridgeCount, SCRATCH_OBJ.matrix);
        ridgeCount += 1;
      }
    }

    tiles.count = total;
    tiles.instanceMatrix.needsUpdate = true;
    if (tiles.instanceColor) {
      tiles.instanceColor.needsUpdate = true;
    }

    ridges.count = ridgeCount;
    ridges.instanceMatrix.needsUpdate = true;

    invalidate();
  }, [regions, size, tileCapacity, ridgeCapacity, invalidate]);

  return (
    <group dispose={null}>
      <instancedMesh
        key={`tiles-${tileCapacity}`}
        ref={tilesRef}
        args={[TILE_GEO, TILE_MAT, tileCapacity]}
        frustumCulled={false}
      />
      <instancedMesh
        key={`ridges-${ridgeCapacity}`}
        ref={ridgesRef}
        args={[RIDGE_GEO, RIDGE_MAT, ridgeCapacity]}
        frustumCulled={false}
      />
    </group>
  );
});
