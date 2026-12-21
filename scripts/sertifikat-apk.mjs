// Mencetak sertifikat penanda tangan APK (skema v3, atau v2) dalam format PEM.
// Dipakai scripts/paket-pembaruan.sh untuk memastikan paket web bisa diverifikasi HP dengan sertifikat APK
// yang sama (aplikasi memeriksa tanda tangan paket web dengan sertifikat APK terpasang).
// Keluar dengan kode 2 bila APK tidak punya blok tanda tangan v2/v3.
import { readFileSync } from "node:fs";

const ID_V2 = 0x7109871a;
const ID_V3 = 0xf05368c0;

function keluarGagal(pesan) {
  console.error(`sertifikat-apk: ${pesan}`);
  process.exit(2);
}

try {
  const d = readFileSync(process.argv[2]);
  const eocd = d.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  if (eocd < 0) keluarGagal("bukan berkas zip");
  const cdOff = d.readUInt32LE(eocd + 16);
  if (cdOff < 24 || d.subarray(cdOff - 16, cdOff).toString("latin1") !== "APK Sig Block 42") {
    keluarGagal("tidak ada blok tanda tangan APK");
  }
  const ukuran = Number(d.readBigUInt64LE(cdOff - 24));
  const blok = d.subarray(cdOff - ukuran - 8, cdOff);
  const pasangan = new Map();
  for (let pos = 8; pos < blok.length - 24; ) {
    const n = Number(blok.readBigUInt64LE(pos));
    pasangan.set(blok.readUInt32LE(pos + 8), blok.subarray(pos + 12, pos + 8 + n));
    pos += 8 + n;
  }
  const nilai = pasangan.get(ID_V3) ?? pasangan.get(ID_V2);
  if (!nilai) keluarGagal("tidak ada tanda tangan skema v2 atau v3");
  // Berawalan panjang 4 byte: penanda tangan -> data bertanda tangan -> (digest, sertifikat, ...)
  const lp = (b, p) => {
    const n = b.readUInt32LE(p);
    return [b.subarray(p + 4, p + 4 + n), p + 4 + n];
  };
  const [daftarPenanda] = lp(nilai, 0);
  const [penanda] = lp(daftarPenanda, 0);
  const [dataTtd] = lp(penanda, 0);
  const [, setelahDigest] = lp(dataTtd, 0);
  const [daftarSert] = lp(dataTtd, setelahDigest);
  const [sert] = lp(daftarSert, 0);
  if (!sert.length) keluarGagal("sertifikat kosong");
  const b64 = sert.toString("base64").match(/.{1,64}/g).join("\n");
  process.stdout.write(`-----BEGIN CERTIFICATE-----\n${b64}\n-----END CERTIFICATE-----\n`);
} catch (e) {
  keluarGagal(e instanceof Error ? e.message : String(e));
}
