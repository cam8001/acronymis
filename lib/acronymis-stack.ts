import * as cdk from "aws-cdk-lib";
import * as dynamodb from "aws-cdk-lib/aws-dynamodb";
import * as lambda from "aws-cdk-lib/aws-lambda-nodejs";
import * as cloudfront from "aws-cdk-lib/aws-cloudfront";
import * as origins from "aws-cdk-lib/aws-cloudfront-origins";
import * as acm from "aws-cdk-lib/aws-certificatemanager";
import * as cloudwatch from "aws-cdk-lib/aws-cloudwatch";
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

    // Lambda Function URL
    const functionUrl = acronymLookupFunction.addFunctionUrl({
      authType: cdk.aws_lambda.FunctionUrlAuthType.NONE,
      cors: {
        allowedOrigins: corsOrigin ? [corsOrigin] : ["*"],
        allowedMethods: [cdk.aws_lambda.HttpMethod.GET],
        allowedHeaders: ["*"],
      },
    });

    // CloudFront distribution
    const certificate = certificateArn
      ? acm.Certificate.fromCertificateArn(this, "Certificate", certificateArn)
      : undefined;

    const distribution = new cloudfront.Distribution(
      this,
      "AcronymDistribution",
      {
        defaultBehavior: {
          origin: new origins.FunctionUrlOrigin(functionUrl),
          viewerProtocolPolicy:
            cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
          cachePolicy: cloudfront.CachePolicy.CACHING_DISABLED,
          originRequestPolicy: cloudfront.OriginRequestPolicy.CORS_S3_ORIGIN,
        },
        domainNames: domain ? [domain] : undefined,
        certificate: certificate,
      }
    );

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
