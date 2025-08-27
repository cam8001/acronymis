const mockDynamoDB = {
  send: async (command: any) => {
    console.log("Mock DynamoDB command:", command.constructor.name);

    if (command.constructor.name === "GetCommand") {
      if (command.input.Key.acronym === "sto") {
        return {
          Item: {
            acronym: "sto",
            definition:
              "A person primarily responsible for delivery of an outcome.",
            display_acronym: "STO",
            expansion: "**S**ingle **T**hreaded **O**wner",
            lookup_count: 42,
          },
        };
      }
      return { Item: null };
    }

    if (command.constructor.name === "UpdateCommand") {
      return {};
    }

    return {};
  },
};

export const DynamoDBDocumentClient = {
  from: () => {
    console.log("Mock DynamoDBDocumentClient.from() called");
    return mockDynamoDB;
  },
};

export class GetCommand {
  input: any;
  constructor(params: any) {
    this.input = params;
    console.log("Mock GetCommand created with:", params);
  }
}

export class UpdateCommand {
  input: any;
  constructor(params: any) {
    this.input = params;
    console.log("Mock UpdateCommand created with:", params);
  }
}
