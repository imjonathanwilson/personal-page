output "web_server_public_ip" {
  description = "Public IP address of the web server"
  value       = aws_eip.web_server.public_ip
}

output "web_server_public_dns" {
  description = "Public DNS of the web server"
  value       = aws_instance.web_server.public_dns
}

output "instance_id" {
  description = "EC2 instance ID"
  value       = aws_instance.web_server.id
}

output "ami_id" {
  description = "AMI ID used for the instance"
  value       = data.aws_ami.amazon_linux_2023_arm64.id
}

output "ami_name" {
  description = "AMI name used for the instance"
  value       = data.aws_ami.amazon_linux_2023_arm64.name
}

output "website_url" {
  description = "Direct EC2 URL; blocked by the security group (CloudFront origin-facing IPs only)"
  value       = "http://${aws_eip.web_server.public_ip}"
}

output "cloudfront_url" {
  description = "CloudFront URL; redirects to the apex domain once the origin_verify key is set (live site is the Cloudflare-proxied domain)"
  value       = "https://${aws_cloudfront_distribution.website.domain_name}"
}

output "cloudfront_domain" {
  description = "CloudFront domain name"
  value       = aws_cloudfront_distribution.website.domain_name
}

output "cloudfront_id" {
  description = "CloudFront distribution ID"
  value       = aws_cloudfront_distribution.website.id
}

output "maintenance_bucket_name" {
  description = "S3 bucket name for maintenance page"
  value       = aws_s3_bucket.maintenance.id
}

output "maintenance_bucket_website_endpoint" {
  description = "S3 bucket website endpoint"
  value       = aws_s3_bucket_website_configuration.maintenance.website_endpoint
}

output "maintenance_bucket_url" {
  description = "S3 bucket website URL"
  value       = "http://${aws_s3_bucket_website_configuration.maintenance.website_endpoint}"
}

output "ec2_schedule_info" {
  description = "EC2 instance automated start/stop schedule"
  value = {
    start_time = "6:00 AM ET (11:00 UTC) daily"
    stop_time  = "11:00 PM ET (04:00 UTC) daily"
    timezone   = "Eastern Time (UTC-5/UTC-4 during DST)"
  }
}

output "ssm_transfer_bucket_name" {
  description = "Private S3 bucket used by Ansible's aws_ssm connection for file transfer"
  value       = aws_s3_bucket.ssm_transfer.id
}

output "origin_verify_kvs_arn" {
  description = "ARN of the KeyValueStore holding the origin_verify secret (populated by hand)"
  value       = aws_cloudfront_key_value_store.origin_verify.arn
}
