import json
import re
from typing import Any, Dict, List, Optional, Union, Tuple

from litellm import completion


class LLM:
    """LLM that support tool calling."""

    def __init__(
        self,
        model_name: str,
        api_key: str = None,
        temperature: Optional[float] = 0.1,
        max_tokens: Optional[int] = 4096,
        response_format: Optional[str] = {
            "type": None, 
            "enforce_validation": True
        },
        available_tools: Optional[Dict[str, Any]] = {},
        verbose: bool = False,
    ):
        self.model_name = model_name
        self.api_key = api_key
        self.temperature = temperature
        self.max_tokens = max_tokens
        self.response_format = response_format
        self.available_tools = available_tools
        self.verbose = verbose
        self.tool_calls_count = {tool: 0 for tool in available_tools.keys()}
        self.tool_system_prompt = """
You can respond in text or call tools to generate results.
If a tool is needed, respond ONLY with the following JSON structure:
{{
    'tool_calls': [
        {{
            'tool': <tool name 1>,
            'args': {{
                'x': <value for x>,
                'y': <value for y>
            }}
        }},
        {{
            'tool': <tool name 2>,
            'args': {{'z': <value for z>, ...}}
        }}
    ]
}}
Do not include any other text.
If no tool is needed, respond with a string.
Available tools: {available_tools}
"""
        self.broken_json_fix_prompt_struct = """
{{
    "tool_calls": [
        {{
            'tool': <tool name 1>,
            'args': {{
                '<arg name 1>': <value for arg 1>,
                '<arg name 2>': <value for arg 2>
            }}
        }}
    ]
}}"""

    def complete(
        self,
        user_message: Union[str, List[Dict[str, str]]]
    ):
        """
        Generate a completion using the given model.

        Args:
            user_message (Union[str, List[Dict[str, str]]]):
                The user's message to generate a response to.
                If a string, it will be used as the content of a message.
                If a list of dictionaries, each dictionary should contain the
                following keys:
                    - role (str): The role of the message ("user" or "system").
                    - content (str): The content of the message.
        Returns:
            dict: A dictionary with the following keys:
                - message (str): The generated response message
                - completion_tokens (int): The number of completion tokens
                - prompt_tokens (int): The number of prompt tokens
                - total_tokens (int): The total number of tokens used
        """
        if isinstance(user_message, str):
            messages = [{"content": user_message, "role": "user"}]
        elif isinstance(user_message, list):
            messages = user_message
        else:
            raise ValueError(
                "user_message must be a string "
                "or a list of dictionaries."
            )

        try:
            response_obj = completion(
                model=self.model_name,
                messages=messages,
                api_key=self.api_key,
                max_tokens=self.max_tokens,
                temperature=self.temperature,
                response_format=self.response_format,
            )

            return {
                "message": response_obj.choices[0].message.content,
                "completion_tokens": response_obj.usage.completion_tokens,
                "prompt_tokens": response_obj.usage.prompt_tokens,
                "total_tokens": response_obj.usage.total_tokens,
            }
        except Exception as e:
            return {"error": f"An unexpected error occurred: {e}"}

    def light_process_response(self, response: str) -> str:
        """Process the response to extract JSON data from various patterns."""
        response = response.strip()

        match = re.search(r"Calling tools:\s*(\[.*\])", response, re.DOTALL)
        if match:
            return match.group(1)

        match = re.search(r"(\{.*\}|\[.*\])", response, re.DOTALL)
        if match:
            return match.group(1)
        return response

    def handle_broken_message(
        self, broken_message: str, desired_structure: str = None
    ) -> str:
        fixed_message = self.complete(
            user_message=f"""You are tasked with fixing a broken JSON \
structure. Your goal is to take a malformed JSON response and correct it \
to match a specified structure without adding any new keys. Follow these \
steps carefully:

1. First, examine the desired JSON structure:
<desired_structure>
{desired_structure}
</desired_structure>

This structure represents the correct format that the final JSON should follow.
Pay close attention to the keys and nested structure.

2. Now, here is the broken JSON message that needs to be fixed:
<broken_message>
{broken_message}
</broken_message>

Remember, the goal is to produce a valid JSON object that matches the desired \
structure exactly, without introducing any new keys or altering the \
overall structure.""",
        )
        return fixed_message["message"]

    def validate_json_output(self, result: str) -> Tuple[bool, Any]:
        """Validate and parse JSON output."""
        try:
            data = json.loads(result)
            return (True, data)
        except json.JSONDecodeError:
            return (False, result)

    def fix_tool_args(self, args):
        """
        For any key in args, if the value is a dict with 'description',
        replace it with the string.
        """
        if isinstance(args, dict):
            args = args.copy()
            for k, v in args.items():
                if isinstance(v, dict) and "description" in v:
                    args[k] = v["description"]
        return args

    def normalize_tool_calls(self, obj):
        """
        Recursively search for tool call structures and normalize to:
        { "tool_calls": [ { "tool": ..., "args": ... } ] }
        Also flattens any arg if its value is a dict with 'description'.
        """
        if (
            isinstance(obj, dict)
            and "tool_calls" in obj
            and isinstance(obj["tool_calls"], list)
        ):
            tool_calls = []
            for call in obj["tool_calls"]:
                if isinstance(call, dict) and 'args' in call:
                    call = call.copy()
                    call['args'] = self.fix_tool_args(call['args'])
                tool_calls.append(call)
            return {"tool_calls": tool_calls}
        if isinstance(obj, dict) and "tool" in obj and "args" in obj:
            return {"tool_calls": [
                {"tool": obj["tool"], "args": self.fix_tool_args(obj["args"])}
            ]}
        if isinstance(obj, dict):
            for v in obj.values():
                result = self.normalize_tool_calls(v)
                if result:
                    return result
        if isinstance(obj, list):
            for item in obj:
                result = self.normalize_tool_calls(item)
                if result:
                    return result
        return None

    def attempt_json_parse(
        self,
        message: str,
        max_attempts: int = 3,
        desired_structure: str = None
    ) -> Union[str, dict]:
        """Attempt to parse JSON from the message with multiple strategies."""

        if not isinstance(message, str):
            message = json.dumps(message)

        if not desired_structure:
            desired_structure = self.broken_json_fix_prompt_struct
        message_json = None
        for attempt in range(max_attempts):
            valid, result = self.validate_json_output(message)
            if valid:
                message_json = result
                norm_json = self.normalize_tool_calls(message_json)
                return norm_json if norm_json else message_json
            if attempt == 0:
                message = self.light_process_response(message)
            elif attempt == 1:
                message = self.handle_broken_message(
                    broken_message=message, desired_structure=desired_structure
                )
        else:
            return message

    def complete_with_tools(
        self,
        messages: Union[str, List[Dict[str, str]]],
        call_tools: Dict[str, Any],
        insert_tool_call_instruction: bool = False,
        chat_history: List[Dict[str, str]] = []
    ) -> Union[str, Any]:
        """
        Call the LLM with the given messages and tools.

        Parameters
        ----------
        messages : Union[str, List[Dict[str, str]]]
            The current user request or a list of chat messages. If a string is
            provided, it is wrapped as a single user message:
            {"role": "user", "content": messages}.
        call_tools : Dict[str, Any]
            Mapping of tool names to tool callables or tool metadata that the
            model is allowed to invoke.
        insert_tool_call_instruction : bool, optional
            If True, a system message describing how to call tools is inserted
            at the start of the messages.
        chat_history : List[Dict[str, str]], optional
            Prior conversation messages to prepend to the current request.
            Each item should be a dict with at least:
                {
                    "role": "system" | "user" | "assistant",
                    "content": "<message text>"
                }
            The list is concatenated before `messages` so the model can use
            the full conversation context when generating a response.
        """
        self.available_tools = call_tools
        self.messages = messages
        if isinstance(self.messages, str):
            self.messages = [{"role": "user", "content": self.messages}]

        self.messages = chat_history + self.messages

        if insert_tool_call_instruction:
            if self.messages[0]["role"] != "system":
                self.messages.insert(0, {
                    "role": "system",
                    "content": self.tool_system_prompt.format(
                        available_tools=call_tools
                    )
                })
            else:
                self.messages[0]["content"] += self.tool_system_prompt.format(
                    available_tools=call_tools
                )

        response = self.complete(self.messages)
        if "error" in response:
            return response
        message = response["message"]

        if re.search(r"[\"']tool_calls[\"']|[\"']tool[\"']", message):
            message_json = self.attempt_json_parse(message)

            if not self.available_tools:
                return "No available tools to call."

            if isinstance(message_json, dict):
                if "tool_calls" in message_json:
                    message_tool = message_json["tool_calls"]
                elif "tool" in message_json:
                    message_tool = [message_json]

            elif (
                isinstance(message_json, list)
                and len(message_json) > 0
                and "tool" in message_json[0]
            ):
                message_tool = message_json

            else:
                return message_json

            return self.handle_tools_call(
                tool_calls=message_tool,
                available_tools=self.available_tools
            )

        self.messages.append(
            {
                "role": "assistant",
                "content": response["message"]
            }
        )
        return response


    def handle_tools_call(
        self,
        tool_calls: List[Dict[str, Any]],
        available_tools: Dict[str, Any],
    ) -> Union[str, Any]:
        """Handle tool calling with proper message flow."""
        tools_outputs = {}
        for tool_call in tool_calls:
            tool_name = tool_call["tool"]
            function_args = tool_call["args"]

            if tool_name in available_tools.keys():
                self.tool_calls_count[tool_name] += 1
                if self.tool_calls_count[tool_name] > 3:
                    return (
                        f"Tool {tool_name} called too many times without "
                        "progress. Ending execution."
                    )
                try:
                    if self.verbose:
                        print(
                            f"Calling tool: {tool_name} "
                            f"with args: {function_args}"
                        )
                    tools_outputs[tool_name] = (
                        available_tools[tool_name]["function"](**function_args)
                    )
                except Exception as e:
                    tools_outputs[tool_name] = f"Error calling tool: {e}"
            else:
                tools_outputs[tool_name] = "Tool not available."

        self.messages.append(
            {
                "role": "assistant",
                "content": f"### Calling tools: {json.dumps(tool_calls)}"
            }
        )
        self.messages.append(
            {
                "role": "user",
                "content": "### Tools Outputs: " + json.dumps(tools_outputs)
            }
        )
        return self.complete_with_tools(
            self.messages, call_tools=self.available_tools
        )
