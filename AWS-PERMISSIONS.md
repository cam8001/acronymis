# Required AWS Permissions for AcronymIs Deployment

## CDK Bootstrap Requirements

Before deploying, ensure your AWS account is bootstrapped for CDK:

```bash
npx cdk bootstrap
```

## Minimum IAM Permissions

The deploying user/role needs these permissions:

### Core Services
- **CloudFormation**: Full access to create/update/delete stacks
- **IAM**: Create roles and policies for Lambda execution
- **Lambda**: Create functions, function URLs, and manage code
- **DynamoDB**: Create tables with encryption and point-in-time recovery
- **CloudFront**: Create distributions and manage origins
- **CloudWatch**: Create dashboards and log groups
- **S3**: Access to CDK assets bucket (created during bootstrap)

### Specific Actions Required
```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": [
        "cloudformation:*",
        "iam:CreateRole",
        "iam:DeleteRole",
        "iam:AttachRolePolicy",
        "iam:DetachRolePolicy",
        "iam:PutRolePolicy",
        "iam:DeleteRolePolicy",
        "iam:GetRole",
        "iam:PassRole",
        "lambda:*",
        "dynamodb:CreateTable",
        "dynamodb:DeleteTable",
        "dynamodb:DescribeTable",
        "dynamodb:UpdateTable",
        "cloudfront:CreateDistribution",
        "cloudfront:UpdateDistribution",
        "cloudfront:DeleteDistribution",
        "cloudfront:GetDistribution",
        "cloudwatch:PutDashboard",
        "cloudwatch:DeleteDashboards",
        "logs:CreateLogGroup",
        "logs:DeleteLogGroup",
        "logs:PutRetentionPolicy",
        "s3:GetObject",
        "s3:PutObject",
        "acm:DescribeCertificate"
      ],
      "Resource": "*"
    }
  ]
}
```

## Runtime Permissions

The deployed Lambda function will have these permissions (automatically created by CDK):

- **DynamoDB**: Read/write access to the acronym-definitions table
- **CloudWatch Logs**: Write logs to its log group
- **X-Ray**: Put trace segments for distributed tracing

## Security Notes

- All IAM policies follow least privilege principle
- DynamoDB table uses AWS managed encryption
- Lambda function URL can be restricted via CORS settings
- CloudFront enforces HTTPS and can use custom certificates
- All resources are scoped to the specific stack and region
