"""Request bodies (the API contract). Field names match the ML API output exactly."""
from datetime import date as Date, datetime
from typing import List, Literal, Optional
from pydantic import BaseModel, Field, model_validator

Shift = Literal["Morning", "Afternoon", "Evening"]


class PredictItemIn(BaseModel):          # what the ML API /predict expects
    restaurant_id: str
    food_id: str
    shift: Shift
    date: Date
    quantity_produced: int = Field(gt=0, le=5000)


class PredictionIn(BaseModel):           # = one item of the ML API response (save it as-is)
    restaurant_id: str
    food_id: str
    shift: Shift
    quantity_produced: int = Field(gt=0)
    predicted_sales: int = Field(ge=0)
    expected_surplus: int
    prediction_date: Date
    model_name: Optional[str] = None
    model_mae: Optional[float] = None
    food_item: Optional[str] = None

    @model_validator(mode="after")
    def _check(self):
        if self.predicted_sales > self.quantity_produced:
            raise ValueError("predicted_sales cannot exceed quantity_produced")
        if self.expected_surplus != self.quantity_produced - self.predicted_sales:
            raise ValueError("expected_surplus must equal quantity_produced - predicted_sales")
        return self


class PredictionsSaveIn(BaseModel):
    predictions: List[PredictionIn] = Field(min_length=1, max_length=500)


class RunPredictionsIn(BaseModel):
    date: Date
    restaurant_id: Optional[str] = None
    items: Optional[List[PredictItemIn]] = None   # omit -> backend uses default planned production


class ActualItem(BaseModel):
    food_id: str
    quantity_produced: int = Field(gt=0, le=5000)
    quantity_sold: int = Field(ge=0)
    storage_conditions: Optional[str] = None      # omit -> item's default storage


class ActualSubmission(BaseModel):
    restaurant_id: str
    date: Date
    shift: Shift
    items: List[ActualItem] = Field(min_length=1, max_length=100)


class AvailabilityIn(BaseModel):
    date: Date
    status: Literal["available", "unavailable"]
    available_capacity: Optional[int] = Field(default=None, ge=0)
    note: Optional[str] = None


class MatchRunIn(BaseModel):
    date: Date
    restaurant_id: Optional[str] = None


class DonationCreateIn(BaseModel):
    actual_surplus_id: int
    charity_id: str
    offered_quantity: int = Field(gt=0)
    idempotency_key: Optional[str] = None


class RespondIn(BaseModel):
    response: Literal["accept", "reject", "partial"]
    accepted_quantity: Optional[int] = Field(default=None, ge=0)   # required for "partial"
    note: Optional[str] = None


class PickupIn(BaseModel):
    picked_up_quantity: Optional[int] = Field(default=None, gt=0)  # default = accepted quantity
    picked_up_by: Optional[str] = None
    picked_up_at: Optional[datetime] = None


class LogIn(BaseModel):
    workflow: str
    status: Literal["success", "failed", "warning"]
    execution_id: Optional[str] = None
    message: Optional[str] = None
    payload: Optional[str] = None
