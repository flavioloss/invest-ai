import json
import os
import re
from typing import Any, Dict, List, Optional, Union, Tuple

import json_repair
from litellm import (
    completion,
    embedding,
    get_max_tokens,
    get_llm_provider,
    get_model_info,
    get_supported_openai_params,
)
from litellm.constants import (
    DEFAULT_REASONING_EFFORT_HIGH_THINKING_BUDGET,
    DEFAULT_REASONING_EFFORT_LOW_THINKING_BUDGET,
    DEFAULT_REASONING_EFFORT_MEDIUM_THINKING_BUDGET,
    DEFAULT_REASONING_EFFORT_MINIMAL_THINKING_BUDGET,
)

ANTHROPIC_THINKING_BUDGETS = {
    "minimal": DEFAULT_REASONING_EFFORT_MINIMAL_THINKING_BUDGET,
    "low": DEFAULT_REASONING_EFFORT_LOW_THINKING_BUDGET,
    "medium": DEFAULT_REASONING_EFFORT_MEDIUM_THINKING_BUDGET,
    "high": DEFAULT_REASONING_EFFORT_HIGH_THINKING_BUDGET,
}
ANTHROPIC_EFFORT_LEVELS = {"low", "medium", "high", "xhigh", "max"}
ANTHROPIC_EFFORT_ALIASES = {"minimal": "low"}


