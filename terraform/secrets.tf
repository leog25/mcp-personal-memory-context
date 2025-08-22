resource "aws_secretsmanager_secret" "mcp" {
  name = "${local.name_prefix}-secrets"
  
  recovery_window_in_days = var.environment == "prod" ? 30 : 0

  tags = {
    Name = "${local.name_prefix}-secrets"
  }
}

resource "aws_secretsmanager_secret_version" "mcp" {
  secret_id = aws_secretsmanager_secret.mcp.id
  
  secret_string = jsonencode({
    auth_token = var.auth_token
  })
}