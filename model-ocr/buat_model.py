"""Membuat model-ocr/paddle-v1-*.onnx dari model resmi PP-OCRv6 small.

Sumber: paket PyPI `rapidocr` 3.10.1 (rapidocr/models/PP-OCRv6_det_small.onnx dan PP-OCRv6_rec_small.onnx).
Perubahan: (1) daftar 18.708 huruf dipangkas menjadi huruf Latin, angka, dan tanda baca, (2) bobot disimpan 16-bit
dan dikembalikan ke 32-bit saat dimuat. Ukuran turun dari 31 MB menjadi 11 MB.

Jalankan: pip install onnx numpy, lalu python -I buat_model.py <folder rapidocr/models> <folder tujuan>
"""
import json
import sys
import unicodedata

import numpy as np
import onnx
from onnx import TensorProto, helper, numpy_helper

sumber, tujuan = sys.argv[1], sys.argv[2]


def simpan_16bit(model):
    g = model.graph
    bobot, ubah = [], []
    for i in g.initializer:
        a = numpy_helper.to_array(i)
        if a.dtype == np.float32 and a.size >= 64 and np.abs(a).max() < 60000:
            bobot.append(numpy_helper.from_array(a.astype(np.float16), i.name + "_h"))
            ubah.append(helper.make_node("Cast", [i.name + "_h"], [i.name], to=TensorProto.FLOAT))
        else:
            bobot.append(i)
    node = list(g.node)
    del g.initializer[:], g.node[:], g.value_info[:], model.metadata_props[:]
    g.initializer.extend(bobot)
    g.node.extend(ubah + node)
    onnx.checker.check_model(model)


def rapikan(c):
    """Huruf beraksen dan tanda kutip hias menjadi bentuk biasa, sesuai tulisan pada struk Indonesia."""
    dasar = unicodedata.normalize("NFD", c)[0] if len(c) == 1 else c
    if dasar.isascii() and dasar.isalpha():
        return dasar
    return {"“": '"', "”": '"', "‘": "'", "’": "'", "–": "-", "—": "-", "×": "x"}.get(c, c)


baca = onnx.load(f"{sumber}/PP-OCRv6_rec_small.onnx")
kamus = next(m.value for m in baca.metadata_props if m.key == "character").split("\n")
semua = [""] + kamus + [" "]  # 0 = tanda kosong CTC, terakhir = spasi
dipakai = {chr(c) for c in range(33, 127)} | set("£€¥°±×÷•·–—‘’“”…©®™éèêëáàâäãåíìîïóòôöõúùûüçñÉÈÁÀÍÓÖÚÜÇÑ")
indeks = [0] + [i for i, c in enumerate(semua) if i and c in dipakai] + [len(semua) - 1]
for i in baca.graph.initializer:
    if i.name == "linear_8.w_0":
        assert i.dims[1] == len(semua)
        i.CopyFrom(numpy_helper.from_array(numpy_helper.to_array(i)[:, indeks].copy(), i.name))
    elif i.name == "linear_8.b_0":
        i.CopyFrom(numpy_helper.from_array(numpy_helper.to_array(i)[indeks].copy(), i.name))
baca.graph.output[0].type.tensor_type.shape.dim[2].dim_value = len(indeks)
simpan_16bit(baca)
onnx.save(baca, f"{tujuan}/paddle-v1-baca.onnx")
with open(f"{tujuan}/paddle-v1-huruf.json", "w", encoding="utf8") as f:
    json.dump([rapikan(semua[i]) for i in indeks], f, ensure_ascii=False)

deteksi = onnx.load(f"{sumber}/PP-OCRv6_det_small.onnx")
simpan_16bit(deteksi)
onnx.save(deteksi, f"{tujuan}/paddle-v1-deteksi.onnx")
