import { act, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { setMatchMedia } from '../test/setup.ts';
import { useReducedMotion } from './useReducedMotion.ts';

function Probe() {
  const reduced = useReducedMotion();
  return <div data-testid="reduced">{String(reduced)}</div>;
}

describe('useReducedMotion', () => {
  it('is false by default', () => {
    render(<Probe />);
    expect(screen.getByTestId('reduced')).toHaveTextContent('false');
  });

  it('re-renders to true when setMatchMedia(true) fires', () => {
    render(<Probe />);
    expect(screen.getByTestId('reduced')).toHaveTextContent('false');

    act(() => {
      setMatchMedia(true);
    });

    expect(screen.getByTestId('reduced')).toHaveTextContent('true');

    act(() => {
      setMatchMedia(false);
    });

    expect(screen.getByTestId('reduced')).toHaveTextContent('false');
  });

  it('reads true immediately when reduced motion is already active', () => {
    setMatchMedia(true);
    render(<Probe />);
    expect(screen.getByTestId('reduced')).toHaveTextContent('true');
  });
});
