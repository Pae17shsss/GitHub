// Pemasang Xiaobu Widget untuk iPhone.
// Tempel kode ini ke script baru di app Scriptable, lalu tekan ▶︎ (Run).
const url = "https://github.com/Pae17shsss/GitHub/releases/latest/download/Xiaobu-Widget.js";
const code = await new Request(url).loadString();
const fm = module.filename.includes("Documents/iCloud~") ? FileManager.iCloud() : FileManager.local();
fm.writeString(fm.joinPath(fm.documentsDirectory(), "Xiaobu Widget.js"), code);
const a = new Alert();
a.title = "Xiaobu Widget terpasang 🎉";
a.message = "Kembali ke daftar script, buka \"Xiaobu Widget\", lalu tekan ▶︎ sekali untuk mengunduh kosakata & Hacimi. Script pemasang ini boleh dihapus.";
a.addAction("OK");
await a.present();
