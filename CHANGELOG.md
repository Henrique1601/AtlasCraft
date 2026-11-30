# Changelog

Todas as mudanças notáveis do **AtlasCraft** são documentadas neste arquivo.

## [0.1.0] - 2026-11-29

### Added
- Interface dual-pane com abas, seletor de unidades, filtro rápido e preview de texto (`React + TypeScript`).
- Backend nativo em Rust (`Tauri v2`) com listagem de drives/diretórios, cópia recursiva, renomeação, criação de pastas e exclusão.
- Busca indexada em SQLite (`rusqlite` + `walkdir`) com atalho `Ctrl+P`.
- Compactação/extração `.zip` nativa e integração `.rar`/`.7z`.
- Listagem de remotes em nuvem via `rclone`.
- Abertura de terminal e toggle de helper `Win+E` no Windows.
- Instaladores `.msi` e NSIS `-setup.exe` com ícone próprio.
