// CloudFront Function (cloudfront-js-2.0, viewer-request).
// Rejects any request that did not come through Cloudflare, which injects the
// X-Origin-Verify header. The expected secret lives only in the associated
// CloudFront KeyValueStore (key "origin_verify"), never in this repo.
import cf from 'cloudfront';

const KEY_NAME = 'origin_verify';
const HEADER_NAME = 'x-origin-verify';
const CANONICAL_ORIGIN = 'https://imjonathanwilson.me';

// With no argument, cf.kvs() uses the single KeyValueStore associated with this function.
const kvsHandle = cf.kvs();

async function handler(event) {
  const request = event.request;

  let expectedSecret;
  try {
    expectedSecret = await kvsHandle.get(KEY_NAME);
  } catch (err) {
    // kvs.get throws when the key does not exist. FAIL OPEN on purpose: until
    // the key is populated by hand (aws cloudfront-keyvaluestore put-key), the
    // site must keep serving so that the first deploy cannot cause an outage.
    return request;
  }
  if (!expectedSecret) {
    // Same fail-open for an empty value, so a blank key can never lock everyone out.
    return request;
  }

  const header = request.headers[HEADER_NAME];
  if (header && header.value === expectedSecret) {
    // Do not forward the secret to the origin.
    delete request.headers[HEADER_NAME];
    return request;
  }

  // Old links to the raw *.cloudfront.net hostname are sent to the real domain,
  // so they go back through Cloudflare (and its bot rules). The host check
  // keeps this from looping if the Cloudflare header rule is ever removed.
  const hostHeader = request.headers.host;
  if (hostHeader && hostHeader.value.endsWith('.cloudfront.net')) {
    return {
      statusCode: 301,
      statusDescription: 'Moved Permanently',
      headers: { location: { value: CANONICAL_ORIGIN + request.uri } },
    };
  }

  return { statusCode: 403, statusDescription: 'Forbidden' };
}
