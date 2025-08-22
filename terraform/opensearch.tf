# Optional: OpenSearch Serverless Collection for vector search
# Uncomment and configure if you want Terraform to manage OpenSearch

# resource "aws_opensearchserverless_security_policy" "encryption" {
#   name = "${local.name_prefix}-encryption"
#   type = "encryption"
#   policy = jsonencode({
#     Rules = [
#       {
#         Resource = ["collection/${local.name_prefix}-*"]
#         ResourceType = "collection"
#       }
#     ],
#     AWSOwnedKey = true
#   })
# }

# resource "aws_opensearchserverless_security_policy" "network" {
#   name = "${local.name_prefix}-network"
#   type = "network"
#   policy = jsonencode({
#     Rules = [{
#       Resource = ["collection/${local.name_prefix}-memory"]
#       ResourceType = "collection"
#     }]
#     AllowFromPublic = false
#     SourceVPCEs = [aws_opensearchserverless_vpc_endpoint.main.id]
#   })
# }

# resource "aws_opensearchserverless_collection" "memory" {
#   name = "${local.name_prefix}-memory"
#   type = "VECTORSEARCH"
#   
#   depends_on = [
#     aws_opensearchserverless_security_policy.encryption,
#     aws_opensearchserverless_security_policy.network
#   ]
# }

# resource "aws_opensearchserverless_access_policy" "data" {
#   name = "${local.name_prefix}-data"
#   type = "data"
#   policy = jsonencode({
#     Rules = [{
#       Resource = ["collection/${local.name_prefix}-memory"]
#       Permission = [
#         "aoss:CreateCollectionItems",
#         "aoss:UpdateCollectionItems",
#         "aoss:DescribeCollectionItems"
#       ]
#       ResourceType = "collection"
#     }, {
#       Resource = ["index/${local.name_prefix}-memory/*"]
#       Permission = [
#         "aoss:CreateIndex",
#         "aoss:UpdateIndex",
#         "aoss:DescribeIndex",
#         "aoss:ReadDocument",
#         "aoss:WriteDocument"
#       ]
#       ResourceType = "index"
#     }]
#     Principal = [aws_iam_role.ecs_task.arn]
#   })
# }

# resource "aws_security_group" "opensearch_vpc_endpoint" {
#   name_prefix = "${local.name_prefix}-os-vpce-"
#   vpc_id      = module.vpc.vpc_id
#   
#   ingress {
#     from_port       = 443
#     to_port         = 443
#     protocol        = "tcp"
#     security_groups = [aws_security_group.ecs_tasks.id]
#   }
#   
#   egress {
#     from_port   = 0
#     to_port     = 0
#     protocol    = "-1"
#     cidr_blocks = ["0.0.0.0/0"]
#   }
# }

# resource "aws_opensearchserverless_vpc_endpoint" "main" {
#   name               = "${local.name_prefix}-vpce"
#   subnet_ids         = module.vpc.private_subnets
#   security_group_ids = [aws_security_group.opensearch_vpc_endpoint.id]
#   vpc_id            = module.vpc.vpc_id
# }