from datetime import date, datetime
from typing import Annotated
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, model_validator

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
    due_date: date | None = None


class ItemUpdate(StrictModel):
    """Only the fields sent are changed. Send "due_date": null to remove a due date."""

    text: ItemText | None = None
    done: bool | None = None
    due_date: date | None = None

    @model_validator(mode="after")
    def needs_a_change(self) -> "ItemUpdate":
        if not self.model_fields_set:
            raise ValueError("Send text, done or due_date")
        if "text" in self.model_fields_set and self.text is None:
            raise ValueError("text can't be empty")
        if "done" in self.model_fields_set and self.done is None:
            raise ValueError("done must be true or false")
        return self


class ItemOrder(StrictModel):
    """Item ids in their new order. Ids not in this list, or not the user's, are left alone."""

    ids: list[UUID] = Field(min_length=1, max_length=1000)


class ItemOut(BaseModel):
    id: UUID
    list_id: UUID
    text: str
    done: bool
    due_date: date | None
    position: int
    created_at: datetime


class Cleared(BaseModel):
    deleted: int
