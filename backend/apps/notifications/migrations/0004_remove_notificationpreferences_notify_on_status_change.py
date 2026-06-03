from django.db import migrations


class Migration(migrations.Migration):
    dependencies = [
        ("notifications", "0003_notificationitem"),
    ]

    operations = [
        migrations.RemoveField(
            model_name="notificationpreferences",
            name="notify_on_status_change",
        ),
    ]
