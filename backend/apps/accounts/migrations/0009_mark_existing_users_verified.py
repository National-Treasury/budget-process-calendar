from django.db import migrations


def mark_existing_users_verified(apps, schema_editor):
    User = apps.get_model("accounts", "User")
    User.objects.all().update(
        is_email_verified=True,
        email_verification_code="",
        email_verification_code_expires_at=None,
        email_verification_sent_at=None,
        email_verification_attempts=0,
    )


def noop_reverse(apps, schema_editor):
    pass


class Migration(migrations.Migration):
    dependencies = [
        ("accounts", "0008_user_email_verification_fields"),
    ]

    operations = [
        migrations.RunPython(mark_existing_users_verified, noop_reverse),
    ]
