"""Dự án 1 — Huấn luyện mô hình tuyến tính dự đoán chi phí bảo hiểm y tế.

Chạy:  python3 train.py
Cần:   numpy (scikit-learn chỉ dùng để đối chiếu, có thể không cài)
Ra:    model.json (hệ số, độ đo, dữ liệu cho trang sản phẩm)

Hai phiên bản mô hình:
  v1 "đơn giản": chi phí = hằng số + Σ hệ số × đặc trưng (7 đặc trưng gốc)
  v2 "sản phẩm": thêm 2 đặc trưng do người tạo ra
       - hut_thuoc_x_beo_phi = hút thuốc VÀ BMI ≥ 30 (béo phì)
       - tuoi_binh_phuong   = tuổi² (chi phí tăng nhanh dần theo tuổi)
     Vẫn là mô hình TUYẾN TÍNH: tuyến tính theo các hệ số, chỉ có đặc trưng là mới.
"""
import csv
import json
from pathlib import Path

import numpy as np

HERE = Path(__file__).parent
SEED = 42
TEST_FRACTION = 0.2


def load_rows():
    with open(HERE / "data" / "insurance.csv", newline="") as f:
        return list(csv.DictReader(f))


def features(row, version):
    age = float(row["age"])
    bmi = float(row["bmi"])
    smoker = 1.0 if row["smoker"] == "yes" else 0.0
    f = {
        "tuoi": age,
        "bmi": bmi,
        "so_con": float(row["children"]),
        "nam": 1.0 if row["sex"] == "male" else 0.0,
        "hut_thuoc": smoker,
        # vùng: lấy "northeast" làm mốc so sánh, 3 cột còn lại là 0/1
        "vung_tay_bac": 1.0 if row["region"] == "northwest" else 0.0,
        "vung_dong_nam": 1.0 if row["region"] == "southeast" else 0.0,
        "vung_tay_nam": 1.0 if row["region"] == "southwest" else 0.0,
    }
    if version == "v2":
        f["hut_thuoc_x_beo_phi"] = smoker * (1.0 if bmi >= 30 else 0.0)
        f["tuoi_binh_phuong"] = age * age
    return f


def design(rows, version):
    names = list(features(rows[0], version).keys())
    X = np.array([[features(r, version)[n] for n in names] for r in rows])
    return names, X


def fit_least_squares(X, y):
    """Tìm hệ số làm tổng bình phương sai số nhỏ nhất (thêm cột 1 cho hằng số)."""
    A = np.c_[np.ones(len(X)), X]
    w, *_ = np.linalg.lstsq(A, y, rcond=None)
    return w[0], w[1:]


def metrics(y, pred):
    err = pred - y
    ss_res = float(err @ err)
    ss_tot = float(((y - y.mean()) ** 2).sum())
    return {
        "mae": float(np.abs(err).mean()),
        "rmse": float(np.sqrt((err ** 2).mean())),
        "r2": 1 - ss_res / ss_tot,
    }


def main():
    rows = load_rows()
    y_all = np.array([float(r["charges"]) for r in rows])
    rng = np.random.default_rng(SEED)
    order = rng.permutation(len(rows))
    n_test = int(round(len(rows) * TEST_FRACTION))
    test_idx, train_idx = order[:n_test], order[n_test:]
    train = [rows[i] for i in train_idx]
    test = [rows[i] for i in test_idx]
    y_tr, y_te = y_all[train_idx], y_all[test_idx]

    out = {
        "dataset": {
            "name": "Medical Cost Personal Dataset (insurance.csv)",
            "source": "https://github.com/stedy/Machine-Learning-with-R-datasets (Lantz, Machine Learning with R)",
            "rows": len(rows),
            "train": len(train),
            "test": len(test),
            "seed": SEED,
            "target": "charges — chi phí y tế được bảo hiểm chi trả trong một năm (USD)",
        },
        "baseline": {},
        "models": {},
    }

    # Mốc so sánh: không học gì, luôn đoán bằng chi phí trung bình của tập train.
    base_pred = np.full(len(y_te), y_tr.mean())
    out["baseline"] = {"guess": float(y_tr.mean()), "test": metrics(y_te, base_pred)}

    for version in ("v1", "v2"):
        names, X_tr = design(train, version)
        _, X_te = design(test, version)
        b, w = fit_least_squares(X_tr, y_tr)
        pred_tr = b + X_tr @ w
        pred_te = b + X_te @ w
        model = {
            "intercept": float(b),
            "coef": {n: float(c) for n, c in zip(names, w)},
            "train": metrics(y_tr, pred_tr),
            "test": metrics(y_te, pred_te),
        }
        # Đối chiếu với scikit-learn nếu có (phải ra cùng hệ số).
        try:
            from sklearn.linear_model import LinearRegression

            sk = LinearRegression().fit(X_tr, y_tr)
            model["sklearn_max_coef_diff"] = float(np.abs(sk.coef_ - w).max())
        except ImportError:
            pass
        if version == "v2":
            model["test_points"] = [
                {
                    "age": int(r["age"]), "sex": r["sex"], "bmi": float(r["bmi"]),
                    "children": int(r["children"]), "smoker": r["smoker"], "region": r["region"],
                    "actual": round(float(a), 2), "pred": round(float(p), 2),
                }
                for r, a, p in zip(test, y_te, pred_te)
            ]
        out["models"][version] = model

    # Trung bình từng đặc trưng trên tập train: dùng để giải thích "phần đóng góp so với người trung bình".
    names, X_tr = design(train, "v2")
    out["train_means_v2"] = {n: float(v) for n, v in zip(names, X_tr.mean(0))}

    (HERE / "model.json").write_text(json.dumps(out, ensure_ascii=False, indent=1))

    print(f"Dữ liệu: {len(rows)} người — train {len(train)}, test {len(test)} (seed {SEED})")
    print(f"Mốc 'đoán trung bình': MAE test = {out['baseline']['test']['mae']:,.0f} USD")
    for v in ("v1", "v2"):
        m = out["models"][v]
        print(f"\n[{v}] hằng số = {m['intercept']:,.0f}")
        for n, c in m["coef"].items():
            print(f"   {n:22s} {c:>12,.1f}")
        print(f"   train: MAE {m['train']['mae']:,.0f}  R² {m['train']['r2']:.3f}")
        print(f"   test : MAE {m['test']['mae']:,.0f}  R² {m['test']['r2']:.3f}")
        if "sklearn_max_coef_diff" in m:
            print(f"   lệch tối đa so với scikit-learn: {m['sklearn_max_coef_diff']:.2e}")


if __name__ == "__main__":
    main()
