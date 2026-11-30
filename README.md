<p align="center">
  <img src="public/icon.svg" width="120" alt="AtlasCraft Logo" />
</p>

<h1 align="center">AtlasCraft</h1>

<p align="center">
  Gerenciador de arquivos moderno de painel duplo para Windows, construído em <strong>Tauri v2 + Rust + React/TypeScript</strong>.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/version-0.1.0-6366f1" alt="Version" />
  <img src="https://img.shields.io/badge/license-MIT-22c55e" alt="License" />
  <img src="https://img.shields.io/badge/stack-Tauri%20v2%20%7C%20Rust%20%7C%20React-18181b" alt="Stack" />
</p>

---

## ✨ Funcionalidades

- **Painel Duplo & Abas:** Navegação rápida lado a lado com múltiplas abas e filtro instantâneo.
- **Preview Integrado:** Visualização rápida de arquivos de texto e metadados sem sair do gerenciador.
- **Operações de Arquivo em Rust:** Criação de pastas, cópia recursiva entre painéis, renomeação, exclusão e abertura no terminal/app padrão.
- **Busca Indexada (`Ctrl+P`):** Indexação local em SQLite (`rusqlite` + `walkdir`) para busca instantânea.
- **Compactação & Extração:** Suporte nativo para `.zip` e integração com `UnRAR` / `7z` para `.rar` e `.7z`.
- **Nuvem via `rclone`:** Listagem de remotes e diretórios em nuvem configurados no `rclone`.
- **Integração Windows:** Suporte a registro de helper para atalho `Win+E`.

---

## 🧱 Arquitetura

```text
AtlasCraft/
├── src/                    # Frontend React + TypeScript
├── src-tauri/              # Backend Rust (Tauri v2)
│   └── src/
│       ├── fs_ops.rs       # Operações de sistema de arquivos e unidades
│       ├── search.rs       # Indexador e busca SQLite
│       ├── archive.rs      # Compactação e extração (ZIP/RAR/7z)
│       ├── cloud.rs        # Integração rclone
│       └── win_shell.rs    # Terminal, shell e helper Win+E
└── docs/                   # Especificação e Segundo Cérebro
```

---

## 🚀 Como Rodar Localmente

```bash
npm install
npm run test
npm run tauri dev
```

Para gerar o executável e instaladores (`.msi` / `-setup.exe`):

```bash
npm run tauri build
```

---

## 📄 Licença

Distribuído sob a licença [MIT](LICENSE).
