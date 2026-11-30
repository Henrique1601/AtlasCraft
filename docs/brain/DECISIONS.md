# 🏛️ Decisões Arquiteturais (ADRs) — AtlasCraft

## ADR-001: Princípios Base (Kit Universal)
- **Status:** Ativo
- **Decisão:** Adotar Segundo Cérebro (`docs/brain/`), princípio **Ponytail** (mínimo código necessário, zero overengineering), **TDD / Verification Loop** e ícone próprio exclusivo desde o primeiro release.

## ADR-002: Stack Tecnológica (Tauri v2 + Rust + React/TypeScript)
- **Status:** Aprovado (via `/grill-me`)
- **Decisão:** Construir o **AtlasCraft** em **Tauri v2** (backend Rust + frontend React/TypeScript) em modelo **clean-room** (licença própria/MIT), inspirado na arquitetura multi-serviço do Atlas File Manager.
- **Justificativa:** Combina performance nativa em Rust (`tokio`, `notify`, `rusqlite`, `rayon`) para I/O, indexação e watch de arquivos com agilidade de UI moderna em React/TypeScript.

## ADR-003: Escopo Completo v1 (Módulos)
1. **Core Explorer:** Abas, painel duplo (dual-pane), navegação por teclado, preview rápido.
2. **Search Engine:** Índice local em SQLite (`rusqlite`) + busca instantânea em background.
3. **Cloud Connector:** Integração modular via `rclone` (executado como sidecar/processo isolado).
4. **Archive Engine:** Compactação e extração (ZIP/7z/RAR via crates nativos + binário auxiliar quando necessário).
5. **Windows Shell & Shortcut:** Helper opcional para atalho `Win+E` e integração com menu de contexto.
