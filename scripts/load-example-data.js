#!/usr/bin/env node

const { DynamoDBClient } = require('@aws-sdk/client-dynamodb');
const { DynamoDBDocumentClient, PutCommand } = require('@aws-sdk/lib-dynamodb');
const fs = require('fs');
const path = require('path');

// Configuration
const TABLE_NAME = process.env.TABLE_NAME || 'acronym-definitions';
const REGION = process.env.AWS_REGION || 'ap-southeast-2';

// Initialize DynamoDB client
const dynamoClient = new DynamoDBClient({ region: REGION });
const docClient = DynamoDBDocumentClient.from(dynamoClient);

async function loadExampleData() {
    try {
        // Read example data
        const dataPath = path.join(__dirname, '..', 'example-data.json');
        const exampleData = JSON.parse(fs.readFileSync(dataPath, 'utf8'));
        
        console.log(`Loading ${exampleData.length} example records into table: ${TABLE_NAME}`);
        
        // Load each record
        for (const record of exampleData) {
            const command = new PutCommand({
                TableName: TABLE_NAME,
                Item: record
            });
            
            await docClient.send(command);
            console.log(`✓ Loaded: ${record.acronym.toUpperCase()}`);
        }
        
        console.log('\n✅ All example data loaded successfully!');
        console.log('\nYou can now test the application with these acronyms:');
        exampleData.forEach(record => {
            console.log(`  - ${record.acronym.toUpperCase()}: ${record.expansion.replace(/\*\*/g, '')}`);
        });
        
    } catch (error) {
        console.error('❌ Error loading example data:', error);
        process.exit(1);
    }
}

// Run the script
loadExampleData();
