import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { App } from './App';

describe('AtlasCraft App', () => {
  it('renderiza sidebar, dual-pane com breadcrumbs e preview', async () => {
    render(<App />);
    expect(screen.getByText('AtlasCraft')).toBeTruthy();
    expect(screen.getByText('Acesso Rápido')).toBeTruthy();
    expect(screen.getByText('Painel Duplo')).toBeTruthy();
    expect(screen.getByText('Renomear')).toBeTruthy();
    expect(screen.getByText('Mover')).toBeTruthy();
    expect(screen.getAllByText('Preview').length).toBeGreaterThanOrEqual(1);

    await waitFor(() => {
      expect(screen.getAllByText('Program Files').length).toBeGreaterThanOrEqual(1);
    });
  });

  it('abre modal de Nova Pasta, Busca Global e alterna Painel Duplo', async () => {
    render(<App />);
    fireEvent.click(screen.getByText('Nova Pasta'));
    expect(screen.getByText('Confirmar')).toBeTruthy();
    fireEvent.click(screen.getByText('Cancelar'));

    fireEvent.click(screen.getByText('Buscar'));
    expect(screen.getByPlaceholderText('Buscar arquivos indexados...')).toBeTruthy();

    expect(screen.getByTestId('pane-right')).toBeTruthy();
    fireEvent.click(screen.getByText('Painel Duplo'));
    expect(screen.queryByTestId('pane-right')).toBeNull();
  });
});
