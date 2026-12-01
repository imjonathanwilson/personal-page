## 1. Implementation
- [x] 1.1 Add KeyValueStore and CloudFront Function (`terraform/origin_verify.tf`, `terraform/functions/origin_verify.js`)
- [x] 1.2 Attach the function to `default_cache_behavior` as viewer-request
- [x] 1.3 Restrict `web-server-sg` to the CloudFront origin-facing prefix list on port 80; drop 443
- [x] 1.4 Add CloudFront Function / KeyValueStore / prefix-list permissions in `terraform-backend/main.tf` (apply role incl. tagging, plan role; boundary unchanged)
- [x] 1.5 Update CLAUDE.md, `plans/session-handoff.md`, Terraform output descriptions

## 2. Rollout (in this order)
- [x] 2.1 Cloudflare request-header rule adds `X-Origin-Verify` (already done)
- [ ] 2.2 Apply `terraform-backend` by hand: `cd terraform-backend && terraform apply`
- [ ] 2.3 Merge and tag a release; CI applies `terraform/` (function is live but fails open, SG is locked to CloudFront). Note: the same apply replaces the EC2 instance when a newer AL2023 AMI exists (maintenance page during the swap).
- [ ] 2.3a Before populating the key: apex returns 200, and `aws cloudfront test-function --name jonathan-wilson-origin-verify --stage LIVE --if-match <ETag> --event-object fileb://event.json` with a no-header event returns the request (no error)
- [ ] 2.4 Populate the secret (needs the KVS ETag):
  ```bash
  KVS_ARN=$(cd terraform && terraform output -raw origin_verify_kvs_arn)
  ETAG=$(aws cloudfront-keyvaluestore describe-key-value-store --kvs-arn "$KVS_ARN" --query ETag --output text)
  aws cloudfront-keyvaluestore put-key --kvs-arn "$KVS_ARN" --key origin_verify \
    --value "$(pass show cloudflare/origin-verify-secret)" --if-match "$ETAG"
  ```
- [ ] 2.5 Verify immediately: `https://imjonathanwilson.me` returns 200, `www` returns 301, `https://d1ckpmp50t9j5g.cloudfront.net/` returns 301 to the apex, the EC2 public DNS name on port 80 times out
- [ ] 2.5a Kill switch if the apex returns 403/503 after 2.4 (restores fail-open in seconds, no redeploy):
  ```bash
  ETAG=$(aws cloudfront-keyvaluestore describe-key-value-store --kvs-arn "$KVS_ARN" --query ETag --output text)
  aws cloudfront-keyvaluestore delete-key --kvs-arn "$KVS_ARN" --key origin_verify --if-match "$ETAG"
  ```
- [x] 2.6 Point `scripts/smoke-tests.sh` and `scripts/lighthouse-audit.sh` at `https://imjonathanwilson.me`
