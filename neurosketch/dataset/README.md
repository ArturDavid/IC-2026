# Dataset

As imagens originais (JPG) ficam fora do projeto, na sua máquina. Aqui ficam:

- `labels.csv` – uma linha por desenho anotado: arquivo, `group` (o par H/S do mesmo desenho) e os 5 atributos.
- `prepare.py` – converte a exportação do CVAT (`annotations.xml`) em `labels.csv`.
- `models/model.joblib` – modelo treinado; `models/report.json` – métricas da validação cruzada.

Valores usados: `centralizado`, `repeticao`, `sobreposicao` = `sim`/`nao`; `ocupacao_folha` = `baixo`/`medio`/`alto`; `concentracao` = `concentrado`/`disperso`.

Para acrescentar um atributo novo: marque no CVAT, inclua o nome em `ATTR_KEYS` e `KEYS` (em `prepare.py` e `model-service/train.py`) e em `server/src/catalog.json`.
