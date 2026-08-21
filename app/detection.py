"""
Phase 1 - Detection module.

Wraps the pretrained YOLOv8n waste-detection checkpoint. Does NOT train or
fine-tune anything. Raw model class names are never surfaced to the user;
they are mapped through data/category_mapping.json to the six display
categories, defaulting unmapped classes to "Mixed".
"""
import json
import logging
from dataclasses import dataclass, field
from functools import lru_cache
from typing import List, Optional

from ultralytics import YOLO

from app import config

logger = logging.getLogger("waste.detection")


@dataclass
class DetectedObject:
    raw_class: str
    display_category: str
    confidence: float
    box_area_fraction: float  # this object's bbox area / total image area


@dataclass
class DetectionResult:
    objects: List[DetectedObject] = field(default_factory=list)
    image_width: int = 0
    image_height: int = 0
    low_confidence: bool = False
    no_waste_detected: bool = False
    error: Optional[str] = None  # set only on hard inference failure


class CategoryMapper:
    """Loads and applies data/category_mapping.json. Unmapped raw classes
    fall back to the configured default_category ("Mixed") -- this fallback
    is intentional per the Dataset/Methodology requirements, not a bug."""

    def __init__(self, mapping_path: str = config.CATEGORY_MAPPING_PATH):
        with open(mapping_path, "r") as f:
            raw = json.load(f)
        self.mapping = raw["mapping"]
        self.default_category = raw.get("_meta", {}).get("default_category", "Mixed")

    def map_class(self, raw_class: str) -> str:
        return self.mapping.get(raw_class, self.default_category)


@lru_cache(maxsize=1)
def _get_model() -> YOLO:
    """Load once per process. Cached so every request doesn't reload weights."""
    logger.info("Loading YOLOv8n waste-detection checkpoint from %s", config.MODEL_CHECKPOINT_PATH)
    return YOLO(config.MODEL_CHECKPOINT_PATH)


@lru_cache(maxsize=1)
def _get_mapper() -> CategoryMapper:
    return CategoryMapper()


def run_detection(image_path: str) -> DetectionResult:
    """
    Run YOLOv8n inference on a single image. Never raises on a bad/blurry
    photo or an image with nothing detected -- those are expected outcomes,
    not failures (see Failure & Edge Case Handling). Only wraps genuine
    model/runtime errors into DetectionResult.error so callers can degrade
    gracefully (Fault Tolerance NFR) instead of crashing report submission.
    """
    try:
        model = _get_model()
        mapper = _get_mapper()
    except Exception as e:  # checkpoint missing / corrupt / load failure
        logger.exception("Failed to load detection model")
        return DetectionResult(error=f"model_load_failed: {e}")

    try:
        results = model.predict(
    source=image_path,
    imgsz=1280,
    conf=config.CONFIDENCE_THRESHOLD,
    iou=config.IOU_THRESHOLD,
    verbose=False,
    )
    except Exception as e:
        logger.exception("YOLO inference failed for %s", image_path)
        return DetectionResult(error=f"inference_failed: {e}")

    if not results:
        return DetectionResult(no_waste_detected=True)

    r = results[0]
    h, w = r.orig_shape[0], r.orig_shape[1]
    total_area = float(h * w) if h and w else 1.0

    objects: List[DetectedObject] = []
    boxes = r.boxes
    if boxes is None or len(boxes) == 0:
        return DetectionResult(image_width=w, image_height=h, no_waste_detected=True)

    any_low_conf = False
    for box in boxes:
        cls_id = int(box.cls[0])
        confidence = float(box.conf[0])
        raw_class = model.names.get(cls_id, str(cls_id))
        display_category = mapper.map_class(raw_class)

        x1, y1, x2, y2 = [float(v) for v in box.xyxy[0]]
        box_area = max(0.0, (x2 - x1)) * max(0.0, (y2 - y1))
        area_fraction = box_area / total_area

        if confidence < config.LOW_CONFIDENCE_FLAG_THRESHOLD:
            any_low_conf = True

        objects.append(
            DetectedObject(
                raw_class=raw_class,
                display_category=display_category,
                confidence=confidence,
                box_area_fraction=area_fraction,
            )
        )

    logger.info(
        "detection complete image=%s objects=%d low_confidence=%s classes=%s",
        image_path, len(objects), any_low_conf, [o.raw_class for o in objects],
    )

    return DetectionResult(
        objects=objects,
        image_width=w,
        image_height=h,
        low_confidence=any_low_conf,
    )


def _note_category_hint(note: Optional[str]) -> Optional[str]:
    """
    Extract a category hint from the citizen's note.
    The note supports the AI result but does not blindly override it.
    """
    if not note:
        return None

    text = note.lower().strip()

    keywords = {
        "E-Waste": [
            "e-waste", "ewaste", "electronic waste",
            "electronics", "mobile", "phone", "laptop",
            "computer", "battery", "charger", "tv"
        ],
        "Biomedical": [
            "biomedical", "medical waste", "syringe",
            "needle", "bandage", "medicine", "hospital waste"
        ],
        "Construction": [
            "construction", "cement", "concrete", "brick",
            "rubble", "debris", "building waste"
        ],
        "Organic": [
            "organic", "wet waste", "food waste", "food",
            "vegetable", "vegetables", "fruit", "fruits",
            "kitchen waste", "food scraps", "leaves",
            "garden waste"
        ],
        "Paper": [
            "paper", "newspaper", "cardboard", "carton",
            "paper waste", "paper scraps"
        ],
        "Plastic": [
            "plastic", "plastic waste", "polythene",
            "plastic bag", "bottle", "plastic bottle"
        ],
    }

    for category, terms in keywords.items():
        for term in terms:
            if term in text:
                if category == "Paper":
                    return "Organic"
                return category

    return None


