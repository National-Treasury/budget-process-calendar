from django.db import migrations


class Migration(migrations.Migration):

    dependencies = [
        ("templates", "0001_initial"),
    ]

    operations = [
        migrations.RemoveField(
            model_name="eventtemplate",
            name="default_location",
        ),
        migrations.RemoveField(
            model_name="eventtemplate",
            name="default_source",
        ),
    ]

