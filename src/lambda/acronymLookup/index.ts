import {
  LambdaFunctionURLEvent,
  LambdaFunctionURLHandler,
  LambdaFunctionURLResult,
} from "aws-lambda";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import {
  DynamoDBDocumentClient,
  GetCommand,
  UpdateCommand,
} from "@aws-sdk/lib-dynamodb";

import he from "he";

// @todo - Move HTML templates into their own files
// @todo - Parse markdown via a library rather than using regex (suggest marked)
// @todo - Sanitize output HTML (suggest DOMPurify)

const dynamoClient = new DynamoDBClient({});
const docClient = DynamoDBDocumentClient.from(dynamoClient);

const TABLE_NAME = process.env.TABLE_NAME!;
const CORS_ORIGIN = process.env.CORS_ORIGIN || "*";

// HTML template for rendering acronym definitions
const HTML_TEMPLATE = `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta property="og:url" content="{{OG_URL}}">
    <meta property="og:title" content="{{OG_TITLE}}">
    <meta property="og:description" content="{{OG_DESCRIPTION}}">
    <meta property="og:type" content="article">
    <title>{{TITLE}}</title>
    <style>
        body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            max-width: 800px;
            margin: 2rem auto;
            padding: 1rem;
            line-height: 1.6;
        }
        .acronym { font-size: 1.5rem; margin-bottom: 1rem; }
        .definition { font-size: 1.1rem; color: #333; }
    </style>
</head>
<body>
    <div class="acronym">{{HTML_ACRONYM_DISPLAY}}</div>
    <div class="definition">{{HTML_DEFINITION}}</div>
</body>
</html>`;

const NOT_FOUND_HTML = `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Acronym Not Found</title>
    <style>
        body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            max-width: 800px;
            margin: 2rem auto;
            padding: 1rem;
            text-align: center;
        }
    </style>
</head>
<body>
    <h1>Acronym Not Found</h1>
    <p>The requested acronym definition could not be found.</p>
</body>
</html>`;

/**
 *
 * @param input a string value, from our DynamoDB table.
 * @returns an HTML safe string.
 */
const parseOutPutValue = (input: string): string => {
  let output = input;
  return output;
};

/**
 * Cleans up text, removing any markup, markdown, and unclosed quotes.
 *
 * @param input a string value, from our DynamoDB table.
 * @returns a plain text string, suitable for embedding in an HTML attribute.
 */
const stripMarkdown = (input: string): string => {
  return input;
};

const toSafeText = (input: string): string => {
  return he.encode(input);
};

export const handler: LambdaFunctionURLHandler = async (
  event: LambdaFunctionURLEvent
): Promise<LambdaFunctionURLResult> => {
  console.log("Event:", JSON.stringify(event, null, 2));

  try {
    // Extract acronym from path
    const path = event.rawPath || event.requestContext.http.path || "";
    const acronym = path.substring(1).toLowerCase(); // Remove leading slash and convert to lowercase

    if (!acronym) {
      return {
        statusCode: 404,
        headers: {
          "Content-Type": "text/html",
          "Access-Control-Allow-Origin": CORS_ORIGIN,
        },
        body: NOT_FOUND_HTML,
      };
    }

    // Query DynamoDB for the acronym
    const getCommand = new GetCommand({
      TableName: TABLE_NAME,
      Key: { acronym },
    });

    const result = await docClient.send(getCommand);

    if (!result.Item) {
      return {
        statusCode: 404,
        headers: {
          "Content-Type": "text/html",
          "Access-Control-Allow-Origin": CORS_ORIGIN,
        },
        body: NOT_FOUND_HTML,
      };
    }

    // Increment lookup count
    const updateCommand = new UpdateCommand({
      TableName: TABLE_NAME,
      Key: { acronym },
      UpdateExpression: "ADD lookup_count :inc",
      ExpressionAttributeValues: {
        ":inc": 1,
      },
    });

    await docClient.send(updateCommand);

    // Prepare data for template
    const definition = result.Item.definition || "";
    const expansion = result.Item.expansion || "";
    const displayAcronym = result.Item.display_acronym || "";

    // Simple markdown to HTML conversion for basic formatting
    const { marked } = await import("marked");

    const htmlDefinition = await marked(definition);

    const expansionHtml = expansion
      .replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>")
      .replace(/\*(.*?)\*/g, "<em>$1</em>");

    const ogTitle = expansion
      ? `${displayAcronym} - ${expansion.replace(/\*\*/g, "")}`
      : displayAcronym;
    const description = definition.replace(/\*\*/g, "").substring(0, 160);
    const url = `https://${event.headers.host}` + toSafeText(path);

    const htmlAcronymDisplay = expansion
      ? `${displayAcronym}: ${expansionHtml}`
      : displayAcronym;

    // Replace template placeholders
    const html = HTML_TEMPLATE.replace(/{{TITLE}}/g, toSafeText(ogTitle))
      .replace(/{{OG_URL}}/g, url)
      .replace(/{{OG_TITLE}}/g, toSafeText(ogTitle))
      .replace(/{{OG_DESCRIPTION}}/g, toSafeText(description))
      .replace(/{{HTML_ACRONYM_DISPLAY}}/g, htmlAcronymDisplay)
      .replace(/{{HTML_DEFINITION}}/g, htmlDefinition);

    return {
      statusCode: 200,
      headers: {
        "Content-Type": "text/html",
        "Access-Control-Allow-Origin": CORS_ORIGIN,
      },
      body: html,
    };
  } catch (error) {
    console.error("Error:", error);

    return {
      statusCode: 500,
      headers: {
        "Content-Type": "text/html",
        "Access-Control-Allow-Origin": CORS_ORIGIN,
      },
      body: "<html><body><h1>Internal Server Error</h1></body></html>",
    };
  }
};
