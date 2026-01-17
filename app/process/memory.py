import redis
import os
from typing import Dict, List
from datetime import datetime
import json


def init_redis():
    try:
        return redis.Redis(
            host=os.getenv("REDIS_HOST"),
            port=int(os.getenv("REDIS_PORT")),
            password=os.getenv("REDIS_PASSWORD"),
            decode_responses=True
        )

    except redis.RedisError as e:
        raise ConnectionError(f"Error connecting to Redis: {e}")


def process_chat_history(
        chat_history: List[Dict[str, str]],
        new_chat: bool,
        chat_messages: List[Dict[str, str]] = None,
        user_message: str = None,
        llm_response: str = None,
        memory_window: int = 5
):
    """
    Process and normalize a chat history for a given user interaction.

    Depending on whether this is a new chat or a continuation, this function
    filters out tool-related system messages, normalizes certain user
    messages, appends an assistant closing message when appropriate, and then
    returns either the full conversation or a truncated window of it.

    Parameters
    ----------
    chat_history : List[Dict[str, str]]
        The current persisted chat history, which will be extended and
        possibly truncated before being returned. Each entry is expected to
        have at least ``"role"`` and ``"content"`` keys.
    new_chat : bool
        Indicates whether this call corresponds to initializing a new chat
        from an existing list of messages (``chat_messages``) or appending a
        single user/assistant exchange to an existing history.
    chat_messages : List[Dict[str, str]], optional
        List of raw messages for a new chat session. Only used when
        ``new_chat`` is ``True``. Tool output and tool-calling messages are
        filtered out, and special user messages containing metadata are
        normalized before being added to ``chat_history``.
    user_message : str, optional
        The latest user message to append when ``new_chat`` is ``False``.
    llm_response : str, optional
        The assistant response corresponding to ``user_message``. If not
        provided when ``new_chat`` is ``False``, a default closing message
        of ``"End of this conversation"`` is used.
    memory_window : int, optional
        The maximum number of most recent messages (excluding the very first
        message in the history) to retain when returning the processed
        history. If the total number of messages exceeds ``memory_window``,
        the function returns a list consisting of the first message in
        ``chat_history`` plus the last ``memory_window`` messages; otherwise,
        the full ``chat_history`` is returned.

    Returns
    -------
    List[Dict[str, str]]
        The processed chat history after applying filtering, normalization,
        and optional truncation based on ``memory_window``.
    """
    if chat_messages is None:
        chat_messages = []

    if new_chat:

        for message in chat_messages:
            if message['role'] == 'user' and message['content'].startswith("### Tools Outputs:"):
                continue

            if message['role'] == 'assistant' and message['content'].startswith("### Calling tools:"):
                continue

            if message['role'] == 'user' and message['content'].startswith("### User id:"):
                message = message.copy()
                message['content'] = message['content'].split("### User Question: ", 1)[1]

            chat_history.append(message)

        if chat_history[-1]['role'] == 'user':
            chat_history.append({
                'role': 'assistant',
                'content': "End of this conversation"
            })

    else:
        if llm_response is None:
            llm_response = "End of this conversation"

        chat_history += [
            {"role": "user", "content": user_message},
            {"role": "assistant", "content": llm_response}
        ]

    if len(chat_history) > memory_window:
        tail_count = memory_window - 1
        return [chat_history[0]] + chat_history[-tail_count:]

    else:
        return chat_history


def insert_chat_history(
    user_id: int, 
    chat_history: List[Dict[str, str]],
    new_chat: bool = True
) -> Dict[str, str]:
    r = init_redis()
    hdb_id = f'chat-history-user-{user_id}'
    now = datetime.now().strftime("%Y-%m-%d %H:%M:%S")

    mapping = {
        "user_id": user_id,
        "chat_id": 1,
        "chat_subject": "Investment Assistance",
        "last_updated": now,
        "chat_history": json.dumps(chat_history)
    }

    if new_chat:
        mapping["created_at"] = now

    with r.pipeline() as pipe:
        try:
            pipe.hset(hdb_id, mapping=mapping)
            pipe.execute()
            return {"message": "success"}

        except redis.WatchError as e:
            return {
                "error": f"Error executing query: {e}"
            }


def get_chat_history(user_id: int) -> Dict:
    r = init_redis()
    hdb_id = f'chat-history-user-{user_id}'
    with r.pipeline() as pipe:
        try:
            pipe.hgetall(hdb_id)
            result = pipe.execute()[0]
            return result
        except (redis.RedisError, ConnectionError) as e:
            return {
                "error": f"Error executing query: {e}"
            }