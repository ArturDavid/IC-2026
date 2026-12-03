# NeuroSketch

O usuário envia (ou fotografa) um desenho/garatuja infantil e o app mostra a análise da **organização espacial**: centralização, ocupação da folha, concentração, repetição e sobreposição, cada uma com a confiança do modelo.

```
web/            React + Vite (interface)
server/         Node + Express (API, textos do catálogo, escolha do motor de análise)
model-service/  Python + FastAPI (extrai medidas da imagem e classifica)
dataset/        labels.csv, prepare.py e o modelo treinado em models/
```

## Rodar localmente no Windows

Instale Python 3.10 ou mais recente e Node.js. Abra três terminais PowerShell na pasta `neurosketch`, onde ficam `model-service`, `server` e `web`. Mantenha os terminais abertos enquanto usar a aplicação.

**Terminal 1 — serviço do modelo:**

```powershell
py -3 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r model-service\requirements.txt
.\.venv\Scripts\python.exe -m uvicorn --app-dir model-service app:app --host 127.0.0.1 --port 8000
```

**Terminal 2 — API:**

```powershell
Set-Location .\server
npm ci
$env:DETECTOR = "http"
$env:MODEL_URL = "http://localhost:8000"
npm start
```

**Terminal 3 — interface web:**

```powershell
Set-Location .\web
npm ci
npm run dev
```

Abra o endereço mostrado pelo Vite, normalmente `http://localhost:5173`. A interface encaminha as chamadas da API pela porta `3001`; o serviço do modelo usa a porta `8000`.

Para conferir a inicialização, em outro PowerShell execute `Invoke-RestMethod http://localhost:8000/health` e `Invoke-RestMethod http://localhost:3001/api/health`. O serviço Python deve informar `model_loaded: True` e a API deve informar `ready: True`.

**Somente para experimentar a interface:** não é necessário iniciar o serviço Python. No terminal da API, use o modo de demonstração:

```powershell
Set-Location .\server
npm ci
$env:DETECTOR = "mock"
Remove-Item Env:MODEL_URL -ErrorAction SilentlyContinue
npm start
```

O modo de demonstração retorna resultados simulados, não análises do modelo. O indicador no topo mostra "Modelo ativo", "Modo demo" ou "Modelo offline".

## Cadastro e login

Ao abrir a interface, crie uma conta com nome, e-mail e senha de pelo menos 8 caracteres. Depois, use o mesmo e-mail e senha para entrar. A sessão fica em um cookie protegido e é encerrada pelo botão **Sair**.

As contas são salvas localmente em `server/data/users.json`; as senhas são armazenadas com hash e não em texto aberto. Esse arquivo é ignorado pelo Git. As sessões ficam na memória do servidor e terminam quando a API reinicia. Antes de publicar ou usar múltiplas instâncias, substitua o armazenamento de contas e sessões por um banco de dados persistente e compartilhado.

## Hospedar no Render

O arquivo `render.yaml` configura a interface e a API como um serviço e o modelo como outro. O token entre eles é gerado pelo Render; a interface não o recebe.

