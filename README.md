# IC-2026

Repositório da iniciação científica desenvolvida com orientação da Professora Suely. Aqui ficam reunidos os materiais e projetos relacionados ao trabalho.

## Projeto em destaque: NeuroSketch

O [NeuroSketch](./neurosketch/) é uma aplicação experimental para analisar a organização espacial de desenhos infantis. A pessoa envia uma imagem e recebe estimativas de centralização, ocupação da folha, concentração, repetição e sobreposição.

### Como funciona

```text
Interface web (React + Vite)
          │
          ▼
API (Node.js + Express)
          │
          ▼
Serviço de análise (Python + FastAPI)
```

O serviço Python extrai medidas visuais e usa um modelo treinado para classificar os atributos. A interface também pode funcionar em modo de demonstração, sem o serviço do modelo.

### Começar

Consulte o [guia do NeuroSketch](./neurosketch/README.md) para instalar dependências, executar a aplicação no Windows ou publicar os serviços no Render.

## Estrutura

- [`neurosketch/`](./neurosketch/) — aplicação, documentação e configuração de deploy.
- [`neurosketch/dataset/`](./neurosketch/dataset/) — instruções e ferramentas para preparar anotações e treinar o modelo.

## Uso responsável

O NeuroSketch é experimental: seus resultados são apoio à análise e não substituem avaliação profissional. Imagens enviadas são processadas pela aplicação; não inclua nomes ou outros dados que identifiquem crianças. Consulte os detalhes de privacidade e as limitações no [README do projeto](./neurosketch/README.md).

Arquivos locais, credenciais e dados brutos não devem ser enviados ao GitHub. O `.gitignore` do projeto ajuda a evitar esse envio; revise sempre os arquivos antes de fazer push.
