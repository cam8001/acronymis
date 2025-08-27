import { handler } from "../index.ts";

// Set environment variables
Deno.env.set("TABLE_NAME", "test-acronyms-table");
Deno.env.set("CORS_ORIGIN", "https://camerontod.com");

async function testLambda() {
  console.log("Testing Acronym Lookup Lambda locally...\n");

  try {
    // Load test event
    const event = JSON.parse(await Deno.readTextFile("./event.json"));

    console.log("Test Event:", JSON.stringify(event, null, 2));
    console.log("\n--- Running Lambda ---\n");

    // Import handler (this will run TypeScript directly)

    const result = await handler(event);

    console.log("Status Code:", result.statusCode);
    console.log("Headers:", JSON.stringify(result.headers, null, 2));
    //console.log("\nHTML Response (first 500 chars):");
    // console.log(result.body.substring(0, 500) + "...");
    console.log(result.body);
    return;
    // Test 404 case
    console.log("\n--- Testing 404 Case ---\n");
    const notFoundEvent = { ...event, rawPath: "/UNKNOWN" };
    const notFoundResult = await handler(notFoundEvent);

    console.log("404 Status Code:", notFoundResult.statusCode);
    console.log(
      '404 Response includes "Not Found":',
      notFoundResult.body.includes("Not Found")
    );
  } catch (error) {
    console.error("Test failed:", error);
  }
}

if (import.meta.main) {
  await testLambda();
}
