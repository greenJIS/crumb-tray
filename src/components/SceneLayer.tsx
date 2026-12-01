import { Suspense, lazy, memo, useCallback, useEffect, useRef } from 'react';
import { hasWebGL, isSceneBroken } from '../lib/webgl.ts';
import type { TrayScenePropsShape } from '../scene/types.ts';
import { SceneErrorBoundary } from './SceneErrorBoundary.tsx';

const LazyTrayScene = lazy(() => import('../scene/TrayScene.tsx'));

export const SceneLayer = memo(function SceneLayer(props: TrayScenePropsShape) {
  const { onFailure } = props;
  const unavailable = isSceneBroken() || !hasWebGL();
  const notifiedRef = useRef(false);

  useEffect(() => {
    if (unavailable && !notifiedRef.current) {
      notifiedRef.current = true;
      onFailure('error');
    }
  }, [unavailable, onFailure]);

  const handleBoundaryError = useCallback(() => {
    onFailure('error');
  }, [onFailure]);

  if (unavailable) {
    return null;
  }

  return (
    <SceneErrorBoundary onError={handleBoundaryError}>
      <Suspense fallback={null}>
        <LazyTrayScene {...props} />
      </Suspense>
    </SceneErrorBoundary>
  );
});
