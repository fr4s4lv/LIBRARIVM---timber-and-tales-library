// electron-builder, after packing for Windows: the icon and the name of Librarium written into
// Librarium.exe. electron-builder does it only with Wine; this does it on the Mac without it
// (resedit, pure JavaScript), so the program, the taskbar and the shortcuts show the Librarium
// icon instead of Electron's.
const fs = require("fs");
const path = require("path");

exports.default = async function afterPack(context) {
  if (context.electronPlatformName !== "win32") return;
  let ResEdit;
  try {
    ResEdit = require("resedit");
  } catch {
    console.warn("  · resedit non disponibile: icona generica sul programma");
    return;
  }
  const exe = path.join(context.appOutDir, `${context.packager.appInfo.productFilename}.exe`);
  const ico = path.join(__dirname, "build", "icon.ico");
  if (!fs.existsSync(exe) || !fs.existsSync(ico)) return;

  const bin = ResEdit.NtExecutable.from(fs.readFileSync(exe), { ignoreCert: true });
  const res = ResEdit.NtExecutableResource.from(bin);
  const icons = ResEdit.Data.IconFile.from(fs.readFileSync(ico)).icons.map((i) => i.data);

  // the program's own icon group (Electron has one): replaced with ours
  const groups = ResEdit.Resource.IconGroupEntry.fromEntries(res.entries);
  const id = groups[0] ? groups[0].id : 1;
  const lang = groups[0] ? groups[0].lang : 1033;
  ResEdit.Resource.IconGroupEntry.replaceIconsForResource(res.entries, id, lang, icons);

  // the name shown by Windows (task manager, "Open with", properties)
  const infos = ResEdit.Resource.VersionInfo.fromEntries(res.entries);
  const version = context.packager.appInfo.version || "1.0.0";
  for (const vi of infos) {
    for (const l of vi.getAllLanguagesForStringValues()) {
      vi.setStringValues(l, {
        ProductName: "Librarium",
        FileDescription: "Librarium",
        CompanyName: "Librarium",
        LegalCopyright: "Librarium",
        OriginalFilename: "Librarium.exe",
        InternalName: "Librarium",
        ProductVersion: version,
        FileVersion: version,
      });
    }
    vi.outputToResourceEntries(res.entries);
  }

  res.outputResource(bin);
  fs.writeFileSync(exe, Buffer.from(bin.generate()));
  console.log("  · icona e nome di Librarium scritti nel programma");
};
