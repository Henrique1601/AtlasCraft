import { render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { App } from './App';

describe('AtlasCraft App', () => {
  it('renderiza o gerenciador dual-pane com unidades e preview', async () => {
    render(<App />);
    expect(screen.getByText('AtlasCraft')).toBeTruthy();
    expect(screen.getByText('Painel Duplo')).toBeTruthy();
    expect(screen.getAllByText('Preview').length).toBeGreaterThanOrEqual(1);

    await waitFor(() => {
      expect(screen.getAllByText('Program Files').length).toBeGreaterThanOrEqual(1);
    });
  });
});
