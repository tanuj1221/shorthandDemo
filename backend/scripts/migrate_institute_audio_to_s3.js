// One-time move of institute audio uploads (audio_checking.link) to S3.
// For each link not already on S3: take the file from local backend/uploads, or else download it
// from the live site, upload it to institute-audio/<instituteId>/ and save the S3 URL.
// Files that can't be found are reported and left unchanged.
//
// Usage (from backend/):  node scripts/migrate_institute_audio_to_s3.js           (dry run, changes nothing)
//                         node scripts/migrate_institute_audio_to_s3.js --apply
const fs = require('fs');
const os = require('os');
const path = require('path');
const connection = require('../config/db1');
const s3Storage = require('../config/s3');

const APPLY = process.argv.includes('--apply');
const SITE_URL = process.env.SITE_URL || 'https://www.shorthandexam.in';
const CONTENT_TYPES = { '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.ogg': 'audio/ogg', '.m4a': 'audio/mp4', '.aac': 'audio/aac' };

// "/uploads/audio/x.mp3", "http://localhost:8080/uploads/audio/x.mp3" -> "/uploads/audio/x.mp3"
function uploadsPath(link) {
  const i = link.indexOf('/uploads/');
  return i === -1 ? null : decodeURIComponent(link.slice(i).split('?')[0]);
}

// Local copy if present, else download from the live site into a temp file. Returns the file path or null.
async function getFile(relPath) {
  const local = path.join(__dirname, '..', relPath);
  if (fs.existsSync(local)) return { file: local, temp: false };
  const res = await fetch(SITE_URL + encodeURI(relPath));
  if (!res.ok) return null;
  const temp = path.join(os.tmpdir(), `audio-migrate-${Date.now()}${path.extname(relPath)}`);
  fs.writeFileSync(temp, Buffer.from(await res.arrayBuffer()));
  return { file: temp, temp: true };
}

(async () => {
  if (!s3Storage.isConfigured) {
    console.error('S3 is not configured (backend/.env.aws). Nothing done.');
    process.exit(1);
  }
  const s3Prefix = `https://${s3Storage.bucket}.s3.`;
  const [rows] = await connection.query('SELECT id, instituteId, link FROM audio_checking');
  const todo = rows.filter((r) => r.link && !r.link.startsWith(s3Prefix));
  console.log(`${rows.length} submissions, ${todo.length} not on S3. ${APPLY ? 'APPLYING' : 'DRY RUN (add --apply to change)'}`);

  let moved = 0, missing = 0;
  for (const row of todo) {
    const relPath = uploadsPath(row.link);
    const got = relPath && (await getFile(relPath));
    if (!got) {
      missing++;
      console.log(`  #${row.id} MISSING  ${row.link}`);
      continue;
    }
    const ext = path.extname(relPath).toLowerCase();
    const key = `institute-audio/${row.instituteId}/${path.basename(relPath).replace(/[^\w.-]/g, '_')}`;
    if (!APPLY) {
      console.log(`  #${row.id} would move ${row.link}  ->  ${s3Storage.publicUrl(key)}`);
    } else {
      const url = await s3Storage.uploadFile(got.file, key, CONTENT_TYPES[ext] || 'application/octet-stream');
      // Only if the link is still the one read above
      const [res] = await connection.query('UPDATE audio_checking SET link = ? WHERE id = ? AND link = ?', [url, row.id, row.link]);
      console.log(`  #${row.id} ${res.affectedRows ? 'moved' : 'uploaded, link changed meanwhile (not updated)'}  ->  ${url}`);
      if (res.affectedRows) moved++;
    }
    if (got.temp) fs.rmSync(got.file, { force: true });
  }
  console.log(`Done: ${APPLY ? moved + ' moved' : (todo.length - missing) + ' can be moved'}, ${missing} missing.`);
  await connection.end();
})().catch(async (err) => {
  console.error('Failed:', err.message);
  await connection.end();
  process.exit(1);
});
