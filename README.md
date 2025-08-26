# AcronymIs

This is an application that is designed to map Acronyms to Definitions.

It provides definitions by hosting them at an endpoint, like this:

https://acronym.camerontod.com/STO

If that URL is visited from a human-powered web browser (desktop or mobile), then a very simple page is shown with the definition. For example:

> STO: **S**ingle **T**hreaded **O**wner - a person primarily responsible for delivery of an outcome. They might not do the work, but they understand the work being done and when it will be completed.

If the URL is linked via a [microbrowsers](https://24ways.org/2019/microbrowsers-are-everywhere/) (for example, an iMessage or Slack message), then the definition should be displayed in a preview.

![Example of inline microbrowser](assets/20250826_133008_good_link_preview_nike.jpg)

To support Microbrowser previews, the application uses [Open Graph Meta Tags](https://developers.facebook.com/docs/sharing/webmasters/) to summarise content. The following tags will be included in HTML output. The examples below are from the 24ways article linked above.

```html
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta
  property="og:url"
  name="twitter:url"
  content="https://24ways.org/2019/microbrowsers-are-everywhere/"
/>
<meta
  property="og:title"
  name="twitter:title"
  content="Microbrowsers are Everywhere"
/>
<meta
  property="og:description"
  name="twitter:description"
  content="Colin Bendell gets into the minutia of microbrowsers - the small previews of your site that are pervasive all around the web and through social media apps and search engines whenever an item of content on your site is referenced."
/>
<meta
  property="og:image"
  name="twitter:image"
  content="https://cloud.24ways.org/2019/sharing/microbrowsers-are-everywhere.png"
/>
<meta property="og:type" content="article" />
```

The [Google Rich Snippets Tool](https://developers.google.com/search/docs/appearance/structured-data) can be used to test output.

## Architecture

The app is hosted on AWS.

### Data storage

It uses a DynamoDB table to store acronym definitions. Definitions are keyed to acronym. They are stored case-aware, but looked up in a case-insensitive way.

```pseudocode
{
    "acronym": string,
    "definition": string,
    "lookup_count: integer
}
```

- acronym: a string, like 'sto'. strings must be url-safe, but can have mixed capitalisation.
- definition: markdown string. They are stored as markdown and converted to an appropriate format when displayed.
- lookup_count: an integer, incremented every time this definition is viewed.

HTML pages are served by a very simple Lambda which queries the DynamoDB based on the path called in the HTTP request.

For eaxmple, for https://acronym.camerontod.com/STO, the DynamoDB database would be queried for 'sto'. If there is a definition, a page would be rendered. The page is rendered in Lambda, rather than in the front-end, to support lookups from non-interactive clients.

### HTML Templating

The lambda has an HTML template for the page rendering. It is saved as a seperate file in the lambda package, and has placeholders for replacement based on the lookup from DynamoDB.

### API Access and Security

The Lambda is exposed via a Lambda Function URL. This URL is locked down via CORS so it will only respond to requests from a URL specified in CDK context.

The site is secured via HTTPs. It uses Amazon Cloudfront in front of the Lambda function URL.

- Domain for CORS will be specified in context before deployment.
- Certficate ARN will be specified in context when deploying, for association with the CloudFront distribution.
