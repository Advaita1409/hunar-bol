import re
from datetime import date as Date

from pydantic import BaseModel, Field, field_validator

DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")


def _valid_date(v: str) -> str:
    if not DATE_RE.match(v):
        raise ValueError("date must be YYYY-MM-DD")
    Date.fromisoformat(v)
    return v


UUID_RE = r"^[0-9a-fA-F-]{36}$"


class EntryIn(BaseModel):
    # The app makes its own ids so a workday saved offline keeps the same id once it syncs.
    id: str | None = Field(default=None, pattern=UUID_RE)
    date: str = Field(default_factory=lambda: Date.today().isoformat())
    employer: str = Field(min_length=1, max_length=80)
    site: str = Field(default="", max_length=80)
    hours: float | None = Field(default=None, ge=0, le=24)
    amount: int = Field(gt=0, le=1_000_000)
    transcript: str = Field(default="", max_length=500)

    @field_validator("date")
    @classmethod
    def d(cls, v: str) -> str:
        return _valid_date(v)

    @field_validator("employer", "site")
    @classmethod
    def strip(cls, v: str) -> str:
        return v.strip()


class EntryPatch(BaseModel):
    date: str | None = None
    employer: str | None = Field(default=None, min_length=1, max_length=80)
    site: str | None = Field(default=None, max_length=80)
    hours: float | None = Field(default=None, ge=0, le=24)
    amount: int | None = Field(default=None, gt=0, le=1_000_000)

    @field_validator("date")
    @classmethod
    def d(cls, v: str | None) -> str | None:
        return None if v is None else _valid_date(v)


class Entry(BaseModel):
    id: str
    date: str
    employer: str
    site: str
    hours: float | None
    amount: int
    paid: int
    transcript: str


class PaymentIn(BaseModel):
    id: str | None = Field(default=None, pattern=UUID_RE)
    employer: str = Field(min_length=1, max_length=80)
    amount: int = Field(gt=0, le=1_000_000)
    date: str = Field(default_factory=lambda: Date.today().isoformat())

    @field_validator("date")
    @classmethod
    def d(cls, v: str) -> str:
        return _valid_date(v)

    @field_validator("employer")
    @classmethod
    def strip(cls, v: str) -> str:
        return v.strip()


class Payment(BaseModel):
    id: str
    date: str
    employer: str
    amount: int


class PaymentResult(BaseModel):
    payment: Payment
    applied: int
    """How much of the payment was set against unpaid days."""
    unapplied: int
    """Anything left over because the employer owed less than was paid."""


class EmployerDue(BaseModel):
    employer: str
    days: int
    earned: int
    paid: int
    due: int


class Summary(BaseModel):
    days: int
    hours: float
    earned: int
    paid: int
    due: int
    employers: list[EmployerDue]


class Profile(BaseModel):
    name: str = Field(default="", max_length=80)
    phone: str = Field(default="", max_length=15)
    city: str = Field(default="", max_length=80)
    skills: str = Field(default="", max_length=200)
    experience: str = Field(default="", max_length=3)
    daily_rate: str = Field(default="", max_length=7)
    langs: str = Field(default="", max_length=120)

    @field_validator("phone", "experience", "daily_rate")
    @classmethod
    def digits(cls, v: str) -> str:
        if v and not v.isdigit():
            raise ValueError("digits only")
        return v


class TtsIn(BaseModel):
    text: str = Field(min_length=1, max_length=500)
    lang: str = Field(default="hi-IN", pattern=r"^[a-z]{2}-IN$")
    voice: str = Field(default="female", pattern=r"^(female|male)$")


class ComplaintIn(BaseModel):
    id: str | None = Field(default=None, pattern=UUID_RE)
    employer: str = Field(min_length=1, max_length=80)
    amount_due: int = Field(ge=0, le=100_000_000)
    days: int = Field(default=0, ge=0, le=10_000)
    channel: str = Field(default="", pattern=r"^(print|share|copy|)$")


class Complaint(BaseModel):
    id: str
    employer: str
    amount_due: int
    days: int
    channel: str
    created_at: str
