# Acronym Lookup Lambda

This Lambda function serves acronym definitions as HTML pages with Open Graph meta tags for rich social media previews.

## What it does

- Extracts acronym from URL path (e.g., `/STO` → looks up "sto")
- Queries DynamoDB for the definition
- Increments lookup counter
- Returns HTML page with definition and Open Graph tags
- Returns 404 for unknown acronyms

## Required Environment Variables

- `TABLE_NAME` - DynamoDB table name containing acronym definitions
- `CORS_ORIGIN` - (Optional) CORS origin, defaults to '\*'

## Event Format

Expects Lambda Function URL events with:

- `rawPath` or `path` - URL path containing the acronym
- `headers.host` - Domain name for Open Graph URL

## DynamoDB Item Structure

```json
{
  "acronym": "sto",
  "definition": "A person primarily responsible for delivery of an outcome.",
  "expansion": "**S**ingle **T**hreaded **O**wner",
  "lookup_count": 42
}
```

## Local Testing

To test, you need to build first to compile the Typescript to JS.

```bash
# Install dependencies
npm install

# Compile and build a JS package. Output will be in './dist'

# Run test
npm test

# Test with specific event
node -e "
const { handler } = require('./index.js');
const event = require('./event.json');
handler(event).then(console.log);
"
```

## Response Format

Returns HTML with:

- Open Graph meta tags for social previews
- Responsive CSS styling
- Markdown formatting support (bold/italic)
- 404 page for missing acronyms
