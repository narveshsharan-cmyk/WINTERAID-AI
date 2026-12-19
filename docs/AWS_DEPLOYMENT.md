# WINTERAID AI — AWS Deployment Guide

> **Note:** AWS integration is provisioned via AWS SAM (`infrastructure/template.yaml`) and AWS Amplify (`amplify.yml`). Do not commit AWS credentials to source control.

## Prerequisites
- AWS CLI configured (`aws configure`)
- AWS SAM CLI installed (`sam --version`)
- Node.js 20+

## 1. Deploy Backend (AWS SAM)

```bash
cd infrastructure
sam build
sam deploy --guided
```

During `sam deploy --guided`:
- Stack name: `winteraid-ai-prod`
- Confirm IAM role creation for `WinterAidApiFunction` (least-privilege DynamoDB & S3 policies).
- Note the output `ApiEndpoint`, `CognitoUserPoolId`, and `CognitoClientId`.

## 2. Deploy Frontend (AWS Amplify Hosting)

1. Connect your Git repository in the AWS Amplify Console.
2. Amplify automatically detects `amplify.yml` at the repository root.
3. Add environment variable in Amplify Console:
   - `VITE_API_BASE_URL` = `<ApiEndpoint from SAM output>`
4. Trigger build & deploy.

## 3. Optional Amazon Bedrock Integration

To enable Amazon Bedrock for natural-language responses in the AI Relief Assistant:
1. Ensure model access is enabled in Amazon Bedrock (`anthropic.claude-3-haiku-20240307-v1:0`).
2. Add `bedrock:InvokeModel` permission to `WinterAidApiFunction` in `infrastructure/template.yaml`.
3. Set `BEDROCK_ENABLED=true` in Lambda environment variables.
