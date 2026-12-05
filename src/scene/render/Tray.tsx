import { useThree } from '@react-three/fiber';
import { memo, useLayoutEffect } from 'react';
import * as THREE from 'three';
import type { ResolvedTheme } from '../../lib/theme.ts';
import { CELL, RIM, TRAY_THICKNESS } from '../model/constants.ts';

export interface TrayProps {
  readonly size: number;
  readonly theme?: ResolvedTheme;
}

const TRAY_UNIT_BOX = new THREE.BoxGeometry(1, 1, 1);

const TRAY_BASE_MAT = new THREE.MeshStandardMaterial({
  color: '#6b4423',
  roughness: 0.8,
  metalness: 0.05,
});

const TRAY_RIM_MAT = new THREE.MeshStandardMaterial({
  color: '#8f5d32',
  roughness: 0.65,
  metalness: 0.08,
});

const TRAY_COLORS: Record<
  ResolvedTheme,
  { readonly base: string; readonly rim: string }
> = {
  light: { base: '#6b4423', rim: '#8f5d32' },
  dark: { base: '#4a2d16', rim: '#684020' },
};

const RIM_COVERAGE = 0.92;
const RIM_LIP_ABOVE_TRAY = 0.07;
const DOUGH_DEPTH = 0.05;

export const Tray = memo(function Tray({ size, theme = 'light' }: TrayProps) {
  const invalidate = useThree((s) => s.invalidate);

  useLayoutEffect(() => {
    const palette = TRAY_COLORS[theme];
    TRAY_BASE_MAT.color.set(palette.base);
    TRAY_RIM_MAT.color.set(palette.rim);
    invalidate();
  }, [theme, invalidate]);
  const gridSpan = size * CELL;
  const rimWidth = RIM * RIM_COVERAGE * CELL;
  const outerSpan = gridSpan + 2 * rimWidth;
  const railOffset = gridSpan / 2 + rimWidth / 2;

  const baseHeight = Math.max(0.05, TRAY_THICKNESS - DOUGH_DEPTH);
  const baseY = -TRAY_THICKNESS + baseHeight / 2;

  const railHeight = TRAY_THICKNESS + RIM_LIP_ABOVE_TRAY;
  const railY = -TRAY_THICKNESS + railHeight / 2;

  return (
    <group dispose={null}>
      <mesh
        geometry={TRAY_UNIT_BOX}
        material={TRAY_BASE_MAT}
        position={[0, baseY, 0]}
        scale={[outerSpan - 0.002, baseHeight, outerSpan - 0.002]}
        dispose={null}
      />
      <mesh
        geometry={TRAY_UNIT_BOX}
        material={TRAY_RIM_MAT}
        position={[0, railY, -railOffset]}
        scale={[outerSpan, railHeight, rimWidth]}
        dispose={null}
      />
      <mesh
        geometry={TRAY_UNIT_BOX}
        material={TRAY_RIM_MAT}
        position={[0, railY, railOffset]}
        scale={[outerSpan, railHeight, rimWidth]}
        dispose={null}
      />
      <mesh
        geometry={TRAY_UNIT_BOX}
        material={TRAY_RIM_MAT}
        position={[-railOffset, railY, 0]}
        scale={[rimWidth, railHeight, gridSpan]}
        dispose={null}
      />
      <mesh
        geometry={TRAY_UNIT_BOX}
        material={TRAY_RIM_MAT}
        position={[railOffset, railY, 0]}
        scale={[rimWidth, railHeight, gridSpan]}
        dispose={null}
      />
    </group>
  );
});
