module "vpc" {
  source  = "terraform-aws-modules/vpc/aws"
  version = "~> 5.0"

  name = "${local.name_prefix}-vpc"
  cidr = var.vpc_cidr

  azs              = local.azs
  public_subnets   = local.public_subnets
  private_subnets  = local.private_subnets
  database_subnets = local.database_subnets

  enable_nat_gateway = true
  single_nat_gateway = var.environment == "dev" ? true : false
  enable_dns_hostnames = true
  enable_dns_support   = true

  create_database_subnet_group = true
  create_database_subnet_route_table = true

  tags = {
    Name = "${local.name_prefix}-vpc"
  }
}