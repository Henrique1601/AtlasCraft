import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { App } from './App';

describe('AtlasCraft App', () => {
  it('renderiza sidebar, dual-pane com breadcrumbs e preview', async () => {
    render(<App />);
    expect(screen.getByText('AtlasCraft')).toBeTruthy();
    expect(screen.getByText('Acesso Rápido')).toBeTruthy();
    expect(screen.getByLabelText('Painel Duplo')).toBeTruthy();
    expect(screen.getByLabelText('Renomear')).toBeTruthy();
    expect(screen.getByLabelText('Mover')).toBeTruthy();
    expect(screen.getAllByText('Preview').length).toBeGreaterThanOrEqual(1);

    await waitFor(() => {
      expect(screen.getAllByText('Program Files').length).toBeGreaterThanOrEqual(1);
    });
  });

  it('abre modal de Nova Pasta, Command Palette e alterna Painel Duplo', async () => {
    render(<App />);
    fireEvent.click(screen.getByLabelText('Nova Pasta'));
    expect(screen.getByText('Confirmar')).toBeTruthy();
    fireEvent.click(screen.getByText('Cancelar'));

    fireEvent.click(screen.getByLabelText('Comandos'));
    expect(screen.getByPlaceholderText('Digite um comando...')).toBeTruthy();
    fireEvent.keyDown(screen.getByPlaceholderText('Digite um comando...'), { key: 'Escape' });

    expect(screen.getByTestId('pane-right')).toBeTruthy();
    fireEvent.click(screen.getByLabelText('Painel Duplo'));
    expect(screen.queryByTestId('pane-right')).toBeNull();
  });
});
