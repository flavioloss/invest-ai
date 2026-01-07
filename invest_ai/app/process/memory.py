import redis
import os
from typing import Dict, List
from datetime import datetime
import json


r = redis.Redis(
    host=os.getenv("REDIS_HOST"),
    port=os.getenv("REDIS_PORT"),
    password=os.getenv("REDIS_PASSWORD"),
    decode_responses=True
)


def process_chat_history(
        chat_history: List[Dict[str, str]],
        new_chat: bool,
        chat_messages: List[Dict[str, str]] = [],
        user_message: str = None,
        llm_response: str = None,
        memory_window: int = 5
):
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
        return [chat_history[0]] + chat_history[-memory_window:]

    else:
        return chat_history


def insert_chat_history(
    user_id: int, 
    chat_history: List[Dict[str, str]],
    new_chat: bool = True
) -> None:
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
    hdb_id = f'chat-history-user-{user_id}'
    with r.pipeline() as pipe:
        try:
            pipe.hgetall(hdb_id)
            result = pipe.execute()[0]
            return result
        except redis.WatchError as e:
            return {
                "error": f"Error executing query: {e}"
            }