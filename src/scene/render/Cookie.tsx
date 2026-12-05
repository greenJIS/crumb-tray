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
import {
  CELL,
  SQUISH_MS,
  WOBBLE_MS,
  WRONG_GHOST_MS,
} from '../model/constants.ts';
import { squish, wobbleCrack } from '../model/timelines.ts';
import type { SceneAnimState } from './useSceneFrames.ts';

export interface CookieProps {
  readonly cells: readonly CellState[];
  readonly size: number;
  readonly reducedMotion: boolean;
  readonly quality?: GraphicsQuality;
  readonly sceneKey: string;
  readonly animRef: RefObject<SceneAnimState>;
  readonly onError: () => void;
}

const COOKIE_POINTS = [
  new THREE.Vector2(0, 0.01),
  new THREE.Vector2(0.29, 0.01),
  new THREE.Vector2(0.345, 0.045),
  new THREE.Vector2(0.365, 0.12),
  new THREE.Vector2(0.35, 0.19),
  new THREE.Vector2(0.29, 0.26),
  new THREE.Vector2(0.19, 0.315),
  new THREE.Vector2(0.08, 0.335),
  new THREE.Vector2(0, 0.34),
];

const COOKIE_GEO = new THREE.LatheGeometry(COOKIE_POINTS, 28);
const COOKIE_GEO_LOW = new THREE.LatheGeometry(COOKIE_POINTS, 12);
const COOKIE_MAT = new THREE.MeshStandardMaterial({
  color: '#d99a4e',
  roughness: 0.72,
  metalness: 0.02,
});

const EYE_GEO = new THREE.SphereGeometry(0.032, 10, 8);
const EYE_GEO_LOW = new THREE.SphereGeometry(0.032, 6, 4);
const MOUTH_GEO = new THREE.TorusGeometry(0.05, 0.013, 8, 16, Math.PI * 0.72);
MOUTH_GEO.rotateZ(Math.PI + 0.14 * Math.PI);
MOUTH_GEO.rotateX(-Math.PI / 2 + 0.2);
const MOUTH_GEO_LOW = new THREE.TorusGeometry(
  0.05,
  0.013,
  4,
  8,
  Math.PI * 0.72,
);
MOUTH_GEO_LOW.rotateZ(Math.PI + 0.14 * Math.PI);
MOUTH_GEO_LOW.rotateX(-Math.PI / 2 + 0.2);

const FACE_MAT = new THREE.MeshStandardMaterial({
  color: '#3b220d',
  roughness: 0.55,
  metalness: 0.02,
});

const CHIP_GEO = new THREE.DodecahedronGeometry(0.045, 1);
const CHIP_GEO_LOW = new THREE.DodecahedronGeometry(0.045, 0);
const CHIP_MAT = new THREE.MeshStandardMaterial({
  color: '#4a2e14',
  roughness: 0.58,
  metalness: 0.02,
});

const CRACK_BAR_GEO = new THREE.BoxGeometry(0.56, 0.035, 0.034);
const CRACK_MAT = new THREE.MeshStandardMaterial({
  color: '#321b08',
  roughness: 0.8,
});

function createBlobShadowTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const grad = ctx.createRadialGradient(32, 32, 4, 32, 32, 32);
  grad.addColorStop(0, 'rgba(45, 25, 8, 0.36)');
  grad.addColorStop(0.55, 'rgba(45, 25, 8, 0.16)');
  grad.addColorStop(1, 'rgba(45, 25, 8, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);

  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}

const SHADOW_GEO = new THREE.PlaneGeometry(0.84, 0.84);
SHADOW_GEO.rotateX(-Math.PI / 2);

const SHADOW_MAT = new THREE.MeshBasicMaterial({
  map: createBlobShadowTexture(),
  transparent: true,
  depthWrite: false,
});

interface ChipDef {
  readonly pos: readonly [number, number, number];
  readonly rot: readonly [number, number, number];
  readonly scale: readonly [number, number, number];
}

