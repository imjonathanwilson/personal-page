# Origin lockdown: CloudFront only serves requests carrying the secret
# X-Origin-Verify header that Cloudflare adds.
#
# The repository and CI logs are public, so the secret value is NOT in
# Terraform. Terraform creates an empty KeyValueStore; populate it by hand:
#
#   KVS_ARN=$(terraform output -raw origin_verify_kvs_arn)
#   ETAG=$(aws cloudfront-keyvaluestore describe-key-value-store \
#     --kvs-arn "$KVS_ARN" --query ETag --output text)
#   aws cloudfront-keyvaluestore put-key --kvs-arn "$KVS_ARN" \
#     --key origin_verify --value "$(pass show cloudflare/origin-verify-secret)" \
#     --if-match "$ETAG"
#
# Until the key exists the function fails open (see functions/origin_verify.js).

resource "aws_cloudfront_key_value_store" "origin_verify" {
  name    = "${var.project_name}-origin-verify"
  comment = "Holds the origin_verify secret; populated out of band"
}

resource "aws_cloudfront_function" "origin_verify" {
  name    = "${var.project_name}-origin-verify"
  runtime = "cloudfront-js-2.0"
  comment = "Reject requests that did not pass through Cloudflare"
  publish = true
  code    = file("${path.module}/functions/origin_verify.js")

  key_value_store_associations = [aws_cloudfront_key_value_store.origin_verify.arn]
}
