"""Treina um classificador por atributo e salva dataset/models/model.joblib.

Uso:
  python prepare.py ...                      # (em dataset/) gera labels.csv
  python train.py --images pasta/com/os/jpgs

Avaliação: validação cruzada em 5 partes, agrupada por par H/S (sem vazamento).
As métricas honestas ficam em dataset/models/report.json.
"""
import argparse
import csv
import json
from pathlib import Path

import joblib
import numpy as np
from PIL import Image
from sklearn.dummy import DummyClassifier
from sklearn.ensemble import HistGradientBoostingClassifier, RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import balanced_accuracy_score, f1_score, recall_score
from sklearn.model_selection import GroupKFold, cross_val_predict
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

import features as F

ROOT = Path(__file__).resolve().parent.parent
KEYS = ["centralizado", "repeticao", "ocupacao_folha", "concentracao", "sobreposicao"]


def candidates():
    return {
        "logreg": make_pipeline(StandardScaler(), LogisticRegression(C=0.3, max_iter=3000, class_weight="balanced")),
        "rf": RandomForestClassifier(n_estimators=300, min_samples_leaf=2, class_weight="balanced_subsample", n_jobs=2, random_state=0),
        "hgb": HistGradientBoostingClassifier(max_depth=3, learning_rate=0.06, max_iter=200, class_weight="balanced", random_state=0),
    }


def load_features(rows, images_dir, cache):
    if cache.exists():
        z = np.load(cache, allow_pickle=True)
        if int(z["version"]) == F.FEATURE_VERSION and list(z["files"]) == [r["file"] for r in rows]:
            return z["X"]
    X = np.stack([F.extract(Image.open(Path(images_dir) / r["file"])) for r in rows])
    np.savez(cache, X=X, files=np.array([r["file"] for r in rows]), version=F.FEATURE_VERSION)
    return X


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--images", required=True)
    ap.add_argument("--labels", default=str(ROOT / "dataset" / "labels.csv"))
    ap.add_argument("--folds", type=int, default=5)
    args = ap.parse_args()

    rows = list(csv.DictReader(open(args.labels, encoding="utf-8")))
    groups = np.array([r["group"] for r in rows])
    out_dir = ROOT / "dataset" / "models"
    out_dir.mkdir(parents=True, exist_ok=True)
    X = load_features(rows, args.images, out_dir / "features_cache.npz")
    print(f"{len(rows)} imagens, {len(set(groups))} grupos, {X.shape[1]} medidas\n")

    cv = GroupKFold(n_splits=args.folds)
    models, classes, report = {}, {}, {}
    for key in KEYS:
        y = np.array([r[key] for r in rows])
        classes[key] = sorted(set(y))
        base_pred = cross_val_predict(DummyClassifier(strategy="most_frequent"), X, y, cv=cv, groups=groups)
        best = None
        for name, est in candidates().items():
            pred = cross_val_predict(est, X, y, cv=cv, groups=groups)
            f1 = f1_score(y, pred, average="macro")
            if best is None or f1 > best[1]:
                best = (name, f1, pred)
        name, f1, pred = best
        report[key] = {
            "model": name,
            "classes": classes[key],
            "support": {c: int((y == c).sum()) for c in classes[key]},
            "macro_f1": round(f1, 3),
            "balanced_accuracy": round(balanced_accuracy_score(y, pred), 3),
            "accuracy": round(float((pred == y).mean()), 3),
            "recall_per_class": {c: round(float(r), 3) for c, r in zip(classes[key], recall_score(y, pred, labels=classes[key], average=None))},
            "baseline_macro_f1": round(f1_score(y, base_pred, average="macro"), 3),
            "baseline_accuracy": round(float((base_pred == y).mean()), 3),
        }
        r = report[key]
        print(f"{key:15s} {name:6s} F1 {r['macro_f1']:.3f} (baseline {r['baseline_macro_f1']:.3f}) | "
              f"acc. balanceada {r['balanced_accuracy']:.3f} | recall {r['recall_per_class']}")
        models[key] = candidates()[name].fit(X, y)  # modelo final usa todas as anotadas

    joblib.dump({"feature_version": F.FEATURE_VERSION, "keys": KEYS, "classes": classes,
                 "models": models, "trained_on": len(rows)}, out_dir / "model.joblib")
    (out_dir / "report.json").write_text(json.dumps({"trained_on": len(rows), "cv_folds": args.folds,
                                                     "attributes": report}, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"\nSalvo em {out_dir / 'model.joblib'}")


if __name__ == "__main__":
    main()
