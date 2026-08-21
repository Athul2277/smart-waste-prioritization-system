"""
Phase 1 - Priority module.

Rule-based (not ML) priority scoring:

    priority_score =
          cleanup_load_weight
        + category_weight[detected_category]
        + context_bonus (sum of checked boxes)
        + report_multiplier (bonus per merged duplicate report)

The raw formula and its weights are intentionally never returned to the
client -- only the resulting Priority Percentage (0-100) and Priority Level
(Low/Medium/High/Very High) are. See config.py for all tunable weights.
"""
from dataclasses import dataclass

from app import config


@dataclass
class PriorityResult:
    priority_percentage: float
    priority_level: str
    raw_score: float  # server-side only; callers must not serialize this to the client


def compute_priority(
    cleanup_load: str,
    detected_category: str,
    context_school: bool = False,
    context_hospital: bool = False,
    context_market: bool = False,
    context_crowded: bool = False,
    merged_report_count: int = 1,
) -> PriorityResult:
    if cleanup_load not in config.CLEANUP_LOAD_WEIGHT:
        raise ValueError(f"Unknown cleanup_load bucket: {cleanup_load}")

    load_weight = config.CLEANUP_LOAD_WEIGHT[cleanup_load]
    category_weight = config.CATEGORY_WEIGHT.get(
        detected_category, config.CATEGORY_WEIGHT["Mixed"]
    )

    context_flags = {
        "context_school": context_school,
        "context_hospital": context_hospital,
        "context_market": context_market,
        "context_crowded": context_crowded,
    }
    context_bonus = sum(
        config.CONTEXT_BONUS[key] for key, checked in context_flags.items() if checked
    )

    extra_reports = max(0, merged_report_count - 1)
    report_bonus = min(
        extra_reports * config.REPORT_MULTIPLIER,
        config.REPORT_MULTIPLIER_MAX_BONUS,
    )

    raw_score = load_weight + category_weight + context_bonus + report_bonus

    percentage = round(min(100.0, (raw_score / config.MAX_RAW_SCORE) * 100), 1)
    level = _bucket_level(percentage)

    return PriorityResult(priority_percentage=percentage, priority_level=level, raw_score=raw_score)


def _bucket_level(percentage: float) -> str:
    for level in config.PRIORITY_LEVEL_ORDER:
        if percentage < config.PRIORITY_LEVEL_THRESHOLDS[level]:
            return level
    return config.PRIORITY_LEVEL_ORDER[-1]
