import { vi } from 'vitest';
import type { TrayScenePropsShape } from '../scene/types.ts';

interface StubState {
  latestProps: TrayScenePropsShape | null;
  renderCount: number;
  shouldThrowOnRender: boolean;
}

const stubState: StubState = {
  latestProps: null,
  renderCount: 0,
  shouldThrowOnRender: false,
};

function recordRender(props: TrayScenePropsShape): void {
  stubState.renderCount += 1;
  stubState.latestProps = props;
}

// eslint-disable-next-line react-refresh/only-export-components
export function resetTraySceneStub(): void {
  stubState.latestProps = null;
  stubState.renderCount = 0;
  stubState.shouldThrowOnRender = false;
}

// eslint-disable-next-line react-refresh/only-export-components
export function getTraySceneRenderCount(): number {
  return stubState.renderCount;
}

// eslint-disable-next-line react-refresh/only-export-components
export function getLatestTraySceneProps(): TrayScenePropsShape | null {
  return stubState.latestProps;
}

// eslint-disable-next-line react-refresh/only-export-components
export function setTraySceneThrow(shouldThrow: boolean): void {
  stubState.shouldThrowOnRender = shouldThrow;
}

// eslint-disable-next-line react-refresh/only-export-components
export function triggerFirstFrame(): void {
  stubState.latestProps?.onFirstFrame();
}

// eslint-disable-next-line react-refresh/only-export-components
export function triggerFailure(reason: 'lost' | 'error'): void {
  stubState.latestProps?.onFailure(reason);
}

// eslint-disable-next-line react-refresh/only-export-components
export function triggerRestored(): void {
  stubState.latestProps?.onRestored();
}

// eslint-disable-next-line react-refresh/only-export-components
export function triggerLowFps(): void {
  stubState.latestProps?.onLowFps?.();
}

// eslint-disable-next-line react-refresh/only-export-components
export function mockWebgl() {
  const fakeContext = {
    getExtension: (name: string) =>
      name === 'WEBGL_lose_context' ? { loseContext: () => {} } : null,
  };
  return vi
    .spyOn(HTMLCanvasElement.prototype, 'getContext')
    .mockImplementation(((contextId: string) =>
      contextId === 'webgl2' || contextId === 'webgl'
        ? fakeContext
        : null) as unknown as typeof HTMLCanvasElement.prototype.getContext);
}

export default function TraySceneStub(props: TrayScenePropsShape) {
  recordRender(props);
  if (stubState.shouldThrowOnRender) {
    throw new Error('TrayScene stub render error');
  }
  return <div data-testid="scene" />;
}
