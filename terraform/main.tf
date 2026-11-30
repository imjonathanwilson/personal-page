terraform {
  required_version = ">= 1.0"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 6.71"
    }
  }

  backend "s3" {
    bucket       = "jonathan-wilson-terraform-state"
    key          = "website/terraform.tfstate"
    region       = "us-east-1"
    encrypt      = true
    use_lockfile = true
    # Profile removed - uses AWS credentials from environment (GitHub Actions) or default profile (local)
  }
}

provider "aws" {
  region  = var.aws_region
  profile = var.aws_profile

  default_tags {
    tags = {
      Project     = "JonathanWilson90s"
      Environment = var.environment
      ManagedBy   = "Terraform"
    }
  }
}

# Data source for latest Amazon Linux 2023 ARM64 AMI
data "aws_ami" "amazon_linux_2023_arm64" {
  most_recent = true
  owners      = ["amazon"]

  filter {
    name   = "name"
    values = ["al2023-ami-2023.*-arm64"]
  }

  filter {
    name   = "architecture"
    values = ["arm64"]
  }

  filter {
    name   = "virtualization-type"
    values = ["hvm"]
  }
}

# VPC
resource "aws_vpc" "main" {
  #checkov:skip=CKV2_AWS_11:VPC flow logs add CloudWatch/S3 cost; single-instance personal VPC with no private workloads
  cidr_block           = var.vpc_cidr
  enable_dns_hostnames = true
  enable_dns_support   = true

  tags = {
    Name = "${var.project_name}-vpc"
  }
}

# Lock down the VPC default security group (no rules; nothing uses it)
resource "aws_default_security_group" "default" {
  vpc_id = aws_vpc.main.id

  tags = {
    Name = "${var.project_name}-default-sg-locked"
  }
}

# Internet Gateway
resource "aws_internet_gateway" "main" {
  vpc_id = aws_vpc.main.id

  tags = {
    Name = "${var.project_name}-igw"
  }
}

# Public Subnet
resource "aws_subnet" "public" {
  #checkov:skip=CKV_AWS_130:Public subnet; the web server needs a public address and there is no NAT gateway
  vpc_id                  = aws_vpc.main.id
  cidr_block              = var.public_subnet_cidr
  availability_zone       = data.aws_availability_zones.available.names[0]
  map_public_ip_on_launch = true

  tags = {
    Name = "${var.project_name}-public-subnet"
  }
}

# Route Table
resource "aws_route_table" "public" {
  vpc_id = aws_vpc.main.id

  route {
    cidr_block = "0.0.0.0/0"
    gateway_id = aws_internet_gateway.main.id
  }

  tags = {
    Name = "${var.project_name}-public-rt"
  }
}

# Route Table Association
resource "aws_route_table_association" "public" {
  subnet_id      = aws_subnet.public.id
  route_table_id = aws_route_table.public.id
}

# Security Group
data "aws_ec2_managed_prefix_list" "cloudfront_origin_facing" {
  name = "com.amazonaws.global.cloudfront.origin-facing"
}

resource "aws_security_group" "web_server" {
  #checkov:skip=CKV_AWS_382:Instance needs outbound internet for package updates and SSM/AWS APIs and has no NAT or VPC endpoints
  name        = "web-server-sg"
  description = "Security group for web server"
  vpc_id      = aws_vpc.main.id

  # Only CloudFront origin-facing IPs may reach nginx. The origin protocol
  # policy is http-only, so port 443 is not exposed. The managed prefix list
  # counts ~55 rules against the 60-rule SG quota; keep this the only ingress.
  ingress {
    description     = "HTTP from CloudFront origin-facing IPs"
    from_port       = 80
    to_port         = 80
    protocol        = "tcp"
    prefix_list_ids = [data.aws_ec2_managed_prefix_list.cloudfront_origin_facing.id]
  }

  egress {
    description = "All outbound"
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }

  tags = {
    Name = "${var.project_name}-web-sg"
  }
}

# EC2 Instance - Graviton (ARM64)
resource "aws_instance" "web_server" {
  #checkov:skip=CKV_AWS_135:Setting ebs_optimized on the existing instance forces replacement (state has false); t4g instances are EBS-optimized by default
  #checkov:skip=CKV_AWS_88:Instance is the CloudFront origin in a public subnet with an Elastic IP; no NAT/ALB by design to save cost
  #checkov:skip=CKV_AWS_126:Detailed (1-minute) monitoring is a paid add-on; basic monitoring is sufficient for a personal site
  ami           = data.aws_ami.amazon_linux_2023_arm64.id
  instance_type = var.instance_type # t4g.small for Graviton

  subnet_id                   = aws_subnet.public.id
  vpc_security_group_ids      = [aws_security_group.web_server.id]
  iam_instance_profile        = aws_iam_instance_profile.ec2_profile.name
  associate_public_ip_address = true

  root_block_device {
    volume_type           = "gp3"
    volume_size           = 20
    encrypted             = true
    delete_on_termination = true
  }

  user_data = <<-EOF
              #!/bin/bash
              yum update -y
              yum install -y python3 python3-pip
              EOF

  metadata_options {
    http_endpoint               = "enabled"
    http_tokens                 = "required"
    http_put_response_hop_limit = 1
  }

  tags = {
    Name = "${var.project_name}-web-server"
  }
}

# Data source for availability zones
data "aws_availability_zones" "available" {
  #checkov:skip=CKV_AWS_394:Only the first available AZ name is used for a single subnet; pinning zone identity is not needed
  state = "available"
}

# Elastic IP
resource "aws_eip" "web_server" {
  instance = aws_instance.web_server.id
  domain   = "vpc"

  tags = {
    Name = "${var.project_name}-eip"
  }

  depends_on = [aws_internet_gateway.main]
}

# Generate Ansible inventory
resource "local_file" "ansible_inventory" {
  content = templatefile("${path.module}/templates/inventory.tpl", {
    instance_id = aws_instance.web_server.id
    bucket_name = aws_s3_bucket.ssm_transfer.id
  })
  filename = "${path.module}/../ansible/inventory/hosts"
}
