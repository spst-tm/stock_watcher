#!/usr/bin/env node
/**
 * Web Push 用の VAPID 鍵を作る（docs/push-notifications.md）。
 *
 *   node scripts/generate-vapid-keys.mjs > vapid.json
 *   npx supabase secrets set VAPID_KEYS="$(cat vapid.json)"
 *   rm vapid.json
 *
 * 標準出力には秘密鍵を含む JWK（Supabase の Secrets にだけ置く。チャットや git に貼らない）、
 * 標準エラーには公開鍵（アプリに渡る値。公開してよい）を出す。
 */
const { subtle } = globalThis.crypto;

const keys = await subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
const publicKey = await subtle.exportKey('jwk', keys.publicKey);
const privateKey = await subtle.exportKey('jwk', keys.privateKey);
const raw = Buffer.from(await subtle.exportKey('raw', keys.publicKey)).toString('base64url');

process.stdout.write(JSON.stringify({ publicKey, privateKey }) + '\n');
process.stderr.write(`公開鍵（application server key）: ${raw}\n`);