1. Envie o conteúdo da pasta `neurosketch/` para um repositório no GitHub. Se o repositório contiver a pasta externa toda, informe `neurosketch/render.yaml` como caminho do Blueprint.
2. No [Render](https://dashboard.render.com/), escolha **New > Blueprint**, conecte o repositório e confirme o deploy.
3. Quando os dois serviços estiverem prontos, abra a URL do serviço `neurosketch`.

O Blueprint usa instâncias gratuitas para facilitar testes. Elas podem desligar após 15 minutos sem tráfego e levar cerca de um minuto para acordar; o primeiro acesso depois de um tempo parado pode demorar. Os limites e a disponibilidade do plano gratuito podem mudar. Não use essa configuração gratuita para um serviço crítico.

Para deixar de hospedar, exclua no painel os serviços `neurosketch` e `neurosketch-model` (e o grupo de variáveis `neurosketch-model-auth` se não for mais usar). Só desconectar o GitHub ou apagar o Blueprint não garante que os serviços já criados foram removidos.

O serviço do modelo exige um token compartilhado que o Blueprint gera e guarda no Render; a API o acessa pelo endereço interno da rede privada. As fotos enviadas são processadas pelo serviço e não são gravadas pelo app; ainda assim, elas passam pela hospedagem. Evite enviar imagens com informações que identifiquem uma criança.

## Preparar para publicar no GitHub

O `.gitignore` exclui arquivos `.env`, chaves locais, ambientes virtuais, dependências baixadas e, por padrão, `dataset/labels.csv`, exportações do CVAT e pastas locais de imagens. As anotações ficam fora do repositório para reduzir o risco de publicar dados associados aos desenhos. O modelo treinado `dataset/models/model.joblib` continua incluído porque o deploy precisa dele; atualmente tem cerca de 8 MB.

O `render.yaml` não contém o valor do token: o Render o gera ao criar o Blueprint. Não coloque tokens reais no código ou no README. Antes do primeiro `git push`, confira `git status` e revise os arquivos que serão enviados. O `.gitignore` ajuda a evitar inclusões acidentais, mas não impede alguém de forçar um arquivo com `git add -f`.

O Blueprint configura os dois serviços no plano gratuito do Render. Publicar o código no GitHub, por si só, não cria serviços pagos; no Render, confira o plano selecionado no painel e não faça upgrade se quiser manter o uso gratuito. Planos, limites e condições dos provedores podem mudar.

## Treinar de novo (quando houver mais anotações)

1. Exporte o job do CVAT em "CVAT for images 1.1" (`annotations.xml`).
2. `cd dataset && python prepare.py --xml annotations.xml --images <pasta com os .jpg>`
   Só imagens com tag entram. Gera `labels.csv`.
3. `cd model-service && python train.py --images <pasta com os .jpg>`
   Imprime as métricas por atributo e salva `dataset/models/model.joblib` e `report.json`.
4. Reinicie o `uvicorn`.

Use a mesma versão do scikit-learn para treinar e servir. Se trocar, treine de novo.

## Como funciona e o que esperar

Cada imagem vira 68 medidas de layout (cobertura de tinta, posição e dispersão, ocupação em grades, número e tamanho de objetos, periodicidade, mistura de cores). Um classificador por atributo usa essas medidas. A escolha do modelo e as métricas vêm de validação cruzada em 5 partes, sem separar os dois lados de um par H/S.

Resultado atual (1.003 desenhos anotados). O ponto de comparação é sempre responder a classe mais comum:

| Atributo | F1 macro | Ponto de comparação | Observação |
|---|---|---|---|
| Ocupação da folha | 0,80 | 0,25 | melhor atributo |
| Repetição | 0,70 | 0,47 | acerta 98% dos "sim", só 33% dos "não" |
| Centralização | 0,66 | 0,43 | |
| Concentração | 0,64 | 0,45 | acerta 43% dos "concentrado" |
| Sobreposição | 0,56 | 0,47 | acerta só 22% dos "sim": fraco |

A confiança mostrada vem de modelos com classes balanceadas, então é uma indicação relativa, não uma probabilidade calibrada. Os números ficam melhores com mais anotações (hoje só 27% das imagens têm tag). Para ir além, o próximo passo é uma rede neural pré-treinada ajustada nos seus desenhos, que pede GPU ou Colab.

## Contrato da API

`POST /api/analyze` (multipart, campo `image`):

```json
{
  "id": "…", "provider": "http", "demo": false, "latencyMs": 190,
  "attributes": [
    { "key": "ocupacao_folha", "name": "Ocupação da folha", "description": "…",
      "value": "alto", "valueLabel": "Alta", "confidence": 0.79,
      "options": [ { "value": "baixo", "label": "Baixa", "probability": 0.02 }, … ] }
  ]
}
```

## Textos e novos atributos

Os nomes e descrições exibidos ficam em `server/src/catalog.json`. As descrições são textos de exemplo escritos a partir dos nomes dos atributos: revise com o critério real da sua anotação. Para outro motor (ONNX, rede neural), crie um arquivo em `server/src/detectors/` que devolva `[{ key, value, probabilities }]` e registre em `index.js`.

## Cuidados

São imagens de crianças: não inclua nome ou foto da criança nas imagens, e armazene só o necessário. O app não guarda as fotos enviadas. O resultado é apoio à análise e não substitui avaliação profissional.