const CHIP_DEFS: readonly ChipDef[] = [
  { pos: [-0.2, 0.285, -0.14], rot: [0.3, 0.2, 0.35], scale: [1, 0.65, 1] },
  {
    pos: [0.03, 0.288, -0.24],
    rot: [-0.35, 0.4, 0.1],
    scale: [1.08, 0.65, 0.95],
  },
  {
    pos: [0.21, 0.284, -0.11],
    rot: [0.2, -0.3, -0.35],
    scale: [0.95, 0.65, 1.05],
  },
  {
    pos: [-0.24, 0.275, 0.08],
    rot: [-0.15, 0.5, 0.4],
    scale: [1.05, 0.65, 0.92],
  },
  {
    pos: [0.23, 0.277, 0.1],
    rot: [-0.2, -0.4, -0.38],
    scale: [0.92, 0.65, 1.05],
  },
  {
    pos: [-0.14, 0.272, 0.22],
    rot: [-0.4, 0.25, 0.2],
    scale: [0.98, 0.65, 0.98],
  },
];

const CHIPS_PER_COOKIE = CHIP_DEFS.length;
const BASE_COOKIE_SLOTS = 257;

const CHIP_LOCAL_MATRICES: readonly THREE.Matrix4[] = CHIP_DEFS.map((def) => {
  const obj = new THREE.Object3D();
  obj.position.set(def.pos[0], def.pos[1], def.pos[2]);
  obj.rotation.set(def.rot[0], def.rot[1], def.rot[2]);
  obj.scale.set(def.scale[0], def.scale[1], def.scale[2]);
  obj.updateMatrix();
  return obj.matrix.clone();
});

const COOKIE_MATRIX = new THREE.Matrix4();
const FINAL_MATRIX = new THREE.Matrix4();
const SCRATCH_POS = new THREE.Vector3();
const SCRATCH_QUAT = new THREE.Quaternion();
const SCRATCH_EULER = new THREE.Euler();
const SCRATCH_SCALE = new THREE.Vector3();

function cellXZ(cell: number, size: number): readonly [number, number] {
  const halfOffset = ((size - 1) * CELL) / 2;
  const row = Math.floor(cell / size);
  const col = cell % size;
  return [col * CELL - halfOffset, row * CELL - halfOffset];
}

interface CookieUnitProps {
  readonly cell: number;
  readonly size: number;
  readonly lowQuality: boolean;
  readonly setTiltRef: (cell: number, group: THREE.Group | null) => void;
}

const CookieUnit = memo(function CookieUnit({
  cell,
  size,
  lowQuality,
  setTiltRef,
}: CookieUnitProps) {
  const [x, z] = cellXZ(cell, size);
  const tiltRef = useRef<THREE.Group | null>(null);

  useLayoutEffect(() => {
    setTiltRef(cell, tiltRef.current);
    return () => setTiltRef(cell, null);
  }, [cell, setTiltRef]);

  return (
    <group position={[x, 0, z]} dispose={null}>
      {!lowQuality && (
        <mesh
          geometry={SHADOW_GEO}
          material={SHADOW_MAT}
          position={[0, 0.004, 0]}
          dispose={null}
        />
      )}
      <group ref={tiltRef} dispose={null}>
        <mesh
          geometry={lowQuality ? COOKIE_GEO_LOW : COOKIE_GEO}
          material={COOKIE_MAT}
          dispose={null}
        />
        <mesh
          geometry={lowQuality ? EYE_GEO_LOW : EYE_GEO}
          material={FACE_MAT}
          position={[-0.088, 0.326, 0.062]}
          scale={[1, 0.65, 1]}
          dispose={null}
        />
        <mesh
          geometry={lowQuality ? EYE_GEO_LOW : EYE_GEO}
          material={FACE_MAT}
          position={[0.088, 0.326, 0.062]}
          scale={[1, 0.65, 1]}
          dispose={null}
        />
        <mesh
          geometry={lowQuality ? MOUTH_GEO_LOW : MOUTH_GEO}
          material={FACE_MAT}
          position={[0, 0.322, 0.125]}
          dispose={null}
        />
      </group>
    </group>
  );
});

