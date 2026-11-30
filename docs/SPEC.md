# 📋 Especificação Técnica (PRD) — AtlasCraft v1

## 1. Visão Geral
**AtlasCraft** é um gerenciador de arquivos moderno para Windows construído do zero (clean-room, licença MIT) com **Tauri v2 (Rust + React/TypeScript)**, inspirado na arquitetura modular e responsiva do Atlas File Manager.

## 2. Arquitetura (Ponytail & Separação de Responsabilidades)
```text
AtlasCraft/
├── src/                    # Frontend React + TypeScript (UI, abas, dual-pane, preview)
├── src-tauri/              # Backend Rust (Tauri v2)
│   ├── src/
│   │   ├── fs_ops.rs       # Listagem, cópia, move, delete, propriedades, watcher (notify)
│   │   ├── search.rs       # Indexador e busca rápida (rusqlite / walkdir)
│   │   ├── archive.rs      # Compactação e extração (ZIP, 7z, RAR)
│   │   ├── cloud.rs        # Wrapper assíncrono para rclone (remotes, list, sync)
│   │   └── win_shell.rs    # Integração Windows (ícones, atalho Win+E opcional, abrir terminal)
│   └── icons/              # Ícone próprio exclusivo (.ico, .png, .icns)
├── docs/
│   ├── SPEC.md             # Esta especificação
│   └── brain/              # Segundo Cérebro (INDEX.md, DECISIONS.md, GOTCHAS.md)
```

## 3. Fases de Entrega (DAG)
- **Fase A (Fundação & Core Explorer):** Scaffold Tauri v2 + ícone próprio + layout dual-pane com abas + listagem de diretórios/unidades + operações básicas de arquivo + preview (imagem/texto/código) + testes unitários em Rust e Vitest.
- **Fase B (Busca Instantânea):** Indexador incremental em SQLite (`rusqlite`) + barra de busca global (`Ctrl+P` / `Ctrl+F`).
- **Fase C (Compactação & Nuvem):** Extração/compactação (ZIP/7z/RAR) e painel de nuvem integrado via `rclone`.
- **Fase D (Integração Windows & Release):** Extração de ícones do shell, helper opcional `Win+E`, empacotamento MSIX/NSIS e GitHub Release.
