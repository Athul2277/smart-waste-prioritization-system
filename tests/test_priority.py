import os
import sys

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

import pytest

from app import priority, config
from app.detection import CategoryMapper


def test_low_load_low_category_no_context_is_lowest_bucket():
    result = priority.compute_priority(
        cleanup_load="Low",
        detected_category="Construction",
    )
    assert result.priority_level in ("Low", "Medium")
    assert 0 <= result.priority_percentage <= 100


def test_very_high_load_biomedical_with_all_context_maxes_out():
    result = priority.compute_priority(
        cleanup_load="Very High",
        detected_category="Biomedical",
        context_school=True,
        context_hospital=True,
        context_market=True,
        context_crowded=True,
        merged_report_count=10,
    )
    assert result.priority_level == "Very High"
    assert result.priority_percentage == 100.0


def test_more_context_boxes_checked_never_decreases_score():
    base = priority.compute_priority(cleanup_load="Medium", detected_category="Mixed")
    with_context = priority.compute_priority(
        cleanup_load="Medium", detected_category="Mixed", context_hospital=True
    )
    assert with_context.priority_percentage >= base.priority_percentage


def test_merged_reports_increase_score_but_are_capped():
    one_report = priority.compute_priority(cleanup_load="Medium", detected_category="Mixed", merged_report_count=1)
    many_reports = priority.compute_priority(cleanup_load="Medium", detected_category="Mixed", merged_report_count=50)
    assert many_reports.priority_percentage > one_report.priority_percentage
    # capped bonus means going from e.g. 20 to 50 shouldn't add unbounded extra
    ten_reports = priority.compute_priority(cleanup_load="Medium", detected_category="Mixed", merged_report_count=10)
    assert many_reports.raw_score == ten_reports.raw_score  # both past the cap


def test_unknown_cleanup_load_raises():
    with pytest.raises(ValueError):
        priority.compute_priority(cleanup_load="Nonexistent", detected_category="Mixed")


def test_unknown_category_falls_back_to_mixed_weight():
    result = priority.compute_priority(cleanup_load="Low", detected_category="NotARealCategory")
    fallback = priority.compute_priority(cleanup_load="Low", detected_category="Mixed")
    assert result.raw_score == fallback.raw_score


def test_category_mapper_defaults_unmapped_class_to_mixed():
    mapper = CategoryMapper()
    assert mapper.map_class("totally_unseen_raw_class_xyz") == "Mixed"


def test_category_mapper_maps_known_classes():
    mapper = CategoryMapper()
    assert mapper.map_class("Plastic") == "Plastic"
