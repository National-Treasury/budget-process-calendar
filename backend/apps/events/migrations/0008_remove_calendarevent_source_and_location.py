from django.db import migrations


class Migration(migrations.Migration):

    dependencies = [
        ("events", "0007_eventhistory"),
    ]

    operations = [
        migrations.RemoveField(
            model_name="calendarevent",
            name="location",
        ),
        migrations.RemoveField(
            model_name="calendarevent",
            name="source",
        ),
    ]

