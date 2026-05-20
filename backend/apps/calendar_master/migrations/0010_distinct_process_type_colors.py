from django.db import migrations


DISTINCT_COLORS = [
    "#8c1603",
    "#166534",
    "#1d4ed8",
    "#b45309",
    "#7c3aed",
    "#0f766e",
    "#be123c",
    "#4338ca",
    "#4d7c0f",
    "#0e7490",
    "#c2410c",
    "#a21caf",
    "#047857",
    "#db2777",
    "#0284c7",
    "#334155",
]

NEUTRAL_COLOR = "#64748b"


def make_process_type_colors_distinct(apps, schema_editor):
    ProcessType = apps.get_model("calendar_master", "ProcessType")
    used_colors = set()
    next_color_index = 0

    for process_type in ProcessType.objects.order_by("name", "id"):
        color = (process_type.color or "").lower()
        should_reassign = not color or color == NEUTRAL_COLOR or color in used_colors

        if should_reassign:
            while next_color_index < len(DISTINCT_COLORS) and DISTINCT_COLORS[next_color_index].lower() in used_colors:
                next_color_index += 1

            if next_color_index < len(DISTINCT_COLORS):
                process_type.color = DISTINCT_COLORS[next_color_index]
                process_type.save(update_fields=["color"])
                color = process_type.color.lower()

        used_colors.add(color)


class Migration(migrations.Migration):

    dependencies = [
        ("calendar_master", "0009_processowner_process_types"),
    ]

    operations = [
        migrations.RunPython(make_process_type_colors_distinct, reverse_code=migrations.RunPython.noop),
    ]
