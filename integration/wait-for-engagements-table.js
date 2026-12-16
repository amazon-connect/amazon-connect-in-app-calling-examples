//  Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
//  SPDX-License-Identifier: MIT-0

// Global setup of the real-call test. The API server of the multi-user sample answers requests
// before the DynamoDB table that it creates on its first start is ready, and a call fails until then.
// This waits until the table is active. It returns at once when the table already exists.
const path = require('path');

const sampleFolder = path.resolve(__dirname, '../Web/amazon-connect-multi-user-web-calling-sample');
// The AWS SDK and the table name come from the sample, which the real-call test needs installed anyway.
const { DynamoDBClient, DescribeTableCommand } = require(
  require.resolve('@aws-sdk/client-dynamodb', { paths: [sampleFolder] })
);
const { config } = require(path.join(sampleFolder, 'server/config/config'));

module.exports = async () => {
  const client = new DynamoDBClient();
  const tableName = config.database.tableName;
  const deadline = Date.now() + 60_000;
  let status = 'not found';

  while (Date.now() < deadline) {
    try {
      const { Table } = await client.send(new DescribeTableCommand({ TableName: tableName }));
      status = Table.TableStatus;
      if (status === 'ACTIVE') {
        return;
      }
    } catch (error) {
      // The API server has not created the table yet. Any other error ends the run.
      if (error.name !== 'ResourceNotFoundException') {
        throw error;
      }
    }
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  throw new Error(
    `The DynamoDB table "${tableName}" is not active after 60 seconds (status: ${status}). See multi-user-api-server.log.`
  );
};
