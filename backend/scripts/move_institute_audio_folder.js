// Moves institute audio on S3 from the old folder institute-audio/ to audio_institute/.
// For each audio_checking.link and institute_audiodb.links that points into institute-audio/:
// copy the file to the same name under audio_institute/, check the copy, then save the new URL.
// The old files are left in place (this S3 user can't delete). Safe to run again.
//
// Usage (from backend/):  node scripts/move_institute_audio_folder.js           (dry run, changes nothing)
//                         node scripts/move_institute_audio_folder.js --apply
const { PutObjectCommand } = require('@aws-sdk/client-s3');
const connection = require('../config/db1');
const s3Storage = require('../config/s3');

const APPLY = process.argv.includes('--apply');
const OLD = 'institute-audio/';
const NEW = 'audio_institute/';

// Object key from a public S3 URL of this bucket, or null
function keyOf(url) {
  const base = s3Storage.publicUrl('');
  if (!url || !url.startsWith(base)) return null;
  return url.slice(base.length).split('/').map(decodeURIComponent).join('/');
}

async function moveOne(url) {
  const oldKey = keyOf(url);
  if (!oldKey || !oldKey.startsWith(OLD)) return null;
  const newKey = NEW + oldKey.slice(OLD.length);
  const newUrl = s3Storage.publicUrl(newKey);
  if (!APPLY) return newUrl;

  const res = await fetch(url);
  if (!res.ok) throw new Error(`download failed (${res.status})`);
  const body = Buffer.from(await res.arrayBuffer());
  await s3Storage.client.send(new PutObjectCommand({
    Bucket: s3Storage.bucket,
    Key: newKey,
    Body: body,
    ContentLength: body.length,
    ContentType: res.headers.get('content-type') || 'audio/mpeg',
  }));
  const check = await fetch(newUrl, { method: 'HEAD' });
  const size = Number(check.headers.get('content-length'));
  if (!check.ok || size !== body.length) throw new Error(`copy check failed (${check.status}, ${size} of ${body.length} bytes)`);
  return newUrl;
}

(async () => {
  if (!s3Storage.isConfigured) throw new Error('S3 is not configured (backend/.env.aws)');
  console.log(APPLY ? 'APPLY: copying files and updating links' : 'DRY RUN: nothing is changed (add --apply)');
  let moved = 0, failed = 0;
  for (const [table, idCol, linkCol] of [['audio_checking', 'id', 'link'], ['institute_audiodb', 'submission_id', 'links']]) {
    const [rows] = await connection.query(
      `SELECT ${idCol} AS id, ${linkCol} AS link FROM ${table} WHERE ${linkCol} LIKE ?`, [`%/${OLD}%`]);
    for (const row of rows) {
      try {
        const newUrl = await moveOne(row.link);
        if (!newUrl) continue;
        if (APPLY) await connection.query(`UPDATE ${table} SET ${linkCol} = ? WHERE ${idCol} = ?`, [newUrl, row.id]);
        moved++;
        console.log(`${table} ${row.id}: ${keyOf(row.link)} -> ${keyOf(newUrl)}`);
      } catch (e) {
        failed++;
        console.log(`${table} ${row.id}: FAILED ${e.message} (link left unchanged)`);
      }
    }
  }
  console.log(`${APPLY ? 'moved' : 'would move'}: ${moved}, failed: ${failed}`);
})()
  .catch((e) => { console.error(e.message); process.exitCode = 1; })
  .finally(() => connection.end());
