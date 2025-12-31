import redis
import os
from typing import Dict, List
from datetime import datetime
import json


r = redis.Redis(
    host=os.getenv("REDIS_HOST"),
    port=os.getenv("REDIS_PORT"),
    decode_responses=True
)


def insert_chat_history(user_id: int, chat_history: List[Dict[str, str]]) -> None:
    hdb_id = f'chat-history-user-{user_id}'
    with r.pipeline() as pipe:
        try:
            now = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
            pipe.hset(hdb_id, mapping={
                "user_id": user_id,
                "created_at": now,
                "last_updated": now,
                "chat_history": json.dumps(chat_history)
            })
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