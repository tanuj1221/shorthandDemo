// S3 settings: environment variables, or backend/.env.aws (kept out of git).
// Needs AWS_REGION, AWS_S3_BUCKET, AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY.
const fs = require('fs');
const path = require('path');
const { S3Client, PutObjectCommand } = require('@aws-sdk/client-s3');

function readEnvFile(file) {
  const vars = {};
  if (!fs.existsSync(file)) return vars;
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m) vars[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2');
  }
  return vars;
}

const fileVars = readEnvFile(path.join(__dirname, '../.env.aws'));
const get = (name) => process.env[name] || fileVars[name];

const region = get('AWS_REGION');
const bucket = get('AWS_S3_BUCKET');
const accessKeyId = get('AWS_ACCESS_KEY_ID');
const secretAccessKey = get('AWS_SECRET_ACCESS_KEY');

const isConfigured = Boolean(region && bucket && accessKeyId && secretAccessKey);
const client = isConfigured
  ? new S3Client({ region, credentials: { accessKeyId, secretAccessKey } })
  : null;

if (!isConfigured) {
  console.warn('[S3] Not configured (backend/.env.aws missing or incomplete): audio stays on local disk');
}

// Public URL of an object (the bucket policy allows public read)
function publicUrl(key) {
  return `https://${bucket}.s3.${region}.amazonaws.com/${key.split('/').map(encodeURIComponent).join('/')}`;
}

// Uploads a local file and returns its public URL
async function uploadFile(localPath, key, contentType) {
  await client.send(new PutObjectCommand({
    Bucket: bucket,
    Key: key,
    Body: fs.createReadStream(localPath),
    ContentLength: fs.statSync(localPath).size,
    ContentType: contentType,
  }));
  return publicUrl(key);
}

module.exports = { isConfigured, bucket, region, client, publicUrl, uploadFile };
