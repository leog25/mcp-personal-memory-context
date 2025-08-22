#!/bin/bash
set -e

# Configuration
AWS_REGION=${AWS_REGION:-us-east-1}
AWS_ACCOUNT_ID=$(aws sts get-caller-identity --query Account --output text)
ECR_REPO="${AWS_ACCOUNT_ID}.dkr.ecr.${AWS_REGION}.amazonaws.com/mcp-memory-prod-app"
IMAGE_TAG=${IMAGE_TAG:-latest}

echo "🚀 Starting deployment to AWS ECS..."

# Login to ECR
echo "📦 Logging in to ECR..."
aws ecr get-login-password --region ${AWS_REGION} | docker login --username AWS --password-stdin ${AWS_ACCOUNT_ID}.dkr.ecr.${AWS_REGION}.amazonaws.com

# Build Docker image
echo "🔨 Building Docker image..."
docker build -t mcp-memory:${IMAGE_TAG} .

# Tag and push to ECR
echo "📤 Pushing image to ECR..."
docker tag mcp-memory:${IMAGE_TAG} ${ECR_REPO}:${IMAGE_TAG}
docker push ${ECR_REPO}:${IMAGE_TAG}

# Update ECS service
echo "🔄 Updating ECS service..."
aws ecs update-service \
  --cluster mcp-memory-prod-cluster \
  --service mcp-memory-prod-service \
  --force-new-deployment \
  --region ${AWS_REGION}

echo "✅ Deployment initiated! Monitor progress in AWS Console."
echo "🔗 https://console.aws.amazon.com/ecs/home?region=${AWS_REGION}"