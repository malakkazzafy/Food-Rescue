"""Database tables (Step 3)."""
from datetime import datetime, timezone
from uuid import uuid4
from sqlalchemy import (Boolean, Column, Date, DateTime, Float, ForeignKey, Integer, String, Text,
                        UniqueConstraint)
from database.db import Base


def _now():
    return datetime.now(timezone.utc).replace(tzinfo=None)


def _donation_id():
    return "DON_" + uuid4().hex[:8].upper()


class Restaurant(Base):
    __tablename__ = "restaurants"
    restaurant_id = Column(String, primary_key=True)
    name = Column(String, nullable=False)
    location = Column(String, nullable=False)
    food_category = Column(String)
    daily_production_target = Column(Integer)


class FoodItem(Base):
    __tablename__ = "food_items"
    food_id = Column(String, primary_key=True)
    restaurant_id = Column(String, ForeignKey("restaurants.restaurant_id"), nullable=False)
    food_item = Column(String, nullable=False)
    food_category = Column(String, nullable=False)
    selling_price = Column(Integer)
    default_storage = Column(String)


class FoodRule(Base):  # verified safety rules = source of truth (never AI-generated)
    __tablename__ = "food_rules"
    storage_conditions = Column(String, primary_key=True)
    max_safe_hours_after_prep = Column(Integer, nullable=False)
    is_eligible_default = Column(Boolean, nullable=False)
    notes = Column(Text)


class Charity(Base):
    __tablename__ = "charities"
    charity_id = Column(String, primary_key=True)
    name = Column(String, nullable=False)
    location = Column(String, nullable=False)
    max_capacity_meals = Column(Integer, nullable=False)
    pickup_start = Column(String, nullable=False)   # "HH:MM"
    pickup_end = Column(String, nullable=False)
    priority_score = Column(Float, default=0.5)
    email = Column(String)
    telegram_chat_id = Column(String)


class CharityRequirement(Base):  # one row per accepted food category
    __tablename__ = "charity_requirements"
    id = Column(Integer, primary_key=True, autoincrement=True)
    charity_id = Column(String, ForeignKey("charities.charity_id"), nullable=False)
    food_category = Column(String, nullable=False)
    __table_args__ = (UniqueConstraint("charity_id", "food_category"),)


class Distance(Base):
    __tablename__ = "restaurant_charity_distances"
    restaurant_id = Column(String, ForeignKey("restaurants.restaurant_id"), primary_key=True)
    charity_id = Column(String, ForeignKey("charities.charity_id"), primary_key=True)
    distance_km = Column(Float, nullable=False)
    estimated_travel_minutes = Column(Integer, nullable=False)


class HistoricalSale(Base):
    __tablename__ = "historical_sales"
    id = Column(Integer, primary_key=True, autoincrement=True)
    restaurant_id = Column(String, index=True)
    food_id = Column(String, index=True)
    date = Column(Date, index=True)
    shift = Column(String)
    quantity_produced = Column(Integer)
    quantity_sold = Column(Integer)
    day_of_week = Column(String)
    is_weekend = Column(Integer)
    selling_price = Column(Integer)
    remaining_quantity = Column(Integer)
    storage_conditions = Column(String)
    is_eligible_for_donation = Column(Boolean)
    prep_time = Column(DateTime)
    safe_distribution_deadline = Column(DateTime)


class Prediction(Base):
    __tablename__ = "predictions"
    id = Column(Integer, primary_key=True, autoincrement=True)
    restaurant_id = Column(String, ForeignKey("restaurants.restaurant_id"), nullable=False)
    food_id = Column(String, ForeignKey("food_items.food_id"), nullable=False)
    date = Column(Date, nullable=False, index=True)
    shift = Column(String, nullable=False)
    quantity_produced = Column(Integer, nullable=False)
    predicted_sales = Column(Integer, nullable=False)
    expected_surplus = Column(Integer, nullable=False)
    model_name = Column(String)
    model_mae = Column(Float)
    created_at = Column(DateTime, default=_now)
    __table_args__ = (UniqueConstraint("restaurant_id", "food_id", "date", "shift"),)


