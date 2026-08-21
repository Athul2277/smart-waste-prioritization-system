"""
Central, editable configuration for the detection + priority pipeline.
Nothing pipeline-related should be hardcoded outside this file (Extensibility
non-functional requirement) other than the category_mapping.json lookup table.
"""
import os
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = BASE_DIR / "data"

MODEL_CHECKPOINT_PATH = os.environ.get(
    "WASTE_MODEL_PATH", str(DATA_DIR / "yolo_waste_checkpoint.pt")
)
CATEGORY_MAPPING_PATH = os.environ.get(
    "CATEGORY_MAPPING_PATH", str(DATA_DIR / "category_mapping.json")
)

# --- Detection ---
# Tune after running the Phase 1 test script against real sample photos.
CONFIDENCE_THRESHOLD = 0.50
IOU_THRESHOLD = 0.45  # NMS IoU, raise if the same object gets double-boxed
LOW_CONFIDENCE_FLAG_THRESHOLD = 0.60 # below this, flag "needs manual review"

# --- Estimated Cleanup Load buckets ---
# Derived from (object_count, total relative bbox area as % of frame).
# Whichever bucket's thresholds are met by EITHER signal wins (max of the two).
CLEANUP_LOAD_THRESHOLDS = {
    "Low": {
        "max_count": 2,
        "max_area_pct": 5,
    },
    "Medium": {
        "max_count": 5,
        "max_area_pct": 15,
    },
    "High": {
        "max_count": 8,
        "max_area_pct": 30,
    },
    "Very High": {
        "max_count": float("inf"),
        "max_area_pct": 100,
    },
}
CLEANUP_LOAD_ORDER = ["Low", "Medium", "High", "Very High"]

# --- Priority formula weights (server-side only, never exposed raw in UI) ---
CLEANUP_LOAD_WEIGHT = {
    "Low": 20,
    "Medium": 45,
    "High": 75,
    "Very High": 100,
}

CATEGORY_WEIGHT = {
    "Plastic": 10,
    "Organic": 15,   # decomposes, health risk rises faster
    "Construction": 8,
    "Mixed": 10,
    "E-Waste": 18,   # potential contamination/hazard
    "Biomedical": 25,  # highest inherent public-health risk
}

CONTEXT_BONUS = {
    "context_school": 15,
    "context_hospital": 20,
    "context_market": 12,
    "context_crowded": 10,
}

# Bonus applied per additional merged duplicate report at the same location
# (i.e. merged_report_count - 1) * REPORT_MULTIPLIER, capped.
REPORT_MULTIPLIER = 8
REPORT_MULTIPLIER_MAX_BONUS = 40

# Final score is normalized into this 0-100 range then bucketed.
PRIORITY_LEVEL_THRESHOLDS = {
    "Low": 30,
    "Medium": 55,
    "High": 80,
    "Very High": 101,  # anything >= High threshold and < this
}
PRIORITY_LEVEL_ORDER = ["Low", "Medium", "High", "Very High"]

# Theoretical max raw score, used to normalize to 0-100.
_MAX_RAW = (
    max(CLEANUP_LOAD_WEIGHT.values())
    + max(CATEGORY_WEIGHT.values())
    + sum(CONTEXT_BONUS.values())
    + REPORT_MULTIPLIER_MAX_BONUS
)
MAX_RAW_SCORE = _MAX_RAW

# --- Dedup ---
DEDUP_RADIUS_METERS = 30
