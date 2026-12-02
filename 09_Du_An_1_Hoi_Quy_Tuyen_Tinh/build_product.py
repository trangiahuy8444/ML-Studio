"""Ghép model.json vào trang sản phẩm: san_pham.template.html → san_pham.html.

Chạy sau train.py:  python3 build_product.py
"""
import json
from pathlib import Path

HERE = Path(__file__).parent
model = json.loads((HERE / "model.json").read_text())
html = (HERE / "san_pham.template.html").read_text()
assert "/*MODEL_JSON*/" in html
(HERE / "san_pham.html").write_text(html.replace("/*MODEL_JSON*/", json.dumps(model, ensure_ascii=False)))
print("Đã ghi san_pham.html")
