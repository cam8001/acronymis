import * as cdk from 'aws-cdk-lib';
import { Template, Match } from 'aws-cdk-lib/assertions';
import * as Acronymis from '../lib/acronymis-stack';

describe('AcronymisStack', () => {
  let template: Template;

  beforeAll(() => {
    const app = new cdk.App({
      context: {
        domain: 'test.example.com',
        certificateArn: 'arn:aws:acm:us-east-1:123456789012:certificate/test',
        corsOrigin: 'https://test.example.com'
      }
    });
    const stack = new Acronymis.AcronymisStack(app, 'MyTestStack');
    template = Template.fromStack(stack);
  });

  test('DynamoDB Table Created', () => {
    template.hasResourceProperties('AWS::DynamoDB::Table', {
      TableName: 'acronym-definitions',
      BillingMode: 'PAY_PER_REQUEST',
      AttributeDefinitions: [
        {
          AttributeName: 'acronym',
          AttributeType: 'S'
        }
      ],
      KeySchema: [
        {
          AttributeName: 'acronym',
          KeyType: 'HASH'
        }
      ]
    });
  });

  test('Lambda Function Created', () => {
    template.hasResourceProperties('AWS::Lambda::Function', {
      Runtime: 'nodejs18.x',
      Handler: 'index.handler',
      Timeout: 30,
      MemorySize: 256
    });
  });

  test('Lambda Function URL Created', () => {
    template.hasResourceProperties('AWS::Lambda::Url', {
      AuthType: 'NONE'
    });
  });

  test('CloudFront Distribution Created', () => {
    template.hasResourceProperties('AWS::CloudFront::Distribution', {
      DistributionConfig: {
        Enabled: true,
        Aliases: ['test.example.com']
      }
    });
  });

  test('CloudWatch Dashboard Created', () => {
    template.hasResourceProperties('AWS::CloudWatch::Dashboard', {
      DashboardName: 'AcronymIs-Dashboard'
    });
  });

  test('Lambda has DynamoDB permissions', () => {
    // Just verify that an IAM policy exists with DynamoDB permissions
    template.resourceCountIs('AWS::IAM::Policy', 1);
    
    // Verify the policy has DynamoDB actions
    const policies = template.findResources('AWS::IAM::Policy');
    const policyDocument = Object.values(policies)[0].Properties.PolicyDocument;
    
    expect(policyDocument.Statement).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          Effect: 'Allow',
          Action: expect.arrayContaining(['dynamodb:GetItem', 'dynamodb:UpdateItem'])
        })
      ])
    );
  });
});
