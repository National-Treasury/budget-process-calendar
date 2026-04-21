from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("events", "0009_calendarevent_is_unallocated_and_more"),
    ]

    operations = [
        migrations.AddField(
            model_name="calendarevent",
            name="summary_item",
            field=models.BooleanField(default=False),
        ),
        migrations.AddIndex(
            model_name="calendarevent",
            index=models.Index(fields=["summary_item"], name="events_cale_summary_f8f24b_idx"),
        ),
    ]
