import { useFrame } from '@react-three/fiber';
import {
  memo,
  type RefObject,
  useEffect,
  useLayoutEffect,
  useRef,
} from 'react';
import * as THREE from 'three';
import type { GraphicsQuality } from '../../game/settings.ts';
import type { GameStatus } from '../../game/types.ts';
import { SPRINKLE_COUNT, SPRINKLE_LIFE_MS } from '../model/constants.ts';
import { sprinkleState } from '../model/timelines.ts';
import type { SceneAnimState } from './useSceneFrames.ts';

export interface SprinklesProps {
  readonly status: GameStatus;
  readonly reducedMotion: boolean;
  readonly quality?: GraphicsQuality;
  readonly sceneKey: string;
  readonly animRef: RefObject<SceneAnimState>;
  readonly onError: () => void;
}

const SPRINKLE_RADIUS = 0.026;
const SPRINKLE_GEO = new THREE.CapsuleGeometry(SPRINKLE_RADIUS, 0.11, 4, 8);
const SPRINKLE_GEO_LOW = new THREE.BoxGeometry(0.05, 0.05, 0.14);
const SPRINKLE_MAT = new THREE.MeshStandardMaterial({
  color: '#ffffff',
  roughness: 0.45,
  metalness: 0.04,
});

const SPRINKLE_PALETTE: readonly THREE.Color[] = [
  '#f4a3b0',
  '#f5f07a',
  '#72d6c9',
  '#8fd3f0',
  '#f7a24f',
  '#f294b9',
  '#a8e0c0',
  '#c9aef0',
  '#fbf3e4',
  '#d99a4e',
].map((hex) => new THREE.Color(hex));

const SCRATCH_OBJ = new THREE.Object3D();

export const Sprinkles = memo(function Sprinkles({
  status,
  reducedMotion,
  quality = 'high',
  sceneKey,
  animRef,
  onError,
}: SprinklesProps) {
  const meshRef = useRef<THREE.InstancedMesh | null>(null);
  const dirtyRef = useRef(true);
  const wasVisibleRef = useRef(false);
  const wasSettledRef = useRef(false);
  const lastBurstStartRef = useRef<number | null>(null);
  const onErrorRef = useRef(onError);

  useEffect(() => {
    onErrorRef.current = onError;
  });

  useLayoutEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;

    for (let i = 0; i < SPRINKLE_COUNT; i += 1) {
      mesh.setColorAt(i, SPRINKLE_PALETTE[i % SPRINKLE_PALETTE.length]);
    }
    if (mesh.instanceColor) {
      mesh.instanceColor.needsUpdate = true;
    }
  }, [quality]);

  useLayoutEffect(() => {
    dirtyRef.current = true;
    wasSettledRef.current = false;
  }, [status, reducedMotion, sceneKey, quality]);

  useFrame(() => {
    try {
      const mesh = meshRef.current;
      if (!mesh) return;

      const burst = animRef.current.sprinkleBurst;

      if (burst === null) {
        if (dirtyRef.current || wasVisibleRef.current) {
          mesh.count = 0;
          mesh.instanceMatrix.needsUpdate = true;
          wasVisibleRef.current = false;
          wasSettledRef.current = false;
          lastBurstStartRef.current = null;
          dirtyRef.current = false;
        }
        return;
      }

      if (lastBurstStartRef.current !== burst.startTime) {
        lastBurstStartRef.current = burst.startTime;
        wasSettledRef.current = false;
      }

      if (!dirtyRef.current && wasSettledRef.current) {
        return;
      }

      const now = performance.now();
      const elapsed = reducedMotion
        ? 0
        : Math.min(SPRINKLE_LIFE_MS, Math.max(0, now - burst.startTime));

      for (let i = 0; i < SPRINKLE_COUNT; i += 1) {
        const { position, scale } = sprinkleState(
          i,
          elapsed,
          burst.seed,
          reducedMotion,
        );
        const [px, py, pz] = position;

        SCRATCH_OBJ.position.set(px, py + SPRINKLE_RADIUS, pz);
        if (!reducedMotion && py > 0.001) {
          SCRATCH_OBJ.rotation.set(
            elapsed * 0.009 + i * 0.7,
            elapsed * 0.012 + i * 1.1,
            i * 0.5,
          );
        } else {
          SCRATCH_OBJ.rotation.set(Math.PI / 2, 0, i * 1.37);
        }
        SCRATCH_OBJ.scale.setScalar(scale);
        SCRATCH_OBJ.updateMatrix();
        mesh.setMatrixAt(i, SCRATCH_OBJ.matrix);
      }

      mesh.count = SPRINKLE_COUNT;
      mesh.instanceMatrix.needsUpdate = true;
      wasVisibleRef.current = true;
      wasSettledRef.current = reducedMotion || elapsed >= SPRINKLE_LIFE_MS;
      dirtyRef.current = false;
    } catch {
      onErrorRef.current();
    }
  });

  return (
    <instancedMesh
      key={`sprinkles-${quality}`}
      ref={meshRef}
      args={[
        quality === 'low' ? SPRINKLE_GEO_LOW : SPRINKLE_GEO,
        SPRINKLE_MAT,
        SPRINKLE_COUNT,
      ]}
      frustumCulled={false}
    />
  );
});
