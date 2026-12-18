// Deterministic 1080x1920 30fps (750 frames = 25.0s) video capture + clean cover exporter.
// Pipes high-quality JPEG frames straight into ffmpeg H.264 master, then muxes 48kHz stereo WAV
// into both Master (CRF 15 + 256k AAC) and Upload (CRF 20 + 192k AAC) MP4 deliverables.

import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const htmlPath = path.join(root, '圣诞老人一万年.html');
const wavPath = path.join(root, 'audio', '圣诞老人一万年_配乐_47s.wav');

const rawVideoPath = path.join(root, '圣诞老人一万年_9比16_母版.video.mp4');
const masterPath = path.join(root, '圣诞老人一万年_9比16_母版.mp4');
const uploadPath = path.join(root, '圣诞老人一万年_9比16.mp4');
const coverPath = path.join(root, '圣诞老人一万年_封面_1080x1920.png');

const FPS = 30;
const DURATION = 47.0;
const TOTAL_FRAMES = Math.round(FPS * DURATION); // 1410

function runProc(cmd, args) {
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'] });
    let err = '';
    p.stderr.on('data', (d) => { err += d.toString(); });
    p.on('close', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`${cmd} exited ${code}:\n${err}`));
    });
  });
}

async function main() {
  if (!fs.existsSync(htmlPath)) throw new Error(`Missing ${htmlPath} — run npm run build first`);
  if (!fs.existsSync(wavPath)) throw new Error(`Missing ${wavPath} — run make_music.py first`);

  const browser = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--hide-scrollbars'],
  });

  try {
    // 1. Capture clean text-free cover still (Era 6: 2026 Cozy Picture Book, Santa presenting gift over glowing chimney)
    const coverCtx = await browser.newContext({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
    const coverPage = await coverCtx.newPage();
    await coverPage.goto(`file://${encodeURI(htmlPath)}?manual&film&clean&notitle`, { waitUntil: 'load' });
    await coverPage.waitForFunction(() => Boolean(window.__santa));
    await coverPage.evaluate(() => window.__santa.frame(32.80));
    await coverPage.screenshot({ path: coverPath, type: 'png' });
    await coverCtx.close();
    console.log(`Saved clean cover: ${coverPath}`);

    // 2. Capture full 750-frame 9:16 30fps video piped straight to ffmpeg
    const vidCtx = await browser.newContext({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
    const page = await vidCtx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));

    await page.goto(`file://${encodeURI(htmlPath)}?manual&film&clean`, { waitUntil: 'load' });
    await page.waitForFunction(() => Boolean(window.__santa));

    const ff = spawn('ffmpeg', [
      '-y', '-v', 'error',
      '-f', 'image2pipe',
      '-vcodec', 'mjpeg',
      '-framerate', String(FPS),
      '-i', 'pipe:0',
      '-vf', 'scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p',
      '-c:v', 'libx264',
      '-preset', 'slow',
      '-crf', '15',
      '-pix_fmt', 'yuv420p',
      '-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709',
      '-r', String(FPS),
      '-movflags', '+faststart',
      rawVideoPath,
    ], { stdio: ['pipe', 'ignore', 'pipe'] });

    let ffErr = '';
    ff.stderr.on('data', (d) => { ffErr += d.toString(); });
    const ffDone = new Promise((resolve, reject) => {
      ff.on('close', (code) => {
        if (code === 0) resolve();
        else reject(new Error(`ffmpeg capture exited ${code}:\n${ffErr}`));
      });
    });

    const tStart = Date.now();
    for (let f = 0; f < TOTAL_FRAMES; f++) {
      const t = f / FPS;
      await page.evaluate((timeSec) => window.__santa.frame(timeSec), t);
      const buf = await page.screenshot({ type: 'jpeg', quality: 95 });
      if (!ff.stdin.write(buf)) {
        await new Promise((res) => ff.stdin.once('drain', res));
      }
      if ((f + 1) % 150 === 0 || f === TOTAL_FRAMES - 1) {
        const dt = ((Date.now() - tStart) / 1000).toFixed(1);
        console.log(`Captured ${f + 1}/${TOTAL_FRAMES} frames (${dt}s)`);
      }
    }
    ff.stdin.end();
    await ffDone;
    await vidCtx.close();

    if (errors.length) {
      throw new Error(`Page errors during capture:\n${errors.join('\n')}`);
    }

    // 3. Mux Master (video copy CRF 15 + 256k AAC 48kHz stereo)
    const tmpMaster = masterPath + '.tmp.mp4';
    await runProc('ffmpeg', [
      '-y', '-v', 'error',
      '-i', rawVideoPath,
      '-i', wavPath,
      '-map', '0:v:0', '-map', '1:a:0',
      '-c:v', 'copy',
      '-c:a', 'aac', '-b:a', '256k', '-ar', '48000', '-ac', '2',
      '-shortest', '-movflags', '+faststart',
      tmpMaster,
    ]);
    fs.renameSync(tmpMaster, masterPath);
    console.log(`Muxed Master: ${masterPath}`);

    // 4. Encode Upload version (CRF 20 + 192k AAC 48kHz stereo)
    const tmpUpload = uploadPath + '.tmp.mp4';
    await runProc('ffmpeg', [
      '-y', '-v', 'error',
      '-i', rawVideoPath,
      '-i', wavPath,
      '-map', '0:v:0', '-map', '1:a:0',
      '-c:v', 'libx264', '-preset', 'slow', '-crf', '20', '-pix_fmt', 'yuv420p',
      '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-ac', '2',
      '-shortest', '-movflags', '+faststart',
      tmpUpload,
    ]);
    fs.renameSync(tmpUpload, uploadPath);
    console.log(`Muxed Upload: ${uploadPath}`);

    // Remove intermediate video-only file
    if (fs.existsSync(rawVideoPath)) fs.unlinkSync(rawVideoPath);
    console.log('Done! Cleaned intermediate video-only file.');
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
