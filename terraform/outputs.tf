output "alb_dns_name" {
  description = "DNS name of the load balancer"
  value       = aws_lb.main.dns_name
}

output "app_url" {
  description = "URL of the MCP server"
  value       = "https://${var.domain_name}"
}

output "mcp_sse_endpoint" {
  description = "MCP SSE endpoint URL"
  value       = "https://${var.domain_name}/mcp/sse"
}

output "rds_endpoint" {
  description = "RDS instance endpoint"
  value       = aws_db_instance.main.endpoint
  sensitive   = true
}

output "ecs_cluster_name" {
  description = "Name of the ECS cluster"
  value       = aws_ecs_cluster.main.name
}

output "ecs_service_name" {
  description = "Name of the ECS service"
  value       = aws_ecs_service.app.name
}

output "ecr_repository_url" {
  description = "URL of the ECR repository (if created)"
  value       = try(aws_ecr_repository.app[0].repository_url, "Not created - using external image")
}