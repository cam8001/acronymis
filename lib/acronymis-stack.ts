import * as cdk from "aws-cdk-lib";
import * as dynamodb from "aws-cdk-lib/aws-dynamodb";
import * as lambda from "aws-cdk-lib/aws-lambda-nodejs";
import * as cloudfront from "aws-cdk-lib/aws-cloudfront";
import * as origins from "aws-cdk-lib/aws-cloudfront-origins";
import * as acm from "aws-cdk-lib/aws-certificatemanager";
import * as cloudwatch from "aws-cdk-lib/aws-cloudwatch";
import * as iam from "aws-cdk-lib/aws-iam";
import * as cr from "aws-cdk-lib/custom-resources";
import { Construct } from "constructs";

export class AcronymisStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    // Get context values
    const domain = this.node.tryGetContext("domain");
    const certificateArn = this.node.tryGetContext("certificateArn");
    const corsOrigin = this.node.tryGetContext("corsOrigin");

    // DynamoDB table for acronym definitions
    const acronymTable = new dynamodb.Table(this, "AcronymTable", {
      tableName: "acronym-definitions",
      partitionKey: {
        name: "acronym",
        type: dynamodb.AttributeType.STRING,
      },
      billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
      encryption: dynamodb.TableEncryption.AWS_MANAGED,
      pointInTimeRecoverySpecification: {
        pointInTimeRecoveryEnabled: true,
      },
      removalPolicy: cdk.RemovalPolicy.RETAIN,
    });

    // Lambda function for acronym lookup
    const acronymLookupFunction = new lambda.NodejsFunction(
      this,
      "AcronymLookupFunction",
      {
        entry: "src/lambda/acronymLookup/index.ts",
        runtime: cdk.aws_lambda.Runtime.NODEJS_LATEST,
        handler: "handler",
        timeout: cdk.Duration.seconds(30),
        memorySize: 256,
        environment: {
          TABLE_NAME: acronymTable.tableName,
          CORS_ORIGIN: corsOrigin || "*",
        },
        tracing: cdk.aws_lambda.Tracing.ACTIVE,
        // esbuild will only bundle what's imported by index.ts.
        // Test files won't be included, since they're not imported.
        bundling: {
          minify: true,
          sourceMap: true,
        },
      }
    );

    // Grant Lambda permissions to read/write DynamoDB table
    acronymTable.grantReadWriteData(acronymLookupFunction);

    // Add sample data to the table
    new cr.AwsCustomResource(this, "SampleData", {
      onUpdate: {
        service: "DynamoDB",
        action: "putItem",
        parameters: {
          TableName: acronymTable.tableName,
          Item: {
            acronym: { S: "sto" },
            definition: { S: "A person primarily responsible for delivery of an outcome. They might not do the work, but they understand the work being done and when it will be completed." },
            expansion: { S: "**S**ingle **T**hreaded **O**wner" },
            lookup_count: { N: "0" }
          }
        },
        physicalResourceId: cr.PhysicalResourceId.of("sample-data-sto")
      },
      policy: cr.AwsCustomResourcePolicy.fromSdkCalls({
        resources: [acronymTable.tableArn]
      })
    });

    // Lambda Function URL with AWS_IAM auth for CloudFront OAC
    const functionUrl = acronymLookupFunction.addFunctionUrl({
      authType: cdk.aws_lambda.FunctionUrlAuthType.AWS_IAM,
    });

    // CloudFront Function to handle favicon.ico
    const faviconFunction = new cloudfront.Function(this, "FaviconFunction", {
      code: cloudfront.FunctionCode.fromInline(`
function handler(event) {
    var request = event.request;
    if (request.uri === '/favicon.ico') {
        return {
            statusCode: 404,
            statusDescription: 'Not Found',
            headers: {
                'content-type': { value: 'text/plain' },
                'cache-control': { value: 'public, max-age=86400' }
            }
        };
    }
    return request;
}
      `),
    });

    // CloudFront distribution with OAC
    const certificate = certificateArn
      ? acm.Certificate.fromCertificateArn(this, "Certificate", certificateArn)
      : undefined;

    const distribution = new cloudfront.Distribution(
      this,
      "AcronymDistribution",
      {
        defaultBehavior: {
          origin:
            origins.FunctionUrlOrigin.withOriginAccessControl(functionUrl),
          viewerProtocolPolicy:
            cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
          cachePolicy: cloudfront.CachePolicy.CACHING_DISABLED,
          originRequestPolicy: cloudfront.OriginRequestPolicy.CORS_S3_ORIGIN,
          functionAssociations: [
            {
              function: faviconFunction,
              eventType: cloudfront.FunctionEventType.VIEWER_REQUEST,
            },
          ],
        },
        domainNames: domain ? [domain] : undefined,
        certificate: certificate,
      }
    );

    // Grant CloudFront permission to invoke the Lambda function URL
    acronymLookupFunction.addPermission("AllowCloudFront", {
      principal: new iam.ServicePrincipal("cloudfront.amazonaws.com"),
      action: "lambda:InvokeFunctionUrl",
      sourceArn: `arn:aws:cloudfront::${this.account}:distribution/${distribution.distributionId}`,
    });

    // CloudWatch Dashboard
    const dashboard = new cloudwatch.Dashboard(this, "AcronymDashboard", {
      dashboardName: "AcronymIs-Dashboard",
    });

    dashboard.addWidgets(
      new cloudwatch.GraphWidget({
        title: "Lambda Invocations",
        left: [acronymLookupFunction.metricInvocations()],
        width: 12,
      }),
      new cloudwatch.GraphWidget({
        title: "Lambda Errors",
        left: [acronymLookupFunction.metricErrors()],
        width: 12,
      }),
      new cloudwatch.GraphWidget({
        title: "Lambda Duration",
        left: [acronymLookupFunction.metricDuration()],
        width: 12,
      }),
      new cloudwatch.GraphWidget({
        title: "DynamoDB Read/Write Capacity",
        left: [
          acronymTable.metricConsumedReadCapacityUnits(),
          acronymTable.metricConsumedWriteCapacityUnits(),
        ],
        width: 12,
      })
    );

    // Outputs
    new cdk.CfnOutput(this, "FunctionUrl", {
      value: functionUrl.url,
      description: "Lambda Function URL",
    });

    new cdk.CfnOutput(this, "CloudFrontUrl", {
      value: `https://${distribution.distributionDomainName}`,
      description: "CloudFront Distribution URL",
    });

    if (domain) {
      new cdk.CfnOutput(this, "CustomDomainUrl", {
        value: `https://${domain}`,
        description: "Custom Domain URL",
      });
    }

    new cdk.CfnOutput(this, "TableName", {
      value: acronymTable.tableName,
      description: "DynamoDB Table Name",
    });
  }
}