def majority_category(result: DetectionResult, note: Optional[str] = None) -> str:
    """
    Determine the final citizen-facing waste category.

    AI detection is the primary evidence.
    A citizen note is supporting evidence, especially when
    the AI detection is missing or weak.

    The note is never blindly trusted when AI confidence is strong.
    """

    # ---------------------------------------------------------
    # 1. Interpret the citizen's note
    # ---------------------------------------------------------
    note_category = None

    if note:
        note_lower = note.lower()

        if any(word in note_lower for word in [
            "e-waste",
            "e waste",
            "electronic waste",
            "electronics",
            "computer",
            "laptop",
            "mobile phone",
            "phone",
            "battery",
            "charger",
            "circuit board",
        ]):
            note_category = "E-Waste"

        elif any(word in note_lower for word in [
            "biomedical",
            "medical waste",
            "syringe",
            "needle",
            "bandage",
            "medicine",
            "medical",
        ]):
            note_category = "Biomedical"

        elif any(word in note_lower for word in [
            "construction",
            "building waste",
            "cement",
            "concrete",
            "brick",
            "rubble",
            "debris",
        ]):
            note_category = "Construction"

        elif any(word in note_lower for word in [
            "paper",
            "newspaper",
            "cardboard",
            "carton",
            "book",
            "paper waste",
        ]):
            note_category = "Organic"

        elif any(word in note_lower for word in [
            "organic",
            "wet waste",
            "food waste",
            "food",
            "vegetable waste",
            "vegetable",
            "fruit waste",
            "fruit",
            "kitchen waste",
            "kitchen",
            "peels",
            "food scraps",
        ]):
            note_category = "Organic"

        elif any(word in note_lower for word in [
            "plastic",
            "plastic waste",
            "bottle",
            "plastic bottle",
            "polythene",
            "polythene bag",
            "plastic bag",
            "wrapper",
        ]):
            note_category = "Plastic"

    # ---------------------------------------------------------
    # 2. If AI detected nothing, use the note as supporting evidence
    # ---------------------------------------------------------
    if not result.objects:
        return note_category or "Mixed"

    # ---------------------------------------------------------
    # 3. Count AI-detected categories
    # ---------------------------------------------------------
    counts = {}

    for obj in result.objects:
        counts[obj.display_category] = (
            counts.get(obj.display_category, 0) + 1
        )

    max_count = max(counts.values())

    leaders = [
        category
        for category, count in counts.items()
        if count == max_count
    ]

    ai_category = leaders[0] if len(leaders) == 1 else "Mixed"

    # ---------------------------------------------------------
    # 4. Find strongest AI confidence
    # ---------------------------------------------------------
    strongest_confidence = max(
        obj.confidence for obj in result.objects
    )

    # ---------------------------------------------------------
    # 5. Combine AI detection + citizen note
    # ---------------------------------------------------------
    if note_category and note_category != ai_category:

        # Weak AI detection:
        # allow the citizen's specific description to influence
        # the final category.
        if strongest_confidence < 0.60:
            logger.info(
                "Using citizen note as supporting evidence: "
                "ai_category=%s confidence=%.3f note_category=%s",
                ai_category,
                strongest_confidence,
                note_category,
            )

            return note_category

        # Strong AI detection:
        # keep the AI result instead of blindly trusting the note.
        logger.info(
            "Keeping strong AI detection: "
            "ai_category=%s confidence=%.3f note_category=%s",
            ai_category,
            strongest_confidence,
            note_category,
        )

    return ai_category


def cleanup_load_bucket(result: DetectionResult) -> str:
    """Derive Estimated Cleanup Load from object count + total relative
    bbox area. This is an effort proxy from a single 2D photo, not a true
    volume measurement -- disclosed in the About panel."""
    if not result.objects:
        return "Low"

    object_count = len(result.objects)
    total_area_pct = sum(o.box_area_fraction for o in result.objects) * 100

    # Give more weight to large detected objects
    if total_area_pct > 25:
       object_count += 5
    elif total_area_pct > 15:
       object_count += 3
    elif total_area_pct > 8:
       object_count += 2

    bucket_by_count = _bucket_for(object_count, "max_count")
    bucket_by_area = _bucket_for(total_area_pct, "max_area_pct")

    # Whichever signal implies the more severe bucket wins.
    idx = max(
    config.CLEANUP_LOAD_ORDER.index(bucket_by_count),
    config.CLEANUP_LOAD_ORDER.index(bucket_by_area),
    )

    logger.debug(
        "cleanup_load object_count=%d total_area_pct=%.2f bucket_by_count=%s bucket_by_area=%s final=%s",
        object_count, total_area_pct, bucket_by_count, bucket_by_area, config.CLEANUP_LOAD_ORDER[idx],
    )

    return config.CLEANUP_LOAD_ORDER[idx]


def _bucket_for(value: float, key: str) -> str:
    for bucket in config.CLEANUP_LOAD_ORDER:
        if value <= config.CLEANUP_LOAD_THRESHOLDS[bucket][key]:
            return bucket
    return config.CLEANUP_LOAD_ORDER[-1]
