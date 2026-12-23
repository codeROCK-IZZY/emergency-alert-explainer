#!/usr/bin/env bash
# Deploy the public demo to AWS Lambda with a function URL (always-free tier: 1M requests and 400,000 GB-seconds
# a month). Creates on the first run, updates code afterwards. Needs the AWS CLI signed in.
#   FUNCTION=heedline-demo bash scripts/deploy_lambda.sh
set -euo pipefail
export MSYS_NO_PATHCONV=1
cd "$(dirname "$0")/.."
FN=${FUNCTION:-heedline-demo}
ZIP=build/lambda/heedline-lambda.zip
ROLE=$FN-role
AWS="aws --cli-read-timeout 300 --cli-connect-timeout 60"

if ! $AWS iam get-role --role-name "$ROLE" >/dev/null 2>&1; then
  $AWS iam create-role --role-name "$ROLE" --assume-role-policy-document \
    '{"Version":"2012-10-17","Statement":[{"Effect":"Allow","Principal":{"Service":"lambda.amazonaws.com"},"Action":"sts:AssumeRole"}]}' >/dev/null
  $AWS iam attach-role-policy --role-name "$ROLE" --policy-arn arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole
  echo "role created; waiting for it to propagate"; sleep 12
fi
ROLE_ARN=$($AWS iam get-role --role-name "$ROLE" --query Role.Arn --output text)

$AWS logs create-log-group --log-group-name "/aws/lambda/$FN" 2>/dev/null || true
$AWS logs put-retention-policy --log-group-name "/aws/lambda/$FN" --retention-in-days 7

if $AWS lambda get-function --function-name "$FN" >/dev/null 2>&1; then
  $AWS lambda update-function-code --function-name "$FN" --zip-file "fileb://$ZIP" --query LastUpdateStatus --output text
else
  # 256 MB is plenty: a lookup is two small HTTPS calls to the NWS API. At this size the free 400,000 GB-seconds
  # is 1.6 million seconds of run time a month.
  $AWS lambda create-function --function-name "$FN" --runtime nodejs22.x --architectures x86_64 \
    --handler src/lambda.handler --role "$ROLE_ARN" --memory-size 256 --timeout 25 \
    --zip-file "fileb://$ZIP" --description "Heedline public demo (official multilingual weather alert text; nothing stored)" \
    --environment "Variables={HEEDLINE_RATE=60}" --query State --output text
  $AWS lambda wait function-active-v2 --function-name "$FN"
  $AWS lambda create-function-url-config --function-name "$FN" --auth-type NONE --query FunctionUrl --output text
  $AWS lambda add-permission --function-name "$FN" --statement-id public-url --action lambda:InvokeFunctionUrl \
    --principal "*" --function-url-auth-type NONE >/dev/null
  # Since late 2025 a public URL also needs lambda:InvokeFunction, limited to calls that come through the URL.
  if ! $AWS lambda add-permission --function-name "$FN" --statement-id public-url-invoke --action lambda:InvokeFunction \
      --principal "*" --invoked-via-function-url >/dev/null 2>&1; then
    ${PY_BOTO:-python} -c "import boto3; boto3.client('lambda').add_permission(FunctionName='$FN', StatementId='public-url-invoke', Action='lambda:InvokeFunction', Principal='*', InvokedViaFunctionUrl=True)" \
      || echo "WARNING: add the InvokeFunction permission (InvokedViaFunctionUrl=true) or the URL answers 403"
  fi
fi
$AWS lambda wait function-updated-v2 --function-name "$FN"
# Cap how many copies can run at once (free), so a flood of requests can't run up the free-tier allowance.
$AWS lambda put-function-concurrency --function-name "$FN" --reserved-concurrent-executions "${CONCURRENCY:-5}" >/dev/null 2>&1 \
  || echo "note: reserved concurrency not set (the account's unreserved pool is too small); the per-address rate limit still applies"
echo "url: $($AWS lambda get-function-url-config --function-name "$FN" --query FunctionUrl --output text)"
