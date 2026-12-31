// En Mac, un programa de Electron cuyo nombre interno lleva tilde se cierra al abrir. El interno es "Compas", y este archivo hace que el sistema muestre "Compás".
const fs = require("node:fs"), path = require("node:path");
module.exports = async ({ electronPlatformName, appOutDir, packager }) => {
  if (electronPlatformName !== "darwin") return;
  const r = path.join(appOutDir, `${packager.appInfo.productFilename}.app`, "Contents", "Resources");
  for (const l of fs.readdirSync(r).filter((x) => x.endsWith(".lproj"))) fs.writeFileSync(path.join(r, l, "InfoPlist.strings"), 'CFBundleName = "Compás";\nCFBundleDisplayName = "Compás";\n');
};
