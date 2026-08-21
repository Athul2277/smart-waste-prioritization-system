"""
Phase 1 proof script (NOT pytest -- run directly with `python`).

Runs the detection -> category mapping -> cleanup load -> priority pipeline
on real test photos in data/test_photos/ and prints the full result for
each, so this can be eyeballed before any FastAPI/React code is written.

Usage:
    python tests/test_phase1_pipeline.py
"""
import glob
import os
import sys

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from app import detection, priority, config  # noqa: E402

TEST_PHOTOS_DIR = os.path.join(config.DATA_DIR, "test_photos")

# A couple of representative context scenarios to exercise the priority
# formula across different inputs, applied round-robin to the test photos.
SAMPLE_CONTEXTS = [
    dict(context_school=False, context_hospital=False, context_market=False, context_crowded=False, merged_report_count=1),
    dict(context_school=False, context_hospital=True, context_market=False, context_crowded=True, merged_report_count=1),
    dict(context_school=True, context_hospital=False, context_market=True, context_crowded=False, merged_report_count=3),
]


def main():
    photos = sorted(
        glob.glob(os.path.join(TEST_PHOTOS_DIR, "*.jpg"))
        + glob.glob(os.path.join(TEST_PHOTOS_DIR, "*.jpeg"))
        + glob.glob(os.path.join(TEST_PHOTOS_DIR, "*.png"))
    )

    if not photos:
        print(f"No test photos found in {TEST_PHOTOS_DIR}. Add 5-10 real photos and rerun.")
        return

    print(f"Found {len(photos)} test photo(s). Confidence threshold={config.CONFIDENCE_THRESHOLD}\n")

    for i, photo_path in enumerate(photos):
        context = SAMPLE_CONTEXTS[i % len(SAMPLE_CONTEXTS)]
        print("=" * 70)
        print(f"Photo: {os.path.basename(photo_path)}")

        result = detection.run_detection(photo_path)

        if result.error:
            print(f"  ERROR during detection: {result.error}")
            continue

        if result.no_waste_detected:
            print("  No waste detected (below confidence threshold or empty scene).")
            print("  -> Citizen response: 'No waste detected, please retake or re-crop the photo.'")
            continue

        load_bucket = detection.cleanup_load_bucket(result)
        category = detection.majority_category(result)

        pr = priority.compute_priority(
            cleanup_load=load_bucket,
            detected_category=category,
            **context,
        )

        print(f"  Objects detected: {len(result.objects)}")
        for obj in result.objects:
            print(
                f"    - raw='{obj.raw_class}' -> category='{obj.display_category}' "
                f"conf={obj.confidence:.2f} area%={obj.box_area_fraction * 100:.1f}"
            )
        print(f"  Low confidence flag: {result.low_confidence}")
        print(f"  Context checkboxes used: {context}")
        print(f"  --- AI Analysis Display ---")
        print(f"  Estimated Cleanup Load:   {load_bucket}")
        print(f"  Detected Waste Category:  {category}")
        print(f"  Priority Percentage:      {pr.priority_percentage}%")
        print(f"  Priority Level:           {pr.priority_level}")
        print()

    print("=" * 70)
    print("Done. Tune config.CONFIDENCE_THRESHOLD / IOU_THRESHOLD above if")
    print("objects are being missed or double-boxed, then rerun.")


if __name__ == "__main__":
    main()
