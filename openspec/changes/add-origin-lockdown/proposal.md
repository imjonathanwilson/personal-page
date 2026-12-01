# Change: Add origin lockdown (Cloudflare-only access to CloudFront and EC2)

## Why
The site is meant to be served via Cloudflare (DNS, proxy, WAF, AI-crawler blocking), but two bypasses exist: the raw `d1ckpmp50t9j5g.cloudfront.net` hostname serves the site directly, and the EC2 public DNS name answers on port 80 because `web-server-sg` allows 80 and 443 from 0.0.0.0/0.

## What Changes
- Cloudflare adds `X-Origin-Verify: <secret>` to every request forwarded to CloudFront (configured outside this repo).
- New empty CloudFront KeyValueStore plus a CloudFront Function (`cloudfront-js-2.0`, viewer-request) attached to the default cache behavior. Unless the header matches, it returns 301 to `https://imjonathanwilson.me` for `*.cloudfront.net` hosts (old links keep working, via Cloudflare) and 403 otherwise; the match is against the secret stored under key `origin_verify`, and strips the header before forwarding. If the key is missing it fails open so the first deploy is safe.
- The secret is never in Terraform, GitHub secrets, or the function code, because the repository and Actions logs are public. The key is populated by hand with `aws cloudfront-keyvaluestore put-key`.
- `web-server-sg` ingress is replaced by a single rule allowing port 80 from the AWS-managed CloudFront origin-facing prefix list; port 443 ingress is removed (origin policy is http-only).
- `terraform-backend` IAM: CloudFront Function and KeyValueStore permissions for the CI apply role and the permissions boundary; read permissions for the plan role.

## Impact
- Affected specs: `origin-lockdown` (new)
- Affected code: `terraform/{cloudfront.tf,origin_verify.tf,main.tf,outputs.tf}`, `terraform/functions/origin_verify.js`, `terraform-backend/main.tf`, `CLAUDE.md`, `plans/session-handoff.md`
- Behavior: `https://d1ckpmp50t9j5g.cloudfront.net` redirects (301) to `https://imjonathanwilson.me` after rollout; the live URL is `https://imjonathanwilson.me`. `scripts/smoke-tests.sh` and `scripts/lighthouse-audit.sh` targeted the cloudfront.net URL and now point at the live domain.
