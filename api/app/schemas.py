from datetime import date, datetime
from typing import Annotated, Literal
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
    # Sharing: your role in the list, the owner's name when it isn't yours,
    # and how many people besides the owner are in it.
    role: Literal["owner", "editor"] = "owner"
    owner_name: str | None = None
    member_count: int = 0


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


# --- Sharing -------------------------------------------------------------------------

Email = Annotated[
    str,
    StringConstraints(
        strip_whitespace=True, to_lower=True, max_length=254, pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$"
    ),
]


class InviteCreate(StrictModel):
    email: Email


class Person(BaseModel):
    user_id: UUID
    name: str
    # Only the owner sees other people's emails.
    email: str | None
    role: Literal["owner", "editor"]
    is_me: bool


class PendingInvite(BaseModel):
    id: UUID
    email: str
    created_at: datetime


class ListPeople(BaseModel):
    role: Literal["owner", "editor"]
    people: list[Person]
    # Pending invites are shown to the owner only.
    invites: list[PendingInvite]


class InviteForMe(BaseModel):
    id: UUID
    list_id: UUID
    list_name: str
    invited_by_name: str
    created_at: datetime


class Accepted(BaseModel):
    list_id: UUID


class Message(BaseModel):
    detail: str
