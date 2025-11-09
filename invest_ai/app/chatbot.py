import asyncio
import os
from contextlib import AsyncExitStack

import nest_asyncio
from dotenv import load_dotenv
from invest_ai.app.process.llm import LLM
from invest_ai.app.process.prompts import (
    INVEST_VALUE_SYSTEM_PROMPT,
    INVEST_VALUE_USER_PROMPT,
)
from invest_ai.app.process.tools import (
    update_investments,
    get_investment_allocation,
    execute_investments,
)

nest_asyncio.apply()

load_dotenv()


def init_tools():
    return {
        "get_investment_allocation": {
            "function": get_investment_allocation,
            "description": (
                "Calculates the monetary value to be invested in each asset "
                "based on the user's desired allocation for a specific asset type."
            ),
            "args": {
                "user_id": {
                    "description": "The unique identifier of the user.",
                    "type": "integer",
                },
                "asset_type": {
                    "description": "The type of asset (e.g., stocks, bonds).",
                    "type": "string",
                },
                "investment_value": {
                    "description": (
                        "The total amount of money to be invested "
                        "across the specified asset type."
                    ),
                    "type": "number",
                },
            },
        },
        "execute_investments": {
            "function": execute_investments,
            "description": (
                "Executes investments for a user by updating the investment values "
                "for each asset based on a provided allocation dictionary."
            ),
            "args": {
                "user_id": {
                    "description": "The unique identifier of the user.",
                    "type": "integer",
                },
                "asset_type": {
                    "description": "The type of asset (e.g., stocks, bonds).",
                    "type": "string",
                },
                "alloc_dict": {
                    "description": (
                        "A dictionary mapping tick codes to investment values "
                        "to be added to each asset."
                    ),
                    "type": "object",
                },
            },
        },
    }


class InvestChatBot:
    def __init__(self):
        self.exit_stack = AsyncExitStack()
        self.available_tools = init_tools()
        self.available_prompts = [
            {
                "name": "invest_value",
                "description": """Given a user's ID and Investment value, calculate the monetary value for 
each investment based on each investment's desired allocation. Then, ask the user if he wants to execute 
the investments.""",
                "arguments": ["user_id", "asset_type", "investment_value"],
            }
        ]
        self.llm = LLM(
            model_name="gemini/gemini-2.5-flash",
            api_key=os.getenv("GEMINI_API_KEY"),
            temperature=0.1,
            available_tools=self.available_tools,
            verbose=True,
        )
        self.update_investments = False
        self.user_id = None

    async def process_message(self, message):
        response = self.llm.complete_with_tools(
            messages=message,
            call_tools=self.available_tools,
            insert_tool_call_instruction=True,
        )
        print(response["message"])
        return response["message"]

    async def list_prompts(self):
        """List all available prompts."""
        if not self.available_prompts:
            print("No prompts available.")
            return

        print("\nAvailable prompts:")
        for prompt in self.available_prompts:
            print(f"- {prompt['name']}: {prompt['description']}")
            if prompt["arguments"]:
                print("  Arguments:")
                for arg in prompt["arguments"]:
                    print(f"    - {arg}")

    async def execute_prompt(self, prompt_name, args):
        """Execute a prompt with the given arguments."""
        if prompt_name not in [p["name"] for p in self.available_prompts]:
            print(f"Prompt '{prompt_name}' not found.")
            return

        try:
            if prompt_name == "invest_value":
                if list(args.keys()) != ["user_id", "asset_type", "investment_value"]:
                    print(
                        "Invalid arguments. Required arguments are: "
                        "user_id, asset_type, investment_value"
                    )
                    return

                system_message = INVEST_VALUE_SYSTEM_PROMPT
                user_message = INVEST_VALUE_USER_PROMPT.format(
                    user_id=args.get("user_id"),
                    asset_type=args.get("asset_type"),
                    investment_value=args.get("investment_value"),
                )
                self.update_investments = True
                self.user_id = args.get("user_id")

            print(f"\nExecuting prompt '{prompt_name}'...")
            print(f"System Message: {system_message}")
            print(f"User Message: {user_message}\n")
            await self.process_message(
                [
                    {"role": "system", "content": system_message},
                    {"role": "user", "content": user_message},
                ]
            )
        except Exception as e:
            print(f"Error: {e}")

    async def chat_loop(self):
        print("\nMCP Chatbot Started!")
        print("Type your queries or 'quit' to exit.")
        print("Use @assets <asset type> to see available assets")
        print("Use @<asset> to get information on a specific asset")
        print("Use /prompts to list available prompts")
        print("Use /prompt <name> <arg1=value1> to execute a prompt")

        while True:
            try:
                query = input("\nQuery: ").strip()
                if not query:
                    continue

                if query.lower() == "quit":
                    break

                if query.startswith("@"):
                    asset = query[1:]
                    if asset == "assets":
                        asset_type = (
                            asset.split()[1] if len(asset.split()) > 1 else None
                        )
                    else:
                        asset = asset
                        await self.get_asset_info(asset_name=asset)
                    continue

                if query.startswith("/"):
                    parts = query.split()
                    command = parts[0].lower()

                    if command == "/prompts":
                        await self.list_prompts()
                    elif command == "/prompt":
                        if len(parts) < 2:
                            print("Usage: /prompt <name> <arg1=value1> <arg2=value2>")
                            continue

                        prompt_name = parts[1]
                        args = {}

                        for arg in parts[2:]:
                            if "=" in arg:
                                key, value = arg.split("=", 1)
                                args[key] = value
                            else:
                                print(
                                    "Usage: /prompt <name> <arg1=value1> <arg2=value2>"
                                )
                                break

                        print(f"Parsed args: {args}")
                        await self.execute_prompt(prompt_name, args)
                    else:
                        print(f"Unknown command: {command}")
                    continue

                await self.process_message(query)
                if self.update_investments:
                    try:
                        print("\nUpdating investments based on recent changes...")
                        update_investments(self.user_id)
                        print("Investments updated successfully.")
                        self.update_investments = False

                    except Exception as e:
                        print(f"\nError: {str(e)}")

            except Exception as e:
                print(f"\nError: {str(e)}")

    async def cleanup(self):
        await self.exit_stack.aclose()


async def main():
    chatbot = InvestChatBot()
    try:
        await chatbot.chat_loop()
    finally:
        await chatbot.cleanup()


if __name__ == "__main__":
    asyncio.run(main())
