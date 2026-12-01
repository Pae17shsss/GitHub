// Pemasang Xiaobu Widget untuk iPhone — tempel di Scriptable, lalu tekan ▶︎
const code = await new Request("https://github.com/Pae17shsss/GitHub/releases/latest/download/Xiaobu-Widget.js").loadString();
const fm = module.filename.includes("Documents/iCloud~") ? FileManager.iCloud() : FileManager.local();
fm.writeString(fm.joinPath(fm.documentsDirectory(), "Xiaobu Widget.js"), code);
Safari.open("scriptable:///run/" + encodeURIComponent("Xiaobu Widget"));
