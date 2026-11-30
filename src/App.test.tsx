import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { App } from './App';

describe('AtlasCraft App', () => {
  it('renderiza sidebar com perfil, locais, unidades e dropzone', async () => {
    render(<App />);
    expect(screen.getByText('Hbs')).toBeTruthy();
    expect(screen.getByText('Locais')).toBeTruthy();
    expect(screen.getByText('Unidades')).toBeTruthy();
    expect(screen.getByText('Dropzone')).toBeTruthy();

    await waitFor(() => {
      expect(screen.getByText('Program Files')).toBeTruthy();
    });
  });

  it('abre dropdown do perfil, Command Palette e alterna Painel Duplo', async () => {
    render(<App />);
    fireEvent.click(screen.getByLabelText('Menu do Perfil'));
    expect(screen.getByText('Configurações')).toBeTruthy();
    expect(screen.getByText('Sobre')).toBeTruthy();

    fireEvent.click(screen.getAllByLabelText('Comandos')[0]);
    expect(screen.getByPlaceholderText('Digite um comando...')).toBeTruthy();
    fireEvent.keyDown(screen.getByPlaceholderText('Digite um comando...'), { key: 'Escape' });

    expect(screen.queryByTestId('pane-right')).toBeNull();
    fireEvent.click(screen.getByLabelText('Painel Duplo'));
    expect(screen.getByTestId('pane-right')).toBeTruthy();
  });
});
