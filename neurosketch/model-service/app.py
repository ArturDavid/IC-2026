"""Serviço de inferência: recebe uma imagem e devolve os atributos de organização espacial."""
import os
import secrets
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Any, TypedDict

import joblib
from fastapi import FastAPI, File, Header, HTTPException, UploadFile
from PIL import Image, UnidentifiedImageError

import features as F

ROOT = Path(__file__).resolve().parent.parent
MODEL_PATH = Path(os.getenv("MODEL_PATH", ROOT / "dataset" / "models" / "model.joblib"))
MODEL_TOKEN = os.getenv("MODEL_TOKEN")


class ModelBundle(TypedDict):
    feature_version: int
    keys: list[str]
    models: dict[str, Any]
    trained_on: int


state: dict[str, ModelBundle | None] = {"bundle": None}


@asynccontextmanager
async def lifespan(_app: FastAPI):
    if MODEL_PATH.exists():
        bundle = joblib.load(MODEL_PATH)
        if bundle["feature_version"] != F.FEATURE_VERSION:
            raise RuntimeError("Modelo treinado com outra versão das medidas. Rode train.py de novo.")
        state["bundle"] = bundle
    yield


app = FastAPI(lifespan=lifespan)


@app.get("/health")
def health():
    b = state["bundle"]
    return {"ok": True, "model_loaded": b is not None, "trained_on": b["trained_on"] if b else 0}


@app.post("/predict")
def predict(file: UploadFile = File(...), x_model_token: str | None = Header(default=None)):
    if MODEL_TOKEN and not secrets.compare_digest(x_model_token or "", MODEL_TOKEN):
        raise HTTPException(401, "Acesso não autorizado.")
    bundle = state["bundle"]
    if bundle is None:
        raise HTTPException(503, "Modelo não carregado. Treine com train.py primeiro.")
    try:
        img = Image.open(file.file)
        img.load()
    except (UnidentifiedImageError, OSError):
        raise HTTPException(400, "Arquivo não é uma imagem válida.")
    x = F.extract(img).reshape(1, -1)
    if not x.any():
        raise HTTPException(422, "Não encontrei um desenho nessa imagem.")
    attributes = []
    for key in bundle["keys"]:
        est = bundle["models"][key]
        proba = est.predict_proba(x)[0]
        classes = [str(c) for c in est.classes_]
        probabilities = {c: round(float(p), 4) for c, p in zip(classes, proba)}
        value = max(probabilities, key=lambda class_name: probabilities[class_name])
        attributes.append({"key": key, "value": value, "probabilities": probabilities})
    return {"attributes": attributes}