class CharityAvailability(Base):  # morning response (WF2)
    __tablename__ = "charity_availability"
    id = Column(Integer, primary_key=True, autoincrement=True)
    charity_id = Column(String, ForeignKey("charities.charity_id"), nullable=False)
    date = Column(Date, nullable=False)
    status = Column(String, nullable=False)          # available | unavailable
    available_capacity = Column(Integer)             # meals; null = use max_capacity_meals
    note = Column(Text)
    created_at = Column(DateTime, default=_now)
    __table_args__ = (UniqueConstraint("charity_id", "date"),)


class ActualSurplus(Base):  # WF3 output
    __tablename__ = "actual_surplus"
    id = Column(Integer, primary_key=True, autoincrement=True)
    restaurant_id = Column(String, ForeignKey("restaurants.restaurant_id"), nullable=False)
    food_id = Column(String, ForeignKey("food_items.food_id"), nullable=False)
    date = Column(Date, nullable=False, index=True)
    shift = Column(String, nullable=False)
    quantity_produced = Column(Integer, nullable=False)
    quantity_sold = Column(Integer, nullable=False)
    actual_surplus = Column(Integer, nullable=False)
    storage_conditions = Column(String, nullable=False)
    prep_time = Column(DateTime)
    safe_distribution_deadline = Column(DateTime)
    is_eligible = Column(Boolean, nullable=False)
    ineligible_reason = Column(Text)
    predicted_surplus = Column(Integer)
    prediction_error = Column(Integer)               # actual - predicted
    flagged = Column(Boolean, default=False)
    created_at = Column(DateTime, default=_now)
    __table_args__ = (UniqueConstraint("restaurant_id", "food_id", "date", "shift"),)


class DonationRequest(Base):  # = donation offer
    __tablename__ = "donation_requests"
    id = Column(String, primary_key=True, default=_donation_id)
    actual_surplus_id = Column(Integer, ForeignKey("actual_surplus.id"), nullable=False, index=True)
    charity_id = Column(String, ForeignKey("charities.charity_id"), nullable=False)
    restaurant_id = Column(String, nullable=False)
    food_id = Column(String, nullable=False)
    date = Column(Date, nullable=False, index=True)
    offered_quantity = Column(Integer, nullable=False)
    accepted_quantity = Column(Integer, default=0)
    picked_up_quantity = Column(Integer, default=0)
    status = Column(String, nullable=False, default="offered")  # offered|accepted|partially_accepted|rejected|picked_up
    match_score = Column(Float)
    match_rank = Column(Integer)
    match_explanation = Column(Text)
    idempotency_key = Column(String, unique=True)
    created_at = Column(DateTime, default=_now)
    updated_at = Column(DateTime, default=_now, onupdate=_now)
    # idempotency: the same surplus can never be offered twice to the same charity
    __table_args__ = (UniqueConstraint("actual_surplus_id", "charity_id"),)


class CharityResponse(Base):  # also serves as the confirmation record
    __tablename__ = "charity_responses"
    id = Column(Integer, primary_key=True, autoincrement=True)
    donation_id = Column(String, ForeignKey("donation_requests.id"), nullable=False)
    response = Column(String, nullable=False)        # accept | reject | partial
    accepted_quantity = Column(Integer, nullable=False)
    note = Column(Text)
    created_at = Column(DateTime, default=_now)


class PickupRecord(Base):
    __tablename__ = "pickup_records"
    id = Column(Integer, primary_key=True, autoincrement=True)
    donation_id = Column(String, ForeignKey("donation_requests.id"), nullable=False, unique=True)
    picked_up_quantity = Column(Integer, nullable=False)
    picked_up_by = Column(String)
    picked_up_at = Column(DateTime, default=_now)
    created_at = Column(DateTime, default=_now)


class WorkflowLog(Base):
    __tablename__ = "workflow_logs"
    id = Column(Integer, primary_key=True, autoincrement=True)
    workflow = Column(String, nullable=False, index=True)    # WF1..WF6
    execution_id = Column(String)
    status = Column(String, nullable=False)                  # success | failed | warning
    message = Column(Text)
    payload = Column(Text)
    created_at = Column(DateTime, default=_now, index=True)
