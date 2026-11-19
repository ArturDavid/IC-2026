"""Medidas de layout calculadas a partir da imagem de um desenho.

Usado tanto no treino quanto no serviço. Se mudar algo aqui, aumente
FEATURE_VERSION e treine de novo (o serviço recusa modelos de outra versão).
"""
import numpy as np
from PIL import Image
from scipy import ndimage as ndi
from numpy.typing import NDArray
from typing import cast

FEATURE_VERSION = 1
WIDTH = 256
INK_THRESHOLD = 45.0  # distância de cor ao "papel" para considerar tinta


def _grid_density(mask, n):
    h, w = mask.shape
    ys = np.linspace(0, h, n + 1).astype(int)
    xs = np.linspace(0, w, n + 1).astype(int)
    out = np.zeros((n, n))
    for i in range(n):
        for j in range(n):
            cell = mask[ys[i]:ys[i + 1], xs[j]:xs[j + 1]]
            out[i, j] = cell.mean() if cell.size else 0.0
    return out


def _autocorr_peak(profile):
    p = profile - profile.mean()
    if p.std() < 1e-9:
        return 0.0
    ac = np.correlate(p, p, mode="full")[len(p) - 1:]
    ac = ac / ac[0]
    lo = max(3, len(p) // 40)
    return float(ac[lo:len(p) // 2].max())


def _measure(img: Image.Image):
    img = img.convert("RGB")
    w0, h0 = img.size
    img = img.resize((WIDTH, max(1, round(h0 * WIDTH / w0))), Image.Resampling.BILINEAR)
    rgb = np.asarray(img, dtype=np.float32)
    h, w = rgb.shape[:2]

    paper = np.percentile(rgb.reshape(-1, 3), 90, axis=0)
    dist = np.sqrt(((rgb - paper) ** 2).sum(axis=2))
    mask: NDArray[np.bool_] = np.asarray(dist > INK_THRESHOLD, dtype=np.bool_)
    mask = np.asarray(ndi.binary_opening(mask, structure=np.ones((2, 2))), dtype=np.bool_)
    n_ink = int(mask.sum())
    feats = {}

    if n_ink < 20:  # folha praticamente em branco
        return None

    ys, xs = np.nonzero(mask)
    xn, yn = xs / w, ys / h
    feats["coverage"] = mask.mean()
    dil: NDArray[np.bool_] = np.asarray(ndi.binary_dilation(mask, iterations=7), dtype=np.bool_)
    feats["coverage_dilated"] = dil.mean()
    filled = np.asarray(ndi.binary_fill_holes(dil), dtype=np.bool_)
    feats["coverage_filled"] = filled.mean()

    x0, x1 = np.percentile(xn, [1, 99])
    y0, y1 = np.percentile(yn, [1, 99])
    feats["bbox_w"], feats["bbox_h"] = x1 - x0, y1 - y0
    feats["bbox_area"] = (x1 - x0) * (y1 - y0)
    feats["bbox_dx"], feats["bbox_dy"] = (x0 + x1) / 2 - 0.5, (y0 + y1) / 2 - 0.5
    feats["bbox_off"] = float(np.hypot(feats["bbox_dx"], feats["bbox_dy"]))
    feats["cent_dx"], feats["cent_dy"] = xn.mean() - 0.5, yn.mean() - 0.5
    feats["cent_off"] = float(np.hypot(feats["cent_dx"], feats["cent_dy"]))
    feats["std_x"], feats["std_y"] = xn.std(), yn.std()
    feats["in_center_half"] = float(((xn > .25) & (xn < .75) & (yn > .25) & (yn < .75)).mean())
    feats["in_center_third"] = float(((xn > 1 / 3) & (xn < 2 / 3) & (yn > 1 / 3) & (yn < 2 / 3)).mean())
    feats["in_border"] = float(((xn < .1) | (xn > .9) | (yn < .1) | (yn > .9)).mean())
    feats["left_right_balance"] = float((xn < .5).mean() - .5)
    feats["top_bottom_balance"] = float((yn < .5).mean() - .5)

    g4 = _grid_density(mask, 4)
    for i, v in enumerate(g4.ravel()):
        feats[f"grid4_{i}"] = v
    g8 = _grid_density(mask, 8)
    feats["occupied_8"] = float((g8 > 0.005).mean())
    feats["occupied_16"] = float((_grid_density(mask, 16) > 0.005).mean())
    p = g8.ravel() / max(g8.sum(), 1e-9)
    feats["spatial_entropy"] = float(-(p[p > 0] * np.log(p[p > 0])).sum() / np.log(64))

    # objetos (componentes) e traços
    lab, n_obj = cast(tuple[NDArray[np.int32], int], ndi.label(dil))
    areas = np.bincount(lab.ravel())[1:].astype(float) / (h * w)
    areas = np.sort(areas)[::-1]
    feats["n_objects"] = n_obj
    feats["largest_obj"] = areas[0]
    feats["obj_area_mean"] = areas.mean()
    feats["obj_area_cv"] = areas.std() / max(areas.mean(), 1e-9)
    for i in range(5):
        feats[f"obj_top{i}"] = areas[i] if i < len(areas) else 0.0
    med = np.median(areas)
    feats["obj_similar_size"] = float(((areas > .6 * med) & (areas < 1.6 * med)).mean())
    cents = np.array(ndi.center_of_mass(dil, lab, range(1, n_obj + 1))) / [h, w]
    if n_obj >= 2:
        d = np.sqrt(((cents[:, None] - cents[None]) ** 2).sum(-1))
        np.fill_diagonal(d, np.inf)
        feats["obj_nn_dist"] = float(d.min(1).mean())
        feats["obj_cent_std"] = float(cents.std(0).mean())
    else:
        feats["obj_nn_dist"] = feats["obj_cent_std"] = 0.0
    stroke_mask = ndi.binary_dilation(mask, iterations=2)
    _, n_strokes = cast(tuple[NDArray[np.int32], int], ndi.label(stroke_mask))
    feats["n_strokes"] = n_strokes
    feats["merge_ratio"] = n_obj / max(n_strokes, 1)

    dt = np.asarray(ndi.distance_transform_edt(mask))
    feats["thick_mean"], feats["thick_max"] = dt[mask].mean(), dt.max()

    # repetição: periodicidade dos perfis de tinta
    feats["rep_x"] = _autocorr_peak(dil.sum(0).astype(float))
    feats["rep_y"] = _autocorr_peak(dil.sum(1).astype(float))

    # cor e mistura de cores (proxy de sobreposição)
    hsv = np.asarray(img.convert("HSV"), dtype=np.float32)
    hue, sat = hsv[..., 0] / 255.0, hsv[..., 1] / 255.0
    chroma = mask & (sat > 0.25)
    feats["chroma_share"] = chroma.sum() / n_ink
    hist, _ = np.histogram(hue[chroma], bins=8, range=(0, 1))
    share = hist / max(hist.sum(), 1)
    for i, v in enumerate(share):
        feats[f"hue_{i}"] = v
    feats["n_colors"] = float((share > .05).sum())
    q = np.floor(hue * 6).astype(int)
    qmax = np.where(chroma, q, -1)
    qmin = np.where(chroma, q, 99)
    mixed = (ndi.maximum_filter(qmax, size=5) >= 0) & (ndi.minimum_filter(qmin, size=5) < 99) \
        & (ndi.maximum_filter(qmax, size=5) != ndi.minimum_filter(qmin, size=5))
    feats["color_mix"] = float(mixed.sum() / n_ink)
    feats["dark_share"] = float((mask & (rgb.mean(2) < 90)).sum() / n_ink)

    return feats


def _probe_names():
    rng = np.random.default_rng(0)
    arr = np.full((90, 128, 3), 255, np.uint8)
    arr[20:60, 30:90] = rng.integers(0, 200, (40, 60, 3))
    arr[10:14, 5:120, 0] = 20
    feats = _measure(Image.fromarray(arr))
    if feats is None:
        raise RuntimeError("A imagem usada para detectar as medidas ficou sem tinta.")
    return list(feats.keys())


FEATURE_NAMES = _probe_names()


def extract(img: Image.Image) -> np.ndarray:
    """Vetor de medidas na ordem de FEATURE_NAMES (zeros se a folha estiver em branco)."""
    feats = _measure(img)
    if feats is None:
        return np.zeros(len(FEATURE_NAMES), dtype=np.float32)
    return np.array([feats[k] for k in FEATURE_NAMES], dtype=np.float32)
