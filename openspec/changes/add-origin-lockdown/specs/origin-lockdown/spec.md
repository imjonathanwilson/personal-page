## ADDED Requirements
### Requirement: CloudFront accepts only Cloudflare-proxied requests
The CloudFront distribution SHALL reject viewer requests that do not carry the `X-Origin-Verify` header matching the secret stored in the `origin_verify` key of its associated KeyValueStore, and SHALL remove that header before forwarding to the origin.

#### Scenario: Request through Cloudflare
- **WHEN** a request carries `X-Origin-Verify` equal to the stored secret
- **THEN** the header is removed and the request is served normally

#### Scenario: Direct request to the cloudfront.net hostname
- **WHEN** a request lacks the header or carries a different value
- **THEN** CloudFront responds with HTTP 301 to the same path on `https://imjonathanwilson.me`, so the request goes back through Cloudflare

#### Scenario: Request without the header on any other host
- **WHEN** a request without a valid `X-Origin-Verify` header arrives with a Host other than `*.cloudfront.net`
- **THEN** CloudFront responds with HTTP 403

#### Scenario: Secret not yet provisioned
- **WHEN** the `origin_verify` key does not exist in the KeyValueStore
- **THEN** the function fails open and the request is served unchanged

### Requirement: Secret kept out of source control
The origin verification secret SHALL NOT appear in Terraform configuration, state inputs, function code, or GitHub secrets; it SHALL be written to the KeyValueStore out of band.

#### Scenario: Public repository
- **WHEN** the repository, Terraform plans, or Actions logs are inspected
- **THEN** the secret value is absent

### Requirement: EC2 origin reachable only from CloudFront
The web server security group SHALL allow inbound traffic only on TCP port 80 from the AWS-managed CloudFront origin-facing prefix list.

#### Scenario: Direct access to the instance
- **WHEN** a client outside CloudFront connects to the instance public DNS name on port 80 or 443
- **THEN** the connection times out
