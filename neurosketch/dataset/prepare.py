"""Converte a exportação do CVAT (annotations.xml) em dataset/labels.csv.

Uso:
  python prepare.py --xml annotations.xml --images pasta/com/os/jpgs

Só entram imagens que têm tag. Rode de novo sempre que exportar mais anotações.
A coluna `group` identifica o par H/S do mesmo desenho: o treino usa isso para
nunca deixar um lado do par no treino e o outro na validação.
"""
import argparse
import csv
import os
import sys
import xml.etree.ElementTree as ET
from pathlib import Path

HERE = Path(__file__).resolve().parent

# nome do atributo no CVAT -> chave interna
ATTR_KEYS = {
    "centralizado": "centralizado",
    "repetição de padrão/objetos": "repeticao",
    "ocupação dafolha": "ocupacao_folha",  # grafia atual no CVAT
    "ocupação da folha": "ocupacao_folha",
    "concentração do desenho": "concentracao",
    "sobreposição": "sobreposicao",
}
KEYS = ["centralizado", "repeticao", "ocupacao_folha", "concentracao", "sobreposicao"]
VALUES = {"true": "sim", "false": "nao", "médio": "medio"}  # normaliza valores


def group_of(filename: str) -> str:
    stem = Path(filename).stem
    return stem.rsplit("-", 1)[0]  # remove o sufixo -H / -S


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--xml", required=True)
    ap.add_argument("--images", required=True)
    ap.add_argument("--out", default=str(HERE / "labels.csv"))
    args = ap.parse_args()

    root = ET.parse(args.xml).getroot()
    rows, skipped_untagged, missing_files, incomplete = [], 0, 0, 0
    for im in root.findall("image"):
        tag = im.find("tag")
        if tag is None:
            skipped_untagged += 1
            continue
        name = os.path.basename(im.get("name"))
        if not (Path(args.images) / name).exists():
            missing_files += 1
            continue
        found = {}
        for a in tag.findall("attribute"):
            key = ATTR_KEYS.get(a.get("name"))
            if key:
                found[key] = VALUES.get(a.text, a.text)
        if set(found) != set(KEYS):
            incomplete += 1
            continue
        rows.append({"file": name, "group": group_of(name), **found})

    with open(args.out, "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=["file", "group", *KEYS])
        w.writeheader()
        w.writerows(rows)

    print(f"{len(rows)} imagens anotadas -> {args.out}")
    print(f"sem tag (ignoradas): {skipped_untagged} | arquivo ausente: {missing_files} | atributos incompletos: {incomplete}")
    if not rows:
        sys.exit("Nenhuma imagem anotada encontrada.")


if __name__ == "__main__":
    main()
