# AcronymIs

This is an application that maps acronyms to definitions, providing shareable URLs with rich preview support for microbrowsers.

It provides definitions by hosting them at an endpoint, like this:

https://acronym.camerontod.com/STO

## Quick Start

1. Configure CDK context values (see Configuration section)
2. Deploy: `npx cdk deploy`
3. Load example data: `npm run load-data`
4. Access definitions at: `https://your-domain.com/ACRONYM`

## Prerequisites

- AWS CLI configured with appropriate permissions
- Node.js 18+ and npm
- AWS CDK v2 (`npm install -g aws-cdk`)
- esbuild installed globally (`npm install -g esbuild`)

## How It Works

**Human browsers** see a simple page with the definition:
> STO: **S**ingle **T**hreaded **O**wner - a person primarily responsible for delivery of an outcome. They might not do the work, but they understand the work being done and when it will be completed.

**Microbrowsers** (iMessage, Slack, etc.) display rich previews using Open Graph meta tags.

![Example of inline microbrowser](assets/20250826_133008_good_link_preview_nike.jpg)

### Open Graph Support

The application generates Open Graph meta tags for rich social media previews:

```html
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta property="og:url" content="https://acronym.camerontod.com/STO" />
<meta property="og:title" content="STO - Single Threaded Owner" />
<meta property="og:description" content="A person primarily responsible for delivery of an outcome..." />
<meta property="og:type" content="article" />
```

Test previews with the [Google Rich Snippets Tool](https://developers.google.com/search/docs/appearance/structured-data).

## Architecture

The app is hosted on AWS using a serverless architecture:

```
Internet → CloudFront → Lambda Function URL → DynamoDB
```

### Data Storage

DynamoDB table structure:
- **Primary Key**: `acronym` (String) - case-insensitive lookup
- **Attributes**: 
  - `expansion` (String)(optional) The expanded acronym - eg, for lol, the value would be "Laugh Out Loud". Can use Markdown.
  - `definition` (String) - markdown format
  - `lookup_count` (Number) - incremented on each view

Example record:
```json
{
    "acronym": "sto",
    "expansion": "**S**ingle **T**hreaded **O**wner",
    "definition": "A person primarily responsible for delivery of an outcome.",
    "lookup_count": 42
}
```

Acronyms are stored case-aware but looked up case-insensitively. Definitions and expansions support markdown formatting.

### Lambda Function

- **Runtime**: Node.js (latest)
- **Trigger**: Lambda Function URL
- **Function**: Queries DynamoDB, renders HTML with Open Graph tags and body markup for interactive browsers
- **Template**: Separate HTML file with placeholders for dynamic content
- **Error Handling**: Returns 404 for missing acronyms

Example request flow:
1. `GET /STO` → Lambda queries DynamoDB for 'sto'
2. If found: renders HTML page with definition
3. If not found: returns 404 page

### Security & Access

- **HTTPS**: Enforced via CloudFront
- **CORS**: Restricted to specified domain (configured via CDK context)
- **CloudFront**: Origin Access Control (OAC) secures Lambda Function URL
- **Certificate**: Custom domain with SSL certificate (ARN specified in context)

## Configuration

Set these CDK context values before deployment:

```json
{
  "domain": "acronym.yourdomain.com",
  "certificateArn": "arn:aws:acm:us-east-1:123456789012:certificate/...",
  "corsOrigin": "https://yourdomain.com"
}
```

Update these values in `cdk.json` or pass them via command line:

```bash
npx cdk deploy --context domain=acronym.yourdomain.com --context certificateArn=arn:aws:acm:...
```

## Deployment

```bash
# Install dependencies
npm install

# Bootstrap CDK (first time only)
npx cdk bootstrap

# Deploy infrastructure
npx cdk deploy

# Load example data
npm run load-data

# View outputs
npx cdk outputs
```

## Development Setup

```bash
# Clone and install
git clone <repo-url>
cd acronymis
npm install

# Deploy to development
npx cdk deploy --context environment=dev

# Run tests
npm test

# Load example data for testing
npm run load-data
```

## API Documentation

Simple REST-like interface:

- `GET /{acronym}` - Returns HTML page with definition
- Returns 404 for unknown acronyms
- Increments lookup_count on successful requests

## Adding New Acronyms

You can add acronyms directly to DynamoDB or use the AWS CLI:

```bash
aws dynamodb put-item \
  --table-name acronym-definitions \
  --item '{
    "acronym": {"S": "new"},
    "expansion": {"S": "**N**ew **E**xample **W**ord"},
    "definition": {"S": "An example of a new acronym definition."},
    "lookup_count": {"N": "0"}
  }'
```

## Monitoring

- **CloudWatch Logs**: Lambda execution logs
- **CloudWatch Metrics**: Lambda invocations, errors, duration
- **X-Ray**: Distributed tracing enabled
- **CloudWatch Dashboard**: Application health overview

Access the dashboard through the AWS Console or the CloudWatch URL in the CDK outputs.

## Cost Considerations

- **DynamoDB**: On-demand pricing, minimal cost for small datasets
- **Lambda**: Pay-per-request, very low cost for typical usage
- **CloudFront**: Free tier covers most personal use cases
- **Certificate**: Free with AWS Certificate Manager

Estimated monthly cost for moderate usage (1000 requests): < $1 USD

## Troubleshooting

### Common Issues

1. **Certificate not found**: Ensure the certificate ARN is correct and in us-east-1 region
2. **Domain not resolving**: Update DNS records to point to CloudFront distribution
3. **CORS errors**: Check corsOrigin setting in CDK context
4. **404 errors**: Verify acronyms are loaded in DynamoDB table

### Logs

Check CloudWatch logs for the Lambda function:
```bash
aws logs tail /aws/lambda/AcronymisStack-AcronymLookupFunction --follow
```
