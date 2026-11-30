import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { App } from './App';

describe('AtlasCraft App', () => {
  it('renderiza o gerenciador dual-pane com unidades e preview', async () => {
    render(<App />);
    expect(screen.getByText('AtlasCraft')).toBeTruthy();
    expect(screen.getByText('Painel Duplo')).toBeTruthy();
    expect(screen.getByText('Renomear')).toBeTruthy();
    expect(screen.getByText('Mover')).toBeTruthy();
    expect(screen.getAllByText('Preview').length).toBeGreaterThanOrEqual(1);

    await waitFor(() => {
      expect(screen.getAllByText('Program Files').length).toBeGreaterThanOrEqual(1);
    });
  });

  it('abre modal de Nova Pasta e modal de Busca Global', async () => {
    render(<App />);
    fireEvent.click(screen.getByText('Nova Pasta'));
    expect(screen.getByText('Confirmar')).toBeTruthy();
    fireEvent.click(screen.getByText('Cancelar'));

    fireEvent.click(screen.getByText('Buscar'));
    expect(screen.getByPlaceholderText('Buscar arquivos indexados...')).toBeTruthy();
  });
});
