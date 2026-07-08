from __future__ import annotations

from django.core.management.base import BaseCommand
from django.db import transaction

from apps.calendar_master.models import ProcessOwner
from apps.calendar_master.services.process_owner_user_matching import find_users_for_owner_name
from apps.notifications.services.notification_service import NotificationServiceInstance


class Command(BaseCommand):
    help = (
        "Backfill Process Owner user memberships from Process Owner names. "
        "Owner names are split on '/' and matched to active users by full name."
    )

    def add_arguments(self, parser):
        parser.add_argument(
            "--dry-run",
            action="store_true",
            help="Preview the changes without writing any data.",
        )
        parser.add_argument(
            "--active-users-only",
            action="store_true",
            help="Limit matching to active users only.",
        )
        parser.add_argument(
            "--include-inactive-owners",
            action="store_true",
            help="Include inactive process owners when matching process types.",
        )

    def handle(self, *args, **options):
        dry_run = options["dry_run"]
        include_inactive_users = not options["active_users_only"]
        include_inactive_owners = options["include_inactive_owners"]

        owners_qs = ProcessOwner.objects.prefetch_related("process_types", "responsible_users").order_by("name", "id")
        if not include_inactive_owners:
            owners_qs = owners_qs.filter(is_active=True)

        summary = {
            "owners_considered": owners_qs.count(),
            "owner_links_created": 0,
            "owner_links_existing": 0,
            "owners_without_name_matches": 0,
            "unresolved_name_parts": 0,
        }
        planned_link_rows: list[str] = []
        unresolved_name_rows: list[str] = []

        def apply_backfill():
            for owner in owners_qs:
                matched_users, unresolved_names = find_users_for_owner_name(
                    owner_name=owner.name,
                    include_inactive=include_inactive_users,
                )

                if not matched_users:
                    summary["owners_without_name_matches"] += 1

                if unresolved_names:
                    summary["unresolved_name_parts"] += len(unresolved_names)
                    unresolved_name_rows.append(f"{owner.name} -> [{', '.join(unresolved_names)}]")

                process_type_ids = set(owner.process_types.values_list("id", flat=True))

                for user in matched_users:
                    NotificationServiceInstance.ensure_process_types_enabled_for_user(
                        user=user,
                        process_type_ids=process_type_ids,
                    )
                    if owner.responsible_users.filter(id=user.id).exists():
                        summary["owner_links_existing"] += 1
                        continue

                    process_type_names = ", ".join(owner.process_types.values_list("name", flat=True)) or "No process types"
                    planned_link_rows.append(f"{owner.name} -> {user.email} ({process_type_names})")
                    summary["owner_links_created"] += 1
                    if not dry_run:
                        owner.responsible_users.add(user)

        if dry_run:
            apply_backfill()
        else:
            with transaction.atomic():
                apply_backfill()

        mode_label = "DRY RUN" if dry_run else "APPLIED"
        self.stdout.write(self.style.SUCCESS(f"Process owner user backfill: {mode_label}"))
        self.stdout.write(f"Owners considered: {summary['owners_considered']}")
        self.stdout.write(f"Owner links to create: {summary['owner_links_created']}")
        self.stdout.write(f"Owner links already present: {summary['owner_links_existing']}")
        self.stdout.write(f"Owners with no matched users: {summary['owners_without_name_matches']}")
        self.stdout.write(f"Unresolved name parts: {summary['unresolved_name_parts']}")

        self._write_section(
            title="Planned owner-user links",
            rows=planned_link_rows,
        )
        self._write_section(
            title="Unresolved owner name parts",
            rows=unresolved_name_rows,
            style=self.style.WARNING,
        )

    def _write_section(self, *, title: str, rows: list[str], style=None) -> None:
        if not rows:
            return
        format_line = style or (lambda value: value)
        self.stdout.write("")
        self.stdout.write(title)
        for row in rows:
            self.stdout.write(format_line(f" - {row}"))
