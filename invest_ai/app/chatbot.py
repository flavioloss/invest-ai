import asyncio
import os
from contextlib import AsyncExitStack

import nest_asyncio
from dotenv import load_dotenv
from invest_ai.app.process.llm import LLM

nest_asyncio.apply()

load_dotenv()


class InvestChatBot:
    def __init__(self):
        self.exit_stack = AsyncExitStack()
        self.available_tools = []
        self.sessions = {}
        # self.available_prompts.append({
        #     "name": prompt.name,
        #     "description": prompt.description,
        #     "arguments": prompt.arguments
        # })
        self.llm = LLM(
            model_name="gemini/gemini-2.5-flash",
            api_key=os.getenv("GEMINI_API_KEY"),
            temperature=0.1,
        )

    async def process_message(self, message):
        response = self.llm.complete_with_tools(
            messages=message,
            call_tools={}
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
                    arg_name = arg.name if hasattr(arg, "name") else arg.get("name", "")
                    print(f"    - {arg_name}")

    async def execute_prompt(self, prompt_name, args):
        """Execute a prompt with the given arguments."""
        session = self.sessions.get(prompt_name)
        if not session:
            print(f"Prompt '{prompt_name}' not found.")
            return

        try:
            result = await session.get_prompt(prompt_name, arguments=args)
            if result and result.messages:
                prompt_content = result.messages[0].content

                # Extract text from content (handles different formats)
                if isinstance(prompt_content, str):
                    text = prompt_content
                elif hasattr(prompt_content, "text"):
                    text = prompt_content.text
                else:
                    # Handle list of content items
                    text = " ".join(
                        item.text if hasattr(item, "text") else str(item)
                        for item in prompt_content
                    )

                print(f"\nExecuting prompt '{prompt_name}'...")
                await self.process_message(text)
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
            # try:
            query = input("\nQuery: ").strip()
            if not query:
                continue

            if query.lower() == "quit":
                break

            # Check for @resource syntax first
            if query.startswith("@"):
                # Remove @ sign
                asset = query[1:]
                if asset == "assets":
                    asset_type = (
                        asset.split()[1] if len(asset.split()) > 1 else None
                    )
                else:
                    asset = asset
                    await self.get_asset_info(asset_name=asset)
                continue

            # Check for /command syntax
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

                    # Parse arguments
                    for arg in parts[2:]:
                        if "=" in arg:
                            key, value = arg.split("=", 1)
                            args[key] = value

                    await self.execute_prompt(prompt_name, args)
                else:
                    print(f"Unknown command: {command}")
                continue

            await self.process_message(query)

            # except Exception as e:
            #     print(f"\nError: {str(e)}")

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
