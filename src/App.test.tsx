import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import App from './App.tsx';

it('renders the title', () => {
  render(<App />);
  expect(screen.getByText('Crumb Tray')).toBeInTheDocument();
});
