// Post-process the draft recording from scripts/draft-video.mjs:
//   media/video/draft-demo.mp4            silent H.264 1280x720
//   media/video/draft-demo.srt            the exact "Say" lines from SUBMISSION_PACKAGE.md, timed to the recorded shots
//   media/video/draft-demo-captioned.mp4  the same video with those captions burned in
//   media/hero.gif                        short README loop (tap -> results)
// Usage: node scripts/video-post.mjs [--ffmpeg /opt/homebrew/bin/ffmpeg]
// ffmpeg here has no libass/drawtext, so captions are rendered to transparent PNGs with Playwright and overlaid.
import { chromium } from 'playwright';
import { readFileSync, writeFileSync, mkdirSync, rmSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
const ff = process.argv.includes('--ffmpeg') ? process.argv[process.argv.indexOf('--ffmpeg') + 1] : '/opt/homebrew/bin/ffmpeg';
const dir = 'media/video';
const tl = JSON.parse(readFileSync(`${dir}/timeline.json`, 'utf8'));
const run = (args) => execFileSync(ff, ['-hide_banner', '-loglevel', 'error', '-y', ...args], { stdio: 'inherit' });

// 1. Exact spoken lines from the package's script table, in order.
const pkg = readFileSync('SUBMISSION_PACKAGE.md', 'utf8');
const table = pkg.slice(pkg.indexOf('## Demo video script'));
const lines = table.split('\n').filter((l) => /^\| \d:\d\d-\d:\d\d \|/.test(l)).map((l) => {
  const say = l.split(' | ').at(-1).replace(/\s*\|\s*$/, '').trim();
  return say.replace(/^"/, '').replace(/"$/, '');
});
if (lines.length !== tl.shots.length) throw new Error(`script has ${lines.length} lines but the recording has ${tl.shots.length} shots`);

// 2. Cues: split each line into sentences, share the shot's real duration by length.
const sentences = (s) => s.split(/(?<=[.?!])\s+(?=[A-Z"'])/);
const wrap = (s) => { if (s.length <= 64) return s; const mid = s.length / 2; let best = -1; for (let i = 0; i < s.length; i++) if (s[i] === ' ' && (best < 0 || Math.abs(i - mid) < Math.abs(best - mid))) best = i; return s.slice(0, best) + '\n' + s.slice(best + 1); };
const cues = [];
tl.shots.forEach((shot, i) => {
  // long sentences are split again at a comma/colon so a cue stays within two lines
  const parts = sentences(lines[i]).flatMap((s) => {
    if (s.length <= 120) return [s];
    let best = -1;
    for (const m of s.matchAll(/[,:;] /g)) if (best < 0 || Math.abs(m.index - s.length / 2) < Math.abs(best - s.length / 2)) best = m.index;
    return best > 0 ? [s.slice(0, best + 1), s.slice(best + 2)] : [s];
  });
  const total = parts.reduce((n, p) => n + p.length, 0);
  const span = shot.end - shot.start - 0.4;
  let t = shot.start + 0.2;
  for (const p of parts) { const d = span * (p.length / total); cues.push({ start: t, end: t + d - 0.15, text: wrap(p) }); t += d; }
});
const ts = (s) => { const ms = Math.round(s * 1000); const h = Math.floor(ms / 3600000), m = Math.floor(ms / 60000) % 60, sec = Math.floor(ms / 1000) % 60; return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')},${String(ms % 1000).padStart(3, '0')}`; };
writeFileSync(`${dir}/draft-demo.srt`, cues.map((c, i) => `${i + 1}\n${ts(c.start)} --> ${ts(c.end)}\n${c.text}\n`).join('\n'));

// 3. Silent MP4.
run(['-i', tl.raw, '-c:v', 'libx264', '-preset', 'slow', '-crf', '20', '-pix_fmt', 'yuv420p', '-r', '25', '-an', '-movflags', '+faststart', `${dir}/draft-demo.mp4`]);

// 4. Caption PNGs + overlay.
rmSync(`${dir}/caps`, { recursive: true, force: true }); mkdirSync(`${dir}/caps`);
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
const esc = (s) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c])).replace(/\n/g, '<br>');
for (const [i, c] of cues.entries()) {
  await p.setContent(`<style>html,body{margin:0;background:transparent}div{position:fixed;left:50%;bottom:34px;transform:translateX(-50%);max-width:1100px;background:rgba(20,12,18,.82);color:#fff;font:600 26px/1.35 system-ui,-apple-system,sans-serif;padding:10px 20px;border-radius:10px;text-align:center}</style><div>${esc(c.text)}</div>`);
  await p.screenshot({ path: `${dir}/caps/${String(i).padStart(3, '0')}.png`, omitBackground: true });
}
await b.close();
const inputs = ['-i', `${dir}/draft-demo.mp4`];
let filter = '', last = '0:v';
cues.forEach((c, i) => {
  inputs.push('-i', `${dir}/caps/${String(i).padStart(3, '0')}.png`);
  const out = i === cues.length - 1 ? 'vout' : `v${i}`;
  filter += `[${last}][${i + 1}:v]overlay=0:0:enable='between(t,${c.start.toFixed(2)},${c.end.toFixed(2)})'[${out}];`;
  last = out;
});
run([...inputs, '-filter_complex', filter.slice(0, -1), '-map', '[vout]', '-c:v', 'libx264', '-preset', 'slow', '-crf', '20', '-pix_fmt', 'yuv420p', '-r', '25', '-movflags', '+faststart', `${dir}/draft-demo-captioned.mp4`]);
rmSync(`${dir}/caps`, { recursive: true, force: true });

// 5. README hero GIF: from just before the demo tap until the results have been on screen ~4 s.
// If that is longer than 10 s, the clip is played faster so the GIF lasts ~8 s (the caption in README says so).
const gStart = Math.max(0, tl.marks.tap - 1.2);
const span = tl.marks.results + 4 - gStart;
const speed = span > 10 ? span / 8 : 1;
const gDur = span / speed;
const pal = `${dir}/palette.png`;
const vf = `setpts=PTS/${speed.toFixed(3)},fps=10,scale=800:-1:flags=lanczos`;
run(['-ss', gStart.toFixed(2), '-t', span.toFixed(2), '-i', `${dir}/draft-demo.mp4`, '-vf', `${vf},palettegen=max_colors=128:stats_mode=diff`, pal]);
run(['-ss', gStart.toFixed(2), '-t', span.toFixed(2), '-i', `${dir}/draft-demo.mp4`, '-i', pal, '-lavfi', `${vf}[x];[x][1:v]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle`, '-loop', '0', 'media/hero.gif']);
rmSync(pal);
const mb = (f) => (statSync(f).size / 1048576).toFixed(2) + ' MB';
console.log(`cues ${cues.length}; mp4 ${mb(`${dir}/draft-demo.mp4`)}; captioned ${mb(`${dir}/draft-demo-captioned.mp4`)}; gif ${gDur.toFixed(1)} s (x${speed.toFixed(2)} speed) from ${gStart.toFixed(1)} s, ${mb('media/hero.gif')}`);
