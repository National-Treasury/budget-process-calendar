from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("events", "0010_calendarevent_summary_item"),
    ]

    operations = [
        migrations.AddField(
            model_name="calendarevent",
            name="reminder_priority",
            field=models.CharField(
                choices=[("standard", "Standard"), ("critical", "Critical")],
                default="standard",
                max_length=20,
            ),
        ),
        migrations.AddIndex(
            model_name="calendarevent",
            index=models.Index(fields=["reminder_priority"], name="events_cale_reminde_43f9f6_idx"),
        ),
    ]