export const Cookie = memo(function Cookie({
  cells,
  size,
  reducedMotion,
  quality = 'high',
  sceneKey,
  animRef,
  onError,
}: CookieProps) {
  const lowQuality = quality === 'low';
  const groupMapRef = useRef<Map<number, THREE.Group>>(new Map());
  const ghostGroupRef = useRef<THREE.Group | null>(null);
  const ghostTiltRef = useRef<THREE.Group | null>(null);
  const ghostCrackRef = useRef<THREE.Group | null>(null);
  const chipsRef = useRef<THREE.InstancedMesh | null>(null);
  const dirtyRef = useRef(true);
  const ghostWasVisibleRef = useRef(false);
  const onErrorRef = useRef(onError);

  useEffect(() => {
    onErrorRef.current = onError;
  });

  const cookieCells = useMemo(() => {
    const result: number[] = [];
    const total = Math.min(size * size, cells.length);
    for (let i = 0; i < total; i += 1) {
      if (cells[i] === 'cookie') {
        result.push(i);
      }
    }
    return result;
  }, [cells, size]);

  const slotCapacity = Math.max(BASE_COOKIE_SLOTS, size * size + 1);
  const chipCapacity = slotCapacity * CHIPS_PER_COOKIE;

  useLayoutEffect(() => {
    dirtyRef.current = true;
  }, [cookieCells, size, reducedMotion, sceneKey, quality]);

  const setTiltRef = useMemo(
    () => (cell: number, group: THREE.Group | null) => {
      if (group) {
        groupMapRef.current.set(cell, group);
      } else {
        groupMapRef.current.delete(cell);
      }
    },
    [],
  );

  useFrame(() => {
    try {
      const anim = animRef.current;
      const chips = chipsRef.current;
      if (!chips) return;

      const now = performance.now();
      const ghost = anim.wrongGhost;
      const ghostActive =
        ghost !== null && !reducedMotion && now < ghost.endTime;

      const needsUpdate =
        dirtyRef.current ||
        anim.cookieAnims.size > 0 ||
        ghostActive ||
        ghostWasVisibleRef.current;

      if (!needsUpdate) return;
      let chipIdx = 0;

      for (let i = 0; i < cookieCells.length; i += 1) {
        const cell = cookieCells[i];
        let scale = 1;

        const startTime = anim.cookieAnims.get(cell);
        if (startTime !== undefined) {
          if (reducedMotion) {
            anim.cookieAnims.delete(cell);
          } else {
            const elapsed = now - startTime;
            scale = squish(elapsed, false).scale;
            if (elapsed >= SQUISH_MS) {
              anim.cookieAnims.delete(cell);
              scale = 1;
            }
          }
        }

        const tiltGroup = groupMapRef.current.get(cell);
        if (tiltGroup) {
          tiltGroup.scale.setScalar(scale);
        }

        const [x, z] = cellXZ(cell, size);
        SCRATCH_POS.set(x, 0, z);
        SCRATCH_QUAT.identity();
        SCRATCH_SCALE.setScalar(scale);
        COOKIE_MATRIX.compose(SCRATCH_POS, SCRATCH_QUAT, SCRATCH_SCALE);

        for (
          let j = 0;
          j < CHIPS_PER_COOKIE && chipIdx < chipCapacity;
          j += 1
        ) {
          FINAL_MATRIX.multiplyMatrices(COOKIE_MATRIX, CHIP_LOCAL_MATRICES[j]);
          chips.setMatrixAt(chipIdx, FINAL_MATRIX);
          chipIdx += 1;
        }
      }

      const ghostGroup = ghostGroupRef.current;
      const ghostTilt = ghostTiltRef.current;
      const ghostCrack = ghostCrackRef.current;

      if (
        ghostGroup &&
        ghostTilt &&
        ghostCrack &&
        ghostActive &&
        ghost !== null
      ) {
        const elapsed = now - ghost.startTime;
        const { rotZ, cracked } = wobbleCrack(elapsed, false);
        const crackProgress = cracked
          ? Math.min(
              1,
              Math.max(0, (elapsed - WOBBLE_MS) / (WRONG_GHOST_MS - WOBBLE_MS)),
            )
          : 0;
        const ghostScale = 1 - 0.28 * crackProgress;
        const ghostY = -0.05 * crackProgress;
        const [gx, gz] = cellXZ(ghost.cell, size);

        ghostGroup.visible = true;
        ghostGroup.position.set(gx, 0, gz);
        ghostTilt.position.set(0, ghostY, 0);
        ghostTilt.rotation.set(0, 0, rotZ);
        ghostTilt.scale.setScalar(ghostScale);
        ghostCrack.visible = cracked;
        ghostWasVisibleRef.current = true;

        SCRATCH_POS.set(gx, ghostY, gz);
        SCRATCH_EULER.set(0, 0, rotZ);
        SCRATCH_QUAT.setFromEuler(SCRATCH_EULER);
        SCRATCH_SCALE.setScalar(ghostScale);
        COOKIE_MATRIX.compose(SCRATCH_POS, SCRATCH_QUAT, SCRATCH_SCALE);

        for (
          let j = 0;
          j < CHIPS_PER_COOKIE && chipIdx < chipCapacity;
          j += 1
        ) {
          FINAL_MATRIX.multiplyMatrices(COOKIE_MATRIX, CHIP_LOCAL_MATRICES[j]);
          chips.setMatrixAt(chipIdx, FINAL_MATRIX);
          chipIdx += 1;
        }
      } else {
        if (ghostGroup) ghostGroup.visible = false;
        if (ghostCrack) ghostCrack.visible = false;
        ghostWasVisibleRef.current = false;
      }

      chips.count = chipIdx;
      chips.instanceMatrix.needsUpdate = true;
      dirtyRef.current = false;
    } catch {
      onErrorRef.current();
    }
  });

  return (
    <group dispose={null}>
      {cookieCells.map((cell) => (
        <CookieUnit
          key={cell}
          cell={cell}
          size={size}
          lowQuality={lowQuality}
          setTiltRef={setTiltRef}
        />
      ))}

      <group ref={ghostGroupRef} visible={false} dispose={null}>
        {!lowQuality && (
          <mesh
            geometry={SHADOW_GEO}
            material={SHADOW_MAT}
            position={[0, 0.004, 0]}
            dispose={null}
          />
        )}
        <group ref={ghostTiltRef} dispose={null}>
          <mesh
            geometry={lowQuality ? COOKIE_GEO_LOW : COOKIE_GEO}
            material={COOKIE_MAT}
            dispose={null}
          />
          <mesh
            geometry={lowQuality ? EYE_GEO_LOW : EYE_GEO}
            material={FACE_MAT}
            position={[-0.088, 0.326, 0.062]}
            scale={[1, 0.65, 1]}
            dispose={null}
          />
          <mesh
            geometry={lowQuality ? EYE_GEO_LOW : EYE_GEO}
            material={FACE_MAT}
            position={[0.088, 0.326, 0.062]}
            scale={[1, 0.65, 1]}
            dispose={null}
          />
          <mesh
            geometry={lowQuality ? MOUTH_GEO_LOW : MOUTH_GEO}
            material={FACE_MAT}
            position={[0, 0.322, 0.125]}
            dispose={null}
          />
          <group ref={ghostCrackRef} visible={false} dispose={null}>
            <mesh
              geometry={CRACK_BAR_GEO}
              material={CRACK_MAT}
              position={[0, 0.322, -0.02]}
              rotation={[0, 0.38, 0]}
              dispose={null}
            />
            <mesh
              geometry={CRACK_BAR_GEO}
              material={CRACK_MAT}
              position={[0.03, 0.322, 0.03]}
              rotation={[0, -0.52, 0]}
              scale={[0.55, 1, 0.85]}
              dispose={null}
            />
          </group>
        </group>
      </group>

      <instancedMesh
        key={`chips-${chipCapacity}-${quality}`}
        ref={chipsRef}
        args={[lowQuality ? CHIP_GEO_LOW : CHIP_GEO, CHIP_MAT, chipCapacity]}
        frustumCulled={false}
      />
    </group>
  );
});
