from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("accounts", "0009_mark_existing_users_verified"),
    ]

    operations = [
        migrations.AddField(
            model_name="user",
            name="show_technical_contact",
            field=models.BooleanField(default=False),
        ),
    ]
