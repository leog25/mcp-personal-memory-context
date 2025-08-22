# Example Terraform variables file
# Copy this to terraform.tfvars and fill in your values

aws_region      = "us-east-1"
environment     = "prod"
project_name    = "mcp-memory"

# Domain configuration
domain_name     = "mcp.symentic.dev"
route53_zone_id = "Z0472748O1571L4E5JDJ"

# Secrets
auth_token  = "simple-test-token-123"
db_password = "PgSQL#2024$Secure!kL9mB3nV7xQ2wR5tY8"

# Container image
# Leave empty to create ECR repository, or specify existing image
container_image = "842733143746.dkr.ecr.us-east-1.amazonaws.com/mcp-memory-prod-app:latest" 

