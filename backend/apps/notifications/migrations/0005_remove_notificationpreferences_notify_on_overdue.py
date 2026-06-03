from django.db import migrations


class Migration(migrations.Migration):
    dependencies = [
        ("notifications", "0004_remove_notificationpreferences_notify_on_status_change"),
    ]

    operations = [
        migrations.RemoveField(
            model_name="notificationpreferences",
            name="notify_on_overdue",
        ),
    ]
