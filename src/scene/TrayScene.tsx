import {
  addAfterEffect,
  Canvas,
  type RootState,
  useFrame,
  useThree,
} from '@react-three/fiber';
import {
  type CSSProperties,
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { GraphicsQuality } from '../game/settings.ts';
import type { CellState, GameStatus } from '../game/types.ts';
import type { ResolvedTheme } from '../lib/theme.ts';
import { cameraFit } from './model/cameraFit.ts';
import {
  CRUMB_STAGGER_MS,
  SETTLE_MS,
  SPRINKLE_LIFE_MS,
  SQUISH_MS,
  WRONG_GHOST_MS,
} from './model/constants.ts';
import { diffCells } from './model/diffCells.ts';
import { Cookie } from './render/Cookie.tsx';
import { Crumbs } from './render/Crumbs.tsx';
import { Dough } from './render/Dough.tsx';
import { Sprinkles } from './render/Sprinkles.tsx';
import { Tray } from './render/Tray.tsx';
import {
  type SceneAnimState,
  useSceneFrames,
} from './render/useSceneFrames.ts';
import type { TrayScenePropsShape } from './types.ts';

const GL_CONFIG = { alpha: true };
const CANVAS_DPR: [number, number] = [1, 2];
const CANVAS_STYLE: CSSProperties = { pointerEvents: 'none' };
const HIDDEN_STYLE: CSSProperties = { visibility: 'hidden' };

interface CanvasSize {
  readonly width: number;
  readonly height: number;
}

interface PrevSnapshot {
  cells: readonly CellState[] | null;
  sceneKey: string | null;
  status: GameStatus | null;
}

function applyCameraFit(
  camera: RootState['camera'],
  size: number,
  width: number,
  height: number,
): void {
  if (width <= 0 || height <= 0) return;
  const fit = cameraFit(size, width, height);
  camera.zoom = fit.zoom;
  camera.position.set(fit.position[0], fit.position[1], fit.position[2]);
  camera.near = fit.near;
  camera.far = fit.far;
  camera.lookAt(fit.target[0], fit.target[1], fit.target[2]);
  camera.updateProjectionMatrix();
}

interface SceneContentProps {
  readonly cells: readonly CellState[];
  readonly regions: readonly number[];
  readonly size: number;
  readonly status: GameStatus;
  readonly reducedMotion: boolean;
  readonly theme: ResolvedTheme;
  readonly quality: GraphicsQuality;
  readonly sceneKey: string;
  readonly seed: number;
  readonly canvasW: number;
  readonly canvasH: number;
  readonly onFirstFrame: () => void;
  readonly onFailure: (reason: 'lost' | 'error') => void;
  readonly onRestored: () => void;
  readonly onLowFps?: () => void;
}

function SceneContent({
  cells,
  regions,
  size,
  status,
  reducedMotion,
  theme,
  quality,
  sceneKey,
  seed,
  canvasW,
  canvasH,
  onFirstFrame,
  onFailure,
  onRestored,
  onLowFps,
}: SceneContentProps) {
  const gl = useThree((s) => s.gl);
  const camera = useThree((s) => s.camera);
  const r3fSize = useThree((s) => s.size);
  const invalidate = useThree((s) => s.invalidate);

  const callbacksRef = useRef({ onFirstFrame, onFailure, onRestored });
  const failedRef = useRef(false);
  const frameRenderedRef = useRef(false);
  const firstFrameSentRef = useRef(false);

  const prevSnapshotRef = useRef<PrevSnapshot>({
    cells: null,
    sceneKey: null,
    status: null,
  });

  const animRef = useRef<SceneAnimState>({
    cookieAnims: new Map(),
    crumbAnims: new Map(),
    wrongGhost: null,
    sprinkleBurst: null,
  });

  useEffect(() => {
    callbacksRef.current = { onFirstFrame, onFailure, onRestored };
  });

  const handleFrameError = useCallback(() => {
    if (failedRef.current) return;
    failedRef.current = true;
    callbacksRef.current.onFailure('error');
  }, []);

  const { begin, clear } = useSceneFrames(
    handleFrameError,
    quality === 'high',
    onLowFps,
  );

  useEffect(() => {
    const w = canvasW > 0 ? canvasW : r3fSize.width;
    const h = canvasH > 0 ? canvasH : r3fSize.height;
    if (w <= 0 || h <= 0) return;

    applyCameraFit(camera, size, w, h);
    invalidate();
  }, [
    camera,
    invalidate,
    size,
    canvasW,
    canvasH,
    r3fSize.width,
    r3fSize.height,
  ]);

  useEffect(() => {
    const canvas = gl.domElement;

    const handleLost = (event: Event) => {
      event.preventDefault();
      failedRef.current = true;
      callbacksRef.current.onFailure('lost');
    };

    const handleRestored = () => {
      failedRef.current = false;
      frameRenderedRef.current = false;
      firstFrameSentRef.current = false;
      callbacksRef.current.onRestored();
      invalidate();
    };

    canvas.addEventListener('webglcontextlost', handleLost);
    canvas.addEventListener('webglcontextrestored', handleRestored);

    return () => {
      canvas.removeEventListener('webglcontextlost', handleLost);
      canvas.removeEventListener('webglcontextrestored', handleRestored);
      try {
        if (!gl.getContext()?.isContextLost()) {
          gl.forceContextLoss();
        }
      } catch {
        // Ignore teardown context loss failures when WebGL context is already gone.
      }
    };
  }, [gl, invalidate]);

  useEffect(() => {
    return addAfterEffect(() => {
      if (
        !firstFrameSentRef.current &&
        frameRenderedRef.current &&
        !failedRef.current
      ) {
        firstFrameSentRef.current = true;
        callbacksRef.current.onFirstFrame();
      }
    });
  }, []);

  useFrame(() => {
    try {
      frameRenderedRef.current = true;
    } catch {
      handleFrameError();
    }
  });

  useLayoutEffect(() => {
    const now = performance.now();
    const prev = prevSnapshotRef.current;
    const anim = animRef.current;
    const transitions = diffCells(prev.cells, cells, prev.sceneKey, sceneKey);

    if (prev.sceneKey !== sceneKey) {
      clear();
      anim.cookieAnims.clear();
      anim.crumbAnims.clear();
      anim.wrongGhost = null;
      anim.sprinkleBurst = null;
    } else if (anim.wrongGhost !== null && now >= anim.wrongGhost.endTime) {
      anim.wrongGhost = null;
    }

    if (status !== 'won') {
      if (anim.sprinkleBurst !== null) {
        clear();
      }
      anim.sprinkleBurst = null;
    } else if (
      prev.sceneKey === sceneKey &&
      prev.status === 'playing' &&
      status === 'won'
    ) {
      anim.sprinkleBurst = { startTime: now, seed };
      begin(reducedMotion ? 0 : SPRINKLE_LIFE_MS);
    } else if (anim.sprinkleBurst !== null && !reducedMotion) {
      const remaining = SPRINKLE_LIFE_MS - (now - anim.sprinkleBurst.startTime);
      if (remaining > 0) {
        begin(remaining);
      }
    }

    if (reducedMotion) {
      clear();
      anim.cookieAnims.clear();
      anim.crumbAnims.clear();
      anim.wrongGhost = null;
    } else {
      for (const cell of anim.cookieAnims.keys()) {
        if (cells[cell] !== 'cookie') {
          anim.cookieAnims.delete(cell);
        }
      }
      for (const cell of anim.crumbAnims.keys()) {
        if (cells[cell] !== 'crumb') {
          anim.crumbAnims.delete(cell);
        }
      }
      if (
        anim.wrongGhost !== null &&
        cells[anim.wrongGhost.cell] !== 'locked'
      ) {
        anim.wrongGhost = null;
      }

      let maxCrumbOrder = 0;
      for (let i = 0; i < transitions.length; i += 1) {
        const tr = transitions[i];
        if (tr.kind === 'cookieIn') {
          anim.cookieAnims.set(tr.cell, now);
          begin(SQUISH_MS);
        } else if (tr.kind === 'crumbIn') {
          anim.crumbAnims.set(tr.cell, { startTime: now, order: tr.order });
          if (tr.order > maxCrumbOrder) {
            maxCrumbOrder = tr.order;
          }
        } else if (tr.kind === 'wrong') {
          anim.wrongGhost = {
            cell: tr.cell,
            startTime: now,
            endTime: now + WRONG_GHOST_MS,
          };
          begin(WRONG_GHOST_MS);
        }
      }

      if (maxCrumbOrder > 0) {
        begin((maxCrumbOrder - 1) * CRUMB_STAGGER_MS + SETTLE_MS);
      }
    }

    prevSnapshotRef.current = { cells, sceneKey, status };
    invalidate();
  }, [
    cells,
    size,
    status,
    reducedMotion,
    sceneKey,
    seed,
    begin,
    clear,
    invalidate,
  ]);

  useEffect(() => {
    invalidate();
  }, [theme, quality, invalidate]);

  const isDark = theme === 'dark';
  const lowQuality = quality === 'low';

  return (
    <>
      <ambientLight
        intensity={(isDark ? 1.35 : 1.8) + (lowQuality ? 0.3 : 0)}
        color={isDark ? '#ffe8cc' : '#fff9f0'}
      />
      {!lowQuality && (
        <hemisphereLight
          args={[
            isDark ? '#ffe6c8' : '#fffdf7',
            isDark ? '#5c3a1e' : '#b98b60',
            isDark ? 0.45 : 0.6,
          ]}
        />
      )}
      <directionalLight
        position={[6, 12, 8]}
        intensity={isDark ? 1.25 : 1.6}
        color={isDark ? '#ffd9b0' : '#fff5e4'}
      />
      {!lowQuality && (
        <directionalLight
          position={[-6, 8, -5]}
          intensity={isDark ? 0.35 : 0.45}
          color={isDark ? '#e8c6a0' : '#ffebd6'}
        />
      )}

      <Tray size={size} theme={theme} />
      <Dough regions={regions} size={size} />
      <Cookie
        cells={cells}
        size={size}
        reducedMotion={reducedMotion}
        quality={quality}
        sceneKey={sceneKey}
        animRef={animRef}
        onError={handleFrameError}
      />
      <Crumbs
        cells={cells}
        size={size}
        seed={seed}
        reducedMotion={reducedMotion}
        quality={quality}
        sceneKey={sceneKey}
        animRef={animRef}
        onError={handleFrameError}
      />
      <Sprinkles
        status={status}
        reducedMotion={reducedMotion}
        quality={quality}
        sceneKey={sceneKey}
        animRef={animRef}
        onError={handleFrameError}
      />
    </>
  );
}

const TrayScene = memo(function TrayScene({
  cells,
  regions,
  size,
  status,
  reducedMotion,
  theme = 'light',
  quality = 'high',
  sceneKey,
  seed,
  hidden,
  onFirstFrame,
  onFailure,
  onRestored,
  onLowFps,
}: TrayScenePropsShape) {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const [canvasSize, setCanvasSize] = useState<CanvasSize>({
    width: 0,
    height: 0,
  });

  const latestMetaRef = useRef({ size, fitW: 320, fitH: 320 });
  const fitW = canvasSize.width > 0 ? canvasSize.width : 320;
  const fitH = canvasSize.height > 0 ? canvasSize.height : 320;

  useEffect(() => {
    latestMetaRef.current = { size, fitW, fitH };
  });

  useEffect(() => {
    const el = wrapperRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;

    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const { width, height } = entry.contentRect;
      if (width > 0 && height > 0) {
        setCanvasSize((prev) =>
          prev.width === width && prev.height === height
            ? prev
            : { width, height },
        );
      }
    });

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const initialCamera = useMemo(() => {
    const fit = cameraFit(size, fitW, fitH);
    return {
      zoom: fit.zoom,
      position: fit.position,
      near: fit.near,
      far: fit.far,
    };
  }, [size, fitW, fitH]);

  const handleCreated = useCallback((state: RootState) => {
    const {
      size: currentSize,
      fitW: fallbackW,
      fitH: fallbackH,
    } = latestMetaRef.current;
    const w = state.size.width > 0 ? state.size.width : fallbackW;
    const h = state.size.height > 0 ? state.size.height : fallbackH;
    applyCameraFit(state.camera, currentSize, w, h);
    state.invalidate();
  }, []);

  return (
    <div
      ref={wrapperRef}
      aria-hidden="true"
      tabIndex={-1}
      className="pointer-events-none size-full"
      style={hidden ? HIDDEN_STYLE : undefined}
    >
      <Canvas
        frameloop="demand"
        dpr={quality === 'low' ? 1 : CANVAS_DPR}
        orthographic
        gl={GL_CONFIG}
        style={CANVAS_STYLE}
        camera={initialCamera}
        onCreated={handleCreated}
      >
        <SceneContent
          cells={cells}
          regions={regions}
          size={size}
          status={status}
          reducedMotion={reducedMotion}
          theme={theme}
          quality={quality}
          sceneKey={sceneKey}
          seed={seed}
          canvasW={canvasSize.width}
          canvasH={canvasSize.height}
          onFirstFrame={onFirstFrame}
          onFailure={onFailure}
          onRestored={onRestored}
          onLowFps={onLowFps}
        />
      </Canvas>
    </div>
  );
});

export default TrayScene;
