# Levi Almeida · Landing Page

Landing page pessoal de design gráfico, no ar em **[levialmeida.com.br](https://www.levialmeida.com.br)**.

Feita em HTML, CSS e JavaScript puros, sem framework, com design tokens próprios, tema escuro ("Noite") e página de briefing com envio de formulário.

## Estrutura

| Pasta / arquivo | O que é |
|---|---|
| `wireframe/` | Código-fonte da página (onde se edita) |
| `dist/` | Versão publicada do site, gerada a partir do `wireframe/` |
| `dist/briefing/` | Página de briefing para novos clientes |
| `publicar.py` | Script que monta o `dist/` e publica o site |
| `COPY - LP Levi Almeida.md` | Textos da página |

## Rodar localmente

Abra `dist/index.html` no navegador, ou sirva a pasta:

```bash
python -m http.server --directory dist
```
