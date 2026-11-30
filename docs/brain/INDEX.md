# 🧠 AtlasCraft — Segundo Cérebro (Índice)

Projeto: **AtlasCraft** — Gerenciador de arquivos moderno para Windows inspirado no **Atlas File Manager** (`CuberLabs.AtlasFileManager_0.1.8.0`).

## 📚 Mapa de Conhecimento
- [[DECISIONS]] — Decisões arquiteturais (ADRs) e escolhas de stack.
- [[GOTCHAS]] — Lições da engenharia reversa, armadilhas e restrições técnicas.

## 🔍 Evidências de Engenharia Reversa (Atlas 0.1.8.0)
- **Linguagem/Runtime:** Rust (`tokio`, `rayon`, `notify`, `rusqlite`, `accesskit`).
- **Arquitetura Multi-Processo:**
  - `atlas.exe` (72,44 MB) — App principal.
  - `atlas-search-service.exe` (0,63 MB) — Indexação e busca.
  - `atlas-cloud-extension.exe` (4,68 MB) — Integração cloud.
  - `atlas-icon-extension.exe` (3,67 MB) — Extração de ícones/thumbnails.
  - `rclone.exe` (75,15 MB) — Conectores de nuvem.
  - `UnRAR.exe` (0,53 MB) — Descompactação RAR.
- **Empacotamento:** MSIX (`Windows.FullTrustApplication`, `runFullTrust`, `AppExecutionAlias`, `StartupTask` para `Win+E`).
- **Licença de referência:** AGPL-3.0-or-later (código oficial disponível em `https://atlasfm.modhyt.org/source-code`).
