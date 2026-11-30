# ⚠️ Gotchas & Armadilhas Conhecidas

## Engenharia Reversa — Atlas File Manager (0.1.8.0)
1. **Licença AGPL-3.0:** Se reutilizar código diretamente do `atlas-0.1.8-source.zip`, qualquer distribuição derivada exige código aberto sob AGPL-3.0. Para projeto proprietário ou MIT/Apache, implementar do zero (clean-room) usando apenas os aprendizados arquiteturais.
2. **Isolamento de processos:** Thumbnails, ícones de shell do Windows e indexação pesada travam a UI se rodarem na thread principal; manter workers/processos separados evita congelamentos.
3. **Atalho `Win+E`:** No Windows, substituir o Explorer no `Win+E` requer helper em startup (`StartupTask` ou registro) com privilégios adequados.
