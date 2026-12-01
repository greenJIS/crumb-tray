import { render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { markSceneBroken, resetWebglForTests } from '../lib/webgl.ts';
import type { TrayScenePropsShape } from '../scene/types.ts';
import {
  getTraySceneRenderCount,
  mockWebgl,
  resetTraySceneStub,
  setTraySceneThrow,
  triggerFailure,
  triggerFirstFrame,
  triggerRestored,
} from '../test/traySceneStub.tsx';
import { SceneLayer } from './SceneLayer.tsx';

vi.mock('../scene/TrayScene.tsx', () => import('../test/traySceneStub.tsx'));

function makeProps(
  overrides: Partial<TrayScenePropsShape> = {},
): TrayScenePropsShape {
  return {
    cells: ['empty', 'empty', 'empty', 'empty'],
    regions: [0, 0, 1, 1],
    size: 2,
    status: 'playing',
    reducedMotion: false,
    sceneKey: 'easy-1',
    seed: 42,
    hidden: false,
    onFirstFrame: vi.fn(),
    onFailure: vi.fn(),
    onRestored: vi.fn(),
    ...overrides,
  };
}

describe('SceneLayer', () => {
  beforeEach(() => {
    resetTraySceneStub();
    mockWebgl();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('mounts TrayScene lazily and forwards triggerFirstFrame to onFirstFrame', async () => {
    const props = makeProps();
    render(<SceneLayer {...props} />);

    const scene = await screen.findByTestId('scene');
    expect(scene).toBeInTheDocument();

    triggerFirstFrame();
    expect(props.onFirstFrame).toHaveBeenCalledTimes(1);
    expect(props.onFailure).not.toHaveBeenCalled();
  });

  it('calls onFailure("error") and never renders scene when hasWebGL() is false', async () => {
    vi.restoreAllMocks();
    resetWebglForTests();
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);

    const props = makeProps();
    render(<SceneLayer {...props} />);

    await waitFor(() => {
      expect(props.onFailure).toHaveBeenCalledWith('error');
    });
    expect(props.onFailure).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('scene')).not.toBeInTheDocument();
    expect(getTraySceneRenderCount()).toBe(0);
  });

  it('calls onFailure("error") and never renders the stub when isSceneBroken() is true before mount', async () => {
    markSceneBroken();

    const props = makeProps();
    render(<SceneLayer {...props} />);

    await waitFor(() => {
      expect(props.onFailure).toHaveBeenCalledWith('error');
    });
    expect(props.onFailure).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('scene')).not.toBeInTheDocument();
    expect(getTraySceneRenderCount()).toBe(0);
  });

  it('catches a render throw from the stub via SceneErrorBoundary and calls onFailure("error")', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    setTraySceneThrow(true);

    const props = makeProps();
    render(<SceneLayer {...props} />);

    await waitFor(() => {
      expect(props.onFailure).toHaveBeenCalledWith('error');
    });
    expect(props.onFailure).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('scene')).not.toBeInTheDocument();
  });

  it('forwards triggerFailure("lost") and triggerRestored() to callbacks', async () => {
    const props = makeProps();
    render(<SceneLayer {...props} />);

    await screen.findByTestId('scene');

    triggerFailure('lost');
    expect(props.onFailure).toHaveBeenCalledWith('lost');

    triggerRestored();
    expect(props.onRestored).toHaveBeenCalledTimes(1);
  });

  it('catches a rejected dynamic import via SceneErrorBoundary and calls onFailure("error")', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.resetModules();
    vi.doMock('../scene/TrayScene.tsx', () => {
      throw new Error('x');
    });

    const { SceneLayer: FreshSceneLayer } = await import('./SceneLayer.tsx');
    const props = makeProps();
    render(<FreshSceneLayer {...props} />);

    await waitFor(() => {
      expect(props.onFailure).toHaveBeenCalledWith('error');
    });
    expect(props.onFailure).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('scene')).not.toBeInTheDocument();
  });
});
