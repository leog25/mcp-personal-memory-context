terraform {
  required_version = ">= 1.0"
  
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }
  }
  
  # backend "s3" {
  #   # Configure your backend
  #   # bucket = "your-terraform-state-bucket"
  #   # key    = "mcp-memory/terraform.tfstate"
  #   # region = "us-east-1"
  # }
}

provider "aws" {
  region  = var.aws_region
  profile = "leogao"
  
  default_tags {
    tags = {
      Project     = var.project_name
      Environment = var.environment
      ManagedBy   = "Terraform"
    }
  }
}

locals {
  name_prefix = "${var.project_name}-${var.environment}"
  
  azs = data.aws_availability_zones.available.names
  
  public_subnets  = [for i, az in local.azs : cidrsubnet(var.vpc_cidr, 8, i) if i < 2]
  private_subnets = [for i, az in local.azs : cidrsubnet(var.vpc_cidr, 8, i + 10) if i < 2]
  database_subnets = [for i, az in local.azs : cidrsubnet(var.vpc_cidr, 8, i + 20) if i < 2]
}

data "aws_availability_zones" "available" {
  state = "available"
}