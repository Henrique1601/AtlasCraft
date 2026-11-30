import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { App } from './App';

describe('AtlasCraft App', () => {
  it('renderiza sidebar com perfil, locais, etiquetas, unidades e dropzone', async () => {
    render(<App />);
    expect(screen.getByText('Hbs')).toBeTruthy();
    expect(screen.getByText('Locais')).toBeTruthy();
    expect(screen.getByText('Etiquetas')).toBeTruthy();
    expect(screen.getByText('Unidades')).toBeTruthy();
    expect(screen.getByText('Dropzone')).toBeTruthy();

    await waitFor(() => {
      expect(screen.getByText('Program Files')).toBeTruthy();
    });

    // Barra contextual de seleção ao marcar "Selecionar todos"
    fireEvent.click(screen.getByLabelText('Selecionar todos'));
    expect(screen.getByTestId('selection-bar')).toBeTruthy();
  });

  it('abre dropdown do perfil, Configurações (temas/densidade) e Command Palette', async () => {
    render(<App />);
    fireEvent.click(screen.getByLabelText('Menu do Perfil'));
    expect(screen.getByText('Configurações')).toBeTruthy();
    fireEvent.click(screen.getByText('Configurações'));
    expect(screen.getByText('Cor de destaque')).toBeTruthy();
    expect(screen.getByText('Densidade da lista')).toBeTruthy();
    fireEvent.click(screen.getByText('Fechar'));

    fireEvent.click(screen.getAllByLabelText('Comandos')[0]);
    expect(screen.getByPlaceholderText('Digite um comando...')).toBeTruthy();
    fireEvent.keyDown(screen.getByPlaceholderText('Digite um comando...'), { key: 'Escape' });

    expect(screen.queryByTestId('pane-right')).toBeNull();
    fireEvent.click(screen.getByLabelText('Painel Duplo'));
    expect(screen.getByTestId('pane-right')).toBeTruthy();
  });
});
