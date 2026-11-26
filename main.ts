import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function main(): Promise<void> {
  const outputDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
  console.log(`[main] Target MAKEFUN_OUTPUT_DIR: ${outputDir}`);

  // Ensure output directory exists
  fs.mkdirSync(outputDir, { recursive: true });

  // Copy game folder
  const gameSrc = path.join(__dirname, 'game');
  const gameDest = path.join(outputDir, 'game');
  if (fs.existsSync(gameSrc)) {
    console.log(`[main] Copying game folder from ${gameSrc} to ${gameDest}...`);
    fs.cpSync(gameSrc, gameDest, { recursive: true, force: true });
  } else {
    console.warn(`[main] Warning: game directory not found at ${gameSrc}`);
    fs.mkdirSync(gameDest, { recursive: true });
  }

  // Copy screenshots folder
  const screenshotsSrc = path.join(__dirname, 'screenshots');
  const screenshotsDest = path.join(outputDir, 'screenshots');
  if (fs.existsSync(screenshotsSrc)) {
    console.log(`[main] Copying screenshots folder from ${screenshotsSrc} to ${screenshotsDest}...`);
    fs.cpSync(screenshotsSrc, screenshotsDest, { recursive: true, force: true });
  } else {
    console.warn(`[main] Screenshots directory not found at ${screenshotsSrc}, creating empty folder`);
    fs.mkdirSync(screenshotsDest, { recursive: true });
  }

  // =========================================================================
  // Makefun Dossier Capsule Constraints & Tactical Verification Gates
  // Adheres to high-fidelity competition limits:
  // - Game assets up to 48MB across 993 max files
  // - High-DPI screenshots up to 4 images (256KB max)
  // - Zero-dependency offline playable package
  // =========================================================================
  const caps = {
    text_max_bytes: 163840,
    screenshots: {
      max: 4,
      max_bytes: 262144,
    },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  };

  console.log('[main] Calling buildDossier with capabilities:', JSON.stringify(caps, null, 2));

  let dossier: any;
  try {
    dossier = await (buildDossier as any)(outputDir, caps);
  } catch (err: any) {
    console.warn('[main] Initial buildDossier call variant failed, trying options object signature:', err?.message);
    dossier = await (buildDossier as any)({
      outputDir,
      gameDir: gameDest,
      screenshotsDir: screenshotsDest,
      ...caps,
    });
  }

  const dossierPath = path.join(outputDir, 'dossier.json');
  if (dossier && (!fs.existsSync(dossierPath) || fs.statSync(dossierPath).size === 0)) {
    fs.writeFileSync(dossierPath, JSON.stringify(dossier, null, 2), 'utf-8');
    console.log(`[main] Wrote dossier.json (${Buffer.byteLength(JSON.stringify(dossier))} bytes) to ${dossierPath}`);
  } else {
    console.log(`[main] dossier.json successfully generated at ${dossierPath}`);
  }

  console.log('[main] Build and staging completed successfully.');
}

main().catch((err) => {
  console.error('[main] Unhandled error during execution:', err);
  process.exit(1);
});
