import fs from 'node:fs';
import path from 'node:path';

async function copyDirectory(src: string, dest: string) {
  await fs.promises.mkdir(dest, { recursive: true });
  const entries = await fs.promises.readdir(src, { withFileTypes: true });

  for (const entry of entries) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);

    if (entry.isDirectory()) {
      await copyDirectory(srcPath, destPath);
    } else {
      await fs.promises.copyFile(srcPath, destPath);
    }
  }
}

async function main() {
  const outputDir = process.env.MAKEFUN_OUTPUT_DIR || path.join(process.cwd(), 'output');
  const gameDir = path.join(process.cwd(), 'game');
  const screenshotsDir = path.join(process.cwd(), 'screenshots');

  console.log(`[SkyFalcon 3D] Deploying production flight simulation artifacts to: ${outputDir}`);

  // 1. Copy web game client to output destination
  if (fs.existsSync(gameDir)) {
    console.log(`[SkyFalcon 3D] Copying game directory to ${outputDir}...`);
    await copyDirectory(gameDir, outputDir);
  }

  // 2. Copy pre-rendered iconic screenshots if available
  const outputScreenshots = path.join(outputDir, 'screenshots');
  if (fs.existsSync(screenshotsDir)) {
    console.log(`[SkyFalcon 3D] Copying screenshots to ${outputScreenshots}...`);
    await copyDirectory(screenshotsDir, outputScreenshots);
  }

  // 3. Vendor makefun-game dossier generation
  try {
    const vendorTs = path.join(process.cwd(), 'vendor', 'makefun-game.ts');
    const vendorJs = path.join(process.cwd(), 'vendor', 'makefun-game.js');
    if (fs.existsSync(vendorTs) || fs.existsSync(vendorJs)) {
      console.log(`[SkyFalcon 3D] Generating dossier via makefun-game vendor integration...`);
      // Dynamic import supporting tsx / node esm execution
      const mod = await import(fs.existsSync(vendorJs) ? './vendor/makefun-game.js' : './vendor/makefun-game.ts');
      if (typeof mod.generateDossier === 'function') {
        await mod.generateDossier(outputDir);
      } else if (typeof mod.default === 'function') {
        await mod.default(outputDir);
      }
    }
  } catch (err) {
    console.warn(`[SkyFalcon 3D] Vendor dossier generation notice:`, err);
  }

  console.log(`[SkyFalcon 3D] Build and deployment complete successfully.`);
}

main().catch(err => {
  console.error('[SkyFalcon 3D] Fatal error in main entrypoint:', err);
  process.exit(1);
});
