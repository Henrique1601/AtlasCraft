# Changelog

Todas as mudanças notáveis do **AtlasCraft** são documentadas neste arquivo.

## [0.8.0] - 2026-11-30

### Added
- **Menu de Contexto Nativo do Windows (`IContextMenu`):** Botão direito em arquivos e pastas agora abre o menu completo do Windows Explorer (`Abrir com...`, `7-Zip`, `WinRAR`, `VS Code`, `Propriedades`, `Recortar`, `Copiar`, `Excluir`) via `show_native_context_menu` em `win_shell.rs`.
- **Fallback / Menu AtlasCraft:** `Shift + Botão Direito` (ou modo navegador) continua abrindo o menu rápido do AtlasCraft com Etiquetas.

## [0.7.0] - 2026-11-30

### Changed & Added (Fidelidade 1:1 ao Atlas)
- **Rótulos Reais de Volume:** `list_drives()` agora lê o rótulo do disco via Win32 `GetVolumeInformationW` (ex.: `Crucial m2`, `C:\`).
- **Lixeira Navegável:** `list_recycle_bin()` via `trash::os_limited::list()` ao clicar em `Lixeira` na sidebar.
- **Miniaturas Inline na Lista:** Arquivos de imagem exibem miniatura `17×17px` direto na linha da lista, com cache em memória.
- **Ícones por Categoria & Tipos Amigáveis:** Ícones específicos para `.zip/.rar/.7z` (amarelo), vídeos (azul), aplicativos, áudio e textos amigáveis (`Aplicativo`, `Arquivo Compactado`, `Imagem`, `Vídeo`, `Documento`, `Código`).
- **Datas ISO & Alinhamento:** Formato `YYYY-MM-DD HH:MM`, `Tamanho` alinhado à direita e botões separados Lista / Grade / Painel Duplo na pill flutuante.
- **Perfis Completos:** Opções de Alternar, Duplicar, Renomear e Criar Perfil no dropdown.

## [0.6.0] - 2026-11-30

### Added
- **Etiquetas (Tags) Reais em SQLite:** Módulos `tags.rs` (`set_file_tag`, `remove_file_tag`, `list_tagged_files`) com menu de contexto e filtro direto na sidebar.
- **Propriedades (`Alt+Enter`) & SHA-256:** Cálculo recursivo de tamanho de pastas e hash SHA-256 em background (`get_item_properties`).
- **Barra Contextual de Seleção & Clipboard (`Ctrl+C`/`Ctrl+X`/`Ctrl+V`):** Barra flutuante ao selecionar itens + copiar/recortar/colar entre pastas e abas.
- **Comparação de Pastas (Diff):** Destaque visual de diferenças entre painel esquerdo e direito.
- **Miniaturas Reais no Modo Grade & Preview de Mídia:** Thumbnails em cache no Grid View + player de áudio/vídeo e visualizador de PDF no Inspetor.
- **Perfis Isolados & Personalização:** Criação e troca de perfis com favoritos/rotas/temas próprios (`blue`, `emerald`, `amber`, `violet`) e densidade (`Confortável` / `Compacta`).
- **Auto-Indexação:** Indexação automática em background de `Downloads` e `Documentos` ao iniciar.

## [0.5.0] - 2026-11-29

### Changed & Added
- **Redesign Grafite Neutro (Estilo Atlas):** Nova paleta `#121316` / `#18191c` / `#222429` com destaque azul `#3b82f6`.
- **Sidebar Recolhível & Ajustável:** Largura redimensionável por arraste, seções colapsáveis (`Locais`, `Favoritos`, `Etiquetas`, `Unidades` com barra de uso e espaço livre) e atalho `Ctrl+Alt+B`.
- **Perfil com Dropdown:** Avatar + nome (`Hbs`) com menu de Perfis, Configurações (`Ctrl+,`), Barra 'Ir para' (`Ctrl+K`), Paleta de Comandos (`Ctrl+Shift+P`), Inspetor (`Ctrl+I`) e Sobre.
- **Dropzone:** Área na base da sidebar para segurar arquivos enquanto navega para outra pasta.
- **Abas Integradas & Pills Flutuantes:** Abas no topo ao lado dos controles de janela + pills flutuantes inferiores com busca rápida, contagem de pastas/arquivos e alternador Lista/Grade/Painel Duplo.

## [0.4.0] - 2026-11-29

### Added
- **Janela Frameless & Header Minimalista:** Remoção da barra padrão do Windows (`decorations: false`) com controles Minimizar/Maximizar/Fechar integrados e área arrastável.
- **Command Palette (`Ctrl+K`):** Acesso rápido por teclado a todas as ações do gerenciador.
- **Histórico de Navegação (`←` / `→` / `Alt+←` / `Alt+→`):** Navegação por histórico em cada aba + `Ctrl+T`, `Ctrl+W` e `Tab`.
- **Modo Grade (Grid View) & Virtualização:** Alternância Lista/Grade por aba e virtualização automática em pastas grandes (`>150` itens).
- **Drag & Drop entre Painéis:** Arraste arquivos de um painel para o outro para copiar.
- **Barra de Status Rica & Animações:** Espaço livre em disco (`GetDiskFreeSpaceExW`), soma de bytes selecionados e micro-interações `ac-pop-in`.

## [0.3.0] - 2026-11-29

### Added
- **Arquitetura Modular & Design System:** Componentes `FilePane`, `Sidebar` e `PreviewPanel` com CSS estruturado e estados de hover/foco.
- **Sidebar & Favoritos:** Acesso rápido a `Desktop`, `Downloads`, `Documentos`, `Unidades`, `Favoritos` fixados e `Nuvem (rclone)`.
- **Breadcrumbs (`Ctrl+L`), Colunas Ordenáveis & Multi-seleção:** Navegação por segmentos clicáveis, ordenação por Nome/Tipo/Tamanho/Modificado e seleção múltipla (`Ctrl+Click`, `Shift+Click`, `Ctrl+A`).
- **Menu de Contexto & Toasts:** Menu de botão direito completo e notificações visuais de sucesso/erro.
- **Transferência Async + Undo (`Ctrl+Z`):** Cópia assíncrona com progresso/cancelamento, watcher multi-painel com debounce e histórico de desfazer.
- **Nuvem `rclone` Navegável & Bulk Rename:** Navegação e cópia em remotes `rclone` + renomeação em lote.
- **System Tray & `--win-e-helper`:** Ícone na bandeja do Windows com menu rápido e suporte à flag `--win-e-helper`.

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
