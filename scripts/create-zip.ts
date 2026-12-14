import { readdir, rename, rm } from "node:fs/promises";
import { createWriteStream, existsSync } from "node:fs";
import { join, dirname, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { pipeline } from "node:stream/promises";
import { zipFiles } from "node:zlib";
import packageJson from "../package.json" with { type: "json" };

const __dirname = dirname(fileURLToPath(import.meta.url));
const version = packageJson.version;
const distDir = join(__dirname, "..", "dist");
const outputPath = join(__dirname, "..", `${version}.zip`);
const tempOutputPath = `${outputPath}.tmp`;

// zipFiles() does not walk directories, so list every file as a
// [sourcePath, entryName] pair. Entry names use forward slashes.
async function listFiles(root: string): Promise<[string, string][]> {
  const entries = await readdir(root, { recursive: true, withFileTypes: true });

  return entries
    .filter((entry) => entry.isFile())
    .map((entry) => {
      const sourcePath = join(entry.parentPath, entry.name);
      const entryName = relative(root, sourcePath).split(sep).join("/");
      return [sourcePath, entryName] as [string, string];
    })
    .sort(([, a], [, b]) => a.localeCompare(b));
}

async function createZip() {
  if (!existsSync(distDir)) {
    console.error(
      "Error: dist directory does not exist. Please run the build first."
    );
    process.exit(1);
  }

  const files = await listFiles(distDir);

  try {
    await pipeline(zipFiles(files), createWriteStream(tempOutputPath));
    await rename(tempOutputPath, outputPath);
  } catch (error) {
    await rm(tempOutputPath, { force: true });
    throw error;
  }

  console.log(`✅ Created ${version}.zip (${files.length} files)`);
}

createZip().catch((error) => {
  console.error("Error creating zip file:", error);
  process.exit(1);
});