class LLM:
    def __init__(
        self,
        model_name: str,
        fallback_model_name: Optional[str] = None,
        api_key: str = None,
        fallback_api_key: str = None,
        max_tokens: int = 0,
        response_format: Optional[Dict[str, Any]] = None,
        available_tools: Optional[Dict[str, Any]] = None,
        reasoning_effort: Optional[str] = None,
        verbose: bool = False
    ):
        """
        Initialize the LLM class.

        Args:
            model_name (str): The name of the model to use.
            api_key (str, optional): The API key to use for authentication
            max_tokens (int, optional): The maximum number of tokens to generate. Defaults to 0.
            response_format (dict, optional): The format of the response. Defaults to None.
            reasoning_effort (str, optional): The level of reasoning effort to apply. Defaults to None.

        Examples:
            >>> llm = LLM(
            >>>     model_name="gemini/gemini-3.7-flash",
            )
            >>> response = llm.complete("What is a Gaussian?")

        If tool usage is enabled, provide available tools as a dictionary following the pattern below:
        {
            "<tool_name>": {
                "function": <function_name>,
                "description": "Detailed description",
                "args": {
                    "<arg1>": {
                        "description": "Detailed description",
                        "type": "str",
                    }
                }
            }
        }
        """
        self.model_name = model_name
        self.response_format = response_format
        self.fallback_setup = [
            {
                "model": fallback_model_name,
                "api_key": fallback_api_key
            }
        ] if fallback_model_name and fallback_api_key else []
        if max_tokens == 0:
            self.max_tokens = self.resolve_max_tokens(
                [model_name, *(fallback["model"] for fallback in self.fallback_setup)]
            )
        else:
            self.max_tokens = max_tokens
        self.available_tools = available_tools if available_tools is not None else {}
        self.verbose = verbose
        self.reasoning_effort = reasoning_effort
        self.tool_results = []
        self.tool_args_history = []
        self.tool_calls_count = {tool: 0 for tool in self.available_tools.keys()}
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
        if not api_key or not isinstance(api_key, str):
            raise ValueError("Invalid API key: must be a non-empty string.")
        self.api_key = api_key

    @staticmethod
    def resolve_max_tokens(model_names: List[str]) -> int:
        errors = []
        for model_name in model_names:
            try:
                max_tokens = get_max_tokens(model_name)
                if max_tokens:
                    return max_tokens
                errors.append(f"{model_name}: no max tokens mapped")
            except Exception as e:
                errors.append(f"{model_name}: {e}")
        raise ValueError(
            "Failed to determine max tokens for the provided models: " + "; ".join(errors)
        )

    @staticmethod
    def get_model_provider(model_name: str) -> Optional[str]:
        """Return the LiteLLM provider of a model, or None if it can't be resolved."""
        try:
            _, provider, _, _ = get_llm_provider(model=model_name)
            return provider
        except Exception:
            return None

    @staticmethod
    def format_tools(tools: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
        """Keep only the OpenAI tool schema keys (drops local keys such as 'callable')."""
        return [
            {"type": tool.get("type", "function"), "function": tool["function"]}
            for tool in tools
        ]

    @staticmethod
    def last_tool_call_has_thinking(messages: Optional[List[Dict[str, Any]]]) -> bool:
        for message in reversed(messages or []):
            if isinstance(message, dict) and message.get("role") == "assistant":
                if not message.get("tool_calls"):
                    return True
                return bool(message.get("thinking_blocks"))
        return True

    @staticmethod
    def strip_reasoning_artifacts(messages: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
        """Remove provider-specific reasoning data from assistant messages."""
        cleaned = []
        for message in messages:
            if isinstance(message, dict) and message.get("role") == "assistant":
                message = {
                    k: v for k, v in message.items()
                    if k not in ("thinking_blocks", "reasoning_content", "provider_specific_fields")
                }
            cleaned.append(message)
        return cleaned

    @staticmethod
    def get_claude_version(model_name: str) -> Optional[Tuple[int, int]]:
        """Parse the version of a Claude model name, e.g. 'claude-sonnet-5-5' -> (5, 5)."""
        match = re.search(
            r"claude-(?:opus|sonnet|haiku|fable|mythos)-(\d+)(?:-(\d{1,2}))?(?!\d)",
            model_name,
        )
        if not match:
            return None
        return int(match.group(1)), int(match.group(2) or 0)

    def uses_adaptive_thinking(self, model_name: str) -> bool:
        version = self.get_claude_version(model_name)
        return version is not None and version >= (4, 6)

    def supports_xhigh_effort(self, model_name: str) -> bool:
        version = self.get_claude_version(model_name)
        return version is not None and version >= (4, 7)

    def validate_completion_params(
        self,
        model_name: str,
        messages: Optional[List[Dict[str, Any]]] = None,
        response_format: Optional[Dict[str, Any]] = None,
        reasoning_effort: Optional[str] = None,
        tools: Optional[List[Dict[str, Any]]] = None,
    ) -> Dict[str, Any]:
        """Keep optional completion parameters compatible with a target model."""
        try:
            supported_params = get_supported_openai_params(model=model_name) or []
        except Exception:
            supported_params = []

        try:
            model_info = get_model_info(model_name) or {}
        except Exception:
            model_info = {}

        provider = self.get_model_provider(model_name)

        max_tokens = self.max_tokens
        model_max_tokens = model_info.get("max_output_tokens") or model_info.get("max_tokens")
        if model_max_tokens:
            max_tokens = min(max_tokens, model_max_tokens)

        if response_format is not None and (
            (supported_params and "response_format" not in supported_params)
            or (
                isinstance(response_format, dict)
                and response_format.get("type") == "json_schema"
                and model_info.get("supports_response_schema") is False
            )
        ):
            response_format = None

        if reasoning_effort is not None and (
            (supported_params and "reasoning_effort" not in supported_params)
            or model_info.get("supports_reasoning") is False
        ):
            reasoning_effort = None

        if tools is not None:
            if (
                (supported_params and "tools" not in supported_params)
                or model_info.get("supports_function_calling") is False
            ):
                raise ValueError(f"Model {model_name} does not support tool calling.")
            tools = self.format_tools(tools)

        if provider == "anthropic":
            response_format = None

        thinking = None
        output_config = None
        if provider == "anthropic" and reasoning_effort is not None:
            if self.uses_adaptive_thinking(model_name):
                effort = ANTHROPIC_EFFORT_ALIASES.get(reasoning_effort, reasoning_effort)
                if effort == "xhigh" and not self.supports_xhigh_effort(model_name):
                    effort = "high"
                if effort in ANTHROPIC_EFFORT_LEVELS:
                    thinking = {"type": "adaptive"}
                    output_config = {"effort": effort}
            else:
                thinking_budget = ANTHROPIC_THINKING_BUDGETS.get(reasoning_effort)
                if (
                    thinking_budget is not None
                    and max_tokens > thinking_budget
                    and (tools is None or self.last_tool_call_has_thinking(messages))
                ):
                    thinking = {"type": "enabled", "budget_tokens": thinking_budget}
            reasoning_effort = None

        return {
            "max_tokens": max_tokens,
            "response_format": response_format,
            "reasoning_effort": reasoning_effort,
            "tools": tools,
            "thinking": thinking,
            "output_config": output_config,
        }

    def get_completion_targets(self) -> List[Dict[str, Any]]:
        """Return the primary model followed by configured fallback models."""
        return [
            {"model": self.model_name, "api_key": self.api_key},
            *self.fallback_setup,
        ]

    def get_completion_params(
        self,
        model_name: str,
        api_key: str,
        messages: List[Dict[str, str]],
        response_format: Optional[Dict[str, Any]] = None,
        reasoning_effort: Optional[str] = None,
        tools: Optional[List[Dict[str, Any]]] = None,
    ) -> Dict[str, Any]:
        """Build a completion request with parameters supported by its model."""
        validated_params = self.validate_completion_params(
            model_name=model_name,
            messages=messages,
            response_format=response_format,
            reasoning_effort=reasoning_effort,
            tools=tools,
        )
        completion_params = {
            "model": model_name,
            "messages": messages,
            "api_key": api_key,
            "max_tokens": validated_params["max_tokens"],
            "drop_params": True,
        }
        for param in ("response_format", "reasoning_effort", "tools", "thinking", "output_config"):
            if validated_params[param] is not None:
                completion_params[param] = validated_params[param]
        return completion_params

    def complete(
        self,
        user_message: Union[str, List[Dict[str, str]]],
        response_format: Optional[Dict[str, Any]] = None,
        reasoning_effort: Optional[str] = None,
    ):
        """
        Generate a completion using the given model.

        Args:
            user_message (Union[str, List[Dict[str, str]]]): The user's message to generate a response to.
                If a string, it will be used as the content of a single message.
                If a list of dictionaries, each dictionary should contain the following keys:
                    - role (str): The role of the message (either "user" or "system").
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
            raise ValueError("user_message must be a string or a list of dictionaries.")

        requested_response_format = response_format or self.response_format
        requested_reasoning_effort = reasoning_effort or self.reasoning_effort
        errors = []
        for target in self.get_completion_targets():
            try:
                response_obj = completion(
                    **self.get_completion_params(
                        model_name=target["model"],
                        api_key=target["api_key"],
                        messages=messages,
                        response_format=requested_response_format,
                        reasoning_effort=requested_reasoning_effort,
                    )
                )

                return {
                    "message": response_obj.choices[0].message.content,
                    "model": target["model"],
                    "provider_model": getattr(response_obj, "model", None),
                    "completion_tokens": response_obj.usage.completion_tokens,
                    "prompt_tokens": response_obj.usage.prompt_tokens,
                    "total_tokens": response_obj.usage.total_tokens,
                }
            except Exception as e:
                errors.append((target["model"], e))
                if self.verbose:
                    print(f"Completion with {target['model']} failed: {e}")

        raise RuntimeError(
            "Completion failed: "
            + "; ".join(f"{model}: {error}" for model, error in errors)
        ) from errors[-1][1]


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
            if isinstance(result, str):
                try:
                    data = json_repair.loads(result)
                    if isinstance(data, (dict, list)):
                        return (True, data)
                except (json.JSONDecodeError, ValueError, TypeError):
                    pass
            return (False, result)

    def fix_tool_args(self, args):
        """
        For any key in args, if the value is a dict with 'description', replace it with the string.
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


    def complete_with_gemini_tools(
            self, 
            messages: List[Dict[str, str]],
            tools: List[Dict[str, Any]]
        ) -> Union[str, Any]:
        """
        Call the LLM with the given messages and tools using Gemini's tool calling.
        
        Parameters
        ----------
        messages : List[Dict[str, str]]
            A list of chat messages.
        tools : List[Dict[str, Any]]
            List of tool declarations that the model is allowed to invoke.
        
        Returns
        -------
        Union[str, Any]
            The final response from the LLM after tool calls have been processed.
        
        Tools needs to be defined in the format:
            def get_weather(day):
                weather_data = {
                    "Monday": "Sunny",
                    "Tuesday": "Rainy",
                    "Wednesday": "Cloudy",
                    "Thursday": "Windy",
                    "Friday": "Snowy"
                }
                return weather_data.get(day, "Unknown")

            get_weather_declaration ={
                "type": "function",
                "callable": get_weather,
                "function": {
                    "name": "get_weather",
                    "description": "Get the current weather in a given location",
                    "parameters": {
                        "type": "object",
                        "properties": {
                            "day": {
                                "type": "string",
                                "description": "The day of the week, e.g. Monday",
                            },
                        },
                        "required": ["day"],
                    },
                },
            }
            tools = [get_weather_declaration]
        
        """
        if isinstance(messages, str):
            messages = [{"role": "user", "content": messages}]

        self.tool_calls_count = {tool["function"]["name"]: 0 for tool in tools}
        self.tool_results = []
        self.tool_args_history = []

        tool_name_to_callable = {tool["function"]["name"]: tool["callable"] for tool in tools}
        usage = {"completion_tokens": 0, "prompt_tokens": 0, "total_tokens": 0}

        successful_model = None
        targets = self.get_completion_targets()
        active_target_idx = 0
        active_provider = None

        def build_result(message: Optional[str]) -> Dict[str, Any]:
            return {"message": message or "", "model": successful_model, **usage}

        while True:
            response = None
            errors = []
            for target_idx in range(active_target_idx, len(targets)):
                target = targets[target_idx]
                provider = self.get_model_provider(target["model"])
                request_messages = messages
                if active_provider is not None and provider != active_provider:
                    request_messages = self.strip_reasoning_artifacts(messages)
                try:
                    response = completion(
                        **self.get_completion_params(
                            model_name=target["model"],
                            api_key=target["api_key"],
                            messages=request_messages,
                            reasoning_effort=self.reasoning_effort,
                            tools=tools,
                        )
                    )
                except Exception as e:
                    errors.append((target["model"], e))
                    if self.verbose:
                        print(f"Completion with tools using {target['model']} failed: {e}")
                    continue
                messages[:] = request_messages
                successful_model = target["model"]
                active_target_idx = target_idx
                active_provider = provider
                break

            if response is None:
                raise RuntimeError(
                    "Completion with tools failed: "
                    + "; ".join(f"{model}: {error}" for model, error in errors)
                ) from errors[-1][1]

            for key in usage:
                usage[key] += getattr(response.usage, key, 0) or 0

            response_message = response.choices[0].message
            tool_calls = response_message.tool_calls or []
            if not tool_calls:
                return build_result(response_message.content)

            messages.append(response_message.model_dump())
            for tool_call in tool_calls:
                function_name = tool_call.function.name
                self.called_tool = function_name
                self.tool_args = json.loads(tool_call.function.arguments or "{}")
                self.tool_args_history.append(self.tool_args)
                self.tool_calls_count[function_name] = (
                    self.tool_calls_count.get(function_name, 0) + 1
                )
                if self.tool_calls_count[function_name] > 3:
                    return build_result(
                        f"Tool {function_name} called too many times without "
                        "progress. Ending execution."
                    )
                if function_name not in tool_name_to_callable:
                    tool_result = f"Tool {function_name} not available."
                else:
                    with get_client().start_as_current_observation(
                        name=function_name,
                        as_type="tool",
                        input=self.tool_args,
                    ) as tool_span:
                        try:
                            tool_result = tool_name_to_callable[function_name](**self.tool_args)
                            tool_result = tool_result if isinstance(tool_result, str) else str(tool_result)
                            self.tool_results.append(tool_result)
                        except Exception as e:
                            tool_span.update(level="ERROR", status_message=str(e))
                            raise
                        self.tool_attrs = tool_name_to_callable[function_name].__dict__
                        tool_span.update(
                            output=tool_result,
                            metadata=self.tool_attrs,
                        )

                messages.append({
                    "role": "tool",
                    "tool_call_id": tool_call.id,
                    "name": function_name,
                    "content": tool_result
                })


    def complete_with_tools(
        self,
        user_message: Union[str, List[Dict[str, str]]],
        call_tools: Union[Dict[str, Any], List[Any]] = None,
        insert_tool_call_instruction: bool = False,
        chat_history: Optional[List[Dict[str, str]]] = None,
    ) -> Union[str, Any]:
        """
        Call the LLM with the given messages and tools.

        Parameters
        ----------
        user_message : Union[str, List[Dict[str, str]]]
            The current user request or a list of chat messages. If a string is
            provided, it is wrapped as a single user message:
            {"role": "user", "content": user_message}.
        call_tools : Dict[str, Any]
            Mapping of tool names to tool callables that the
            model is allowed to invoke in this call.
        insert_tool_call_instruction : bool, optional
            If True, a system message describing how to call tools is inserted
            at the start of the messages.
        chat_history : List[Dict[str, str]], optional
            Prior conversation messages to prepend to the current request.
            Each message should contain a ``role`` and ``content`` key.
        """
        if not call_tools:
            call_tools = self.available_tools

        self.available_tools = call_tools
        if not self.available_tools:
            self.available_tools.update(call_tools)
            self.tool_calls_count = {tool: 0 for tool in self.available_tools.keys()}

        if isinstance(user_message, str):
            current_messages = [{"role": "user", "content": user_message}]
        else:
            current_messages = user_message

        self.messages = [
            dict(message)
            for message in (chat_history or []) + current_messages
        ]

        if insert_tool_call_instruction:
            if not self.messages or self.messages[0]["role"] != "system":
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
        message = response["message"]

        if re.search(r"[\"']tool_calls[\"']|[\"']tool[\"']", message):
            message_json = self.attempt_json_parse(message)

            if not call_tools:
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
                available_tools=call_tools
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
            self.tool_args = function_args
            self.tool_args_history.append(function_args)

            if tool_name in available_tools.keys():
                self.tool_calls_count[tool_name] = (
                    self.tool_calls_count.get(tool_name, 0) + 1
                )
                if self.tool_calls_count[tool_name] > 3:
                    return {
                        "message": (
                            f"Tool {tool_name} called too many times without "
                            "progress. Ending execution."
                        )
                    }
                with get_client().start_as_current_observation(
                    name=tool_name,
                    as_type="tool",
                    input=function_args,
                ) as tool_span:
                    try:
                        if self.verbose:
                            print(
                                f"Calling tool: {tool_name} "
                                f"with args: {function_args}"
                            )
                        tools_outputs[tool_name] = (
                            available_tools[tool_name]["function"](**function_args)
                        )
                        tool_span.update(output=tools_outputs[tool_name])
                    except Exception as e:
                        tools_outputs[tool_name] = f"Error calling tool: {e}"
                        tool_span.update(
                            output=tools_outputs[tool_name],
                            level="ERROR",
                            status_message=str(e),
                        )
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
            self.messages, call_tools=available_tools
        )
