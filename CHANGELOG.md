# Changelog

Todas as mudanças notáveis do **AtlasCraft** são documentadas neste arquivo.

## [0.2.0] - 2026-11-29

### Added
- **Lixeira Segura (`trash`):** Exclusão agora envia arquivos e pastas para a Lixeira do Windows em vez de apagar permanentemente.
- **Mover entre Painéis (`F6`):** Comando `move_item` no Rust (com fallback entre unidades) e botão na barra superior.
- **Renomear (`F2`) & Modais Integrados:** Substituição de `prompt`/`confirm` por modais no tema escuro do AtlasCraft.
- **Preview de Imagens:** Suporte a `.png`, `.jpg`, `.jpeg`, `.webp`, `.gif`, `.bmp` e `.svg` no painel de preview.
- **Navegação por Teclado:** Setas `↑`/`↓`, `Enter`, `Backspace`, `F2`, `F5`, `F6`, `Delete` e `Ctrl+P`.
- **File Watcher (`notify`):** Atualização automática da aba ativa quando arquivos mudam no disco.

## [0.1.0] - 2026-11-29

### Added
- Interface dual-pane com abas, seletor de unidades, filtro rápido e preview de texto (`React + TypeScript`).
- Backend nativo em Rust (`Tauri v2`) com listagem de drives/diretórios, cópia recursiva, renomeação, criação de pastas e exclusão.
- Busca indexada em SQLite (`rusqlite` + `walkdir`) com atalho `Ctrl+P`.
- Compactação/extração `.zip` nativa e integração `.rar`/`.7z`.
- Listagem de remotes em nuvem via `rclone`.
- Abertura de terminal e toggle de helper `Win+E` no Windows.
- Instaladores `.msi` e NSIS `-setup.exe` com ícone próprio.
