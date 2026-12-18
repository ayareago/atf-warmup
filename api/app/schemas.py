from datetime import datetime
from typing import Annotated
from uuid import UUID

from pydantic import BaseModel, ConfigDict, StringConstraints, model_validator

ListName = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)]
ItemText = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=500)]


class StrictModel(BaseModel):
    model_config = ConfigDict(extra="forbid")


class ListCreate(StrictModel):
    name: ListName


class ListUpdate(StrictModel):
    name: ListName


class ListOut(BaseModel):
    id: UUID
    name: str
    created_at: datetime
    open_count: int


class ItemCreate(StrictModel):
    text: ItemText


class ItemUpdate(StrictModel):
    text: ItemText | None = None
    done: bool | None = None

    @model_validator(mode="after")
    def needs_a_change(self) -> "ItemUpdate":
        if self.text is None and self.done is None:
            raise ValueError("Send text, done, or both")
        return self


class ItemOut(BaseModel):
    id: UUID
    list_id: UUID
    text: str
    done: bool
    created_at: datetime
