from __future__ import annotations

from dataclasses import dataclass
from datetime import date
from html import escape


@dataclass(frozen=True)
class RenderedEmailTemplate:
    subject: str
    text: str
    html: str


class EmailTemplateService:
    @staticmethod
    def _base_html(*, heading: str, intro: str, body_html: str, cta_url: str | None = None, cta_label: str = "Open dashboard") -> str:
        cta_html = (
            f'<p style="margin:20px 0 0;"><a href="{escape(cta_url)}" '
            'style="display:inline-block;background:#ea580c;color:#ffffff;text-decoration:none;'
            'padding:10px 14px;border-radius:8px;font-weight:600;">'
            f"{escape(cta_label)}</a></p>"
            if cta_url
            else ""
        )
        return (
            '<!doctype html><html><body style="margin:0;background:#f8fafc;color:#0f172a;'
            'font-family:Arial,sans-serif;">'
            '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" '
            'style="max-width:680px;margin:0 auto;padding:24px;">'
            '<tr><td style="background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;padding:24px;">'
            f'<h1 style="margin:0 0 12px;font-size:20px;">{escape(heading)}</h1>'
            f'<p style="margin:0 0 20px;color:#334155;">{escape(intro)}</p>'
            f"{body_html}"
            f"{cta_html}"
            '<p style="margin:24px 0 0;font-size:12px;color:#64748b;">Budget Process Calendar</p>'
            "</td></tr></table></body></html>"
        )

    def _render_notification_digest(self, context: dict) -> RenderedEmailTemplate:
        digest_label = str(context.get("digest_label", "Realtime")).strip() or "Realtime"
        reference_date = str(context.get("reference_date", ""))
        due_soon_events = list(context.get("due_soon_events", []))
        overdue_events = list(context.get("overdue_events", []))
        dashboard_url = str(context.get("dashboard_url", "")).strip()

        subject = f"{digest_label} budget calendar digest ({len(due_soon_events)} due soon, {len(overdue_events)} overdue)"

        text_lines = [f"{digest_label} digest for {reference_date}", ""]
        text_lines.append("Due soon events:")
        if due_soon_events:
            for event in due_soon_events[:10]:
                text_lines.append(f"- {self._format_date(event.start_date)}: {event.title} ({event.process_owner.name})")
        else:
            text_lines.append("- none")

        text_lines.append("")
        text_lines.append("Overdue events:")
        if overdue_events:
            for event in overdue_events[:10]:
                text_lines.append(f"- {self._format_date(event.start_date)}: {event.title} ({event.process_owner.name})")
        else:
            text_lines.append("- none")

        if dashboard_url:
            text_lines.append("")
            text_lines.append(f"Open dashboard: {dashboard_url}")

        due_items_html = self._event_list_html(due_soon_events)
        overdue_items_html = self._event_list_html(overdue_events)
        html = self._base_html(
            heading=f"{digest_label} budget calendar digest",
            intro=f"Date: {reference_date}",
            body_html=(
                '<h2 style="margin:0 0 8px;font-size:16px;">Due soon events</h2>'
                f"{due_items_html}"
                '<h2 style="margin:20px 0 8px;font-size:16px;">Overdue events</h2>'
                f"{overdue_items_html}"
            ),
            cta_url=dashboard_url or None,
            cta_label="Open dashboard",
        )

        return RenderedEmailTemplate(subject=subject, text="\n".join(text_lines), html=html)

    def _render_approval_status_update(self, context: dict) -> RenderedEmailTemplate:
        request_id = str(context.get("request_id", ""))
        status = str(context.get("status", "updated"))
        approval_type = str(context.get("approval_type", "approval"))
        related_label = str(context.get("related_label", ""))
        decision_notes = str(context.get("decision_notes", ""))
        approvals_url = str(context.get("approvals_url", "")).strip()

        subject = f"Approval request #{request_id} {status}".strip()

        text_lines = [
            f"Approval request #{request_id} update",
            "",
            f"Status: {status}",
            f"Type: {approval_type}",
        ]
        if related_label:
            text_lines.append(f"Item: {related_label}")
        if decision_notes:
            text_lines.extend(["", f"Decision notes: {decision_notes}"])
        if approvals_url:
            text_lines.extend(["", f"View approvals: {approvals_url}"])

        details_rows = [
            f"<p style=\"margin:0 0 6px;\"><strong>Status:</strong> {escape(status)}</p>",
            f"<p style=\"margin:0 0 6px;\"><strong>Type:</strong> {escape(approval_type)}</p>",
        ]
        if related_label:
            details_rows.append(f"<p style=\"margin:0 0 6px;\"><strong>Item:</strong> {escape(related_label)}</p>")
        if decision_notes:
            details_rows.append(f"<p style=\"margin:12px 0 0;\"><strong>Decision notes:</strong> {escape(decision_notes)}</p>")

        html = self._base_html(
            heading=f"Approval request #{request_id}",
            intro=f"Your approval request is now {status}.",
            body_html="".join(details_rows),
            cta_url=approvals_url or None,
            cta_label="View approvals",
        )
        return RenderedEmailTemplate(subject=subject, text="\n".join(text_lines), html=html)

    def _render_integration_status_alert(self, context: dict) -> RenderedEmailTemplate:
        provider = str(context.get("provider", "Integration"))
        action = str(context.get("action", "updated"))
        account_email = str(context.get("account_email", ""))
        message = str(context.get("message", "Your integration settings were updated."))
        integrations_url = str(context.get("integrations_url", "")).strip()

        subject = f"{provider} integration {action}".strip()
        text_lines = [
            f"{provider} integration update",
            "",
            f"Action: {action}",
            f"Message: {message}",
        ]
        if account_email:
            text_lines.append(f"Connected account: {account_email}")
        if integrations_url:
            text_lines.extend(["", f"Manage integrations: {integrations_url}"])

        body_rows = [
            f"<p style=\"margin:0 0 6px;\"><strong>Action:</strong> {escape(action)}</p>",
            f"<p style=\"margin:0 0 6px;\"><strong>Message:</strong> {escape(message)}</p>",
        ]
        if account_email:
            body_rows.append(f"<p style=\"margin:0 0 6px;\"><strong>Connected account:</strong> {escape(account_email)}</p>")

        html = self._base_html(
            heading=f"{provider} integration update",
            intro=f"Action recorded: {action}",
            body_html="".join(body_rows),
            cta_url=integrations_url or None,
            cta_label="Manage integrations",
        )
        return RenderedEmailTemplate(subject=subject, text="\n".join(text_lines), html=html)

    def _render_event_change_alert(self, context: dict) -> RenderedEmailTemplate:
        event_title = str(context.get("event_title", "Event"))
        changed_fields = [str(item) for item in context.get("changed_fields", [])]
        change_items = list(context.get("change_items", []))
        changed_by_email = str(context.get("changed_by_email", ""))
        dashboard_url = str(context.get("dashboard_url", "")).strip()

        subject = f"Significant update: {event_title}"
        text_lines = [f"Significant event update: {event_title}", ""]
        if changed_fields:
            text_lines.append(f"Changed fields: {', '.join(changed_fields)}")
        if change_items:
            text_lines.append("")
            text_lines.append("Detailed changes:")
            for item in change_items:
                field_label = str(item.get("field_label", item.get("field_name", "Field")))
                old_value = str(item.get("old_value", "")) or "—"
                new_value = str(item.get("new_value", "")) or "—"
                text_lines.append(f"- {field_label}: {old_value} -> {new_value}")
        if changed_by_email:
            text_lines.append(f"Changed by: {changed_by_email}")
        if dashboard_url:
            text_lines.extend(["", f"Open dashboard: {dashboard_url}"])

        body_rows = []
        if changed_fields:
            body_rows.append(f"<p style=\"margin:0 0 6px;\"><strong>Changed fields:</strong> {escape(', '.join(changed_fields))}</p>")
        if change_items:
            detail_lines = ['<ul style="margin:8px 0 0;padding-left:20px;color:#1e293b;">']
            for item in change_items:
                field_label = str(item.get("field_label", item.get("field_name", "Field")))
                old_value = str(item.get("old_value", "")) or "—"
                new_value = str(item.get("new_value", "")) or "—"
                detail_lines.append(
                    "<li style=\"margin:0 0 6px;\">"
                    f"{escape(field_label)}: <strong>{escape(old_value)}</strong> &rarr; <strong>{escape(new_value)}</strong>"
                    "</li>"
                )
            detail_lines.append("</ul>")
            body_rows.append('<p style="margin:12px 0 6px;"><strong>Detailed changes:</strong></p>')
            body_rows.append("".join(detail_lines))
        if changed_by_email:
            body_rows.append(f"<p style=\"margin:0 0 6px;\"><strong>Changed by:</strong> {escape(changed_by_email)}</p>")

        html = self._base_html(
            heading=f"Significant update: {event_title}",
            intro="One or more important event fields were updated.",
            body_html="".join(body_rows),
            cta_url=dashboard_url or None,
            cta_label="Open dashboard",
        )
        return RenderedEmailTemplate(subject=subject, text="\n".join(text_lines), html=html)

    def _render_critical_reminder_alert(self, context: dict) -> RenderedEmailTemplate:
        event_title = str(context.get("event_title", "Event"))
        event_start_date = str(context.get("event_start_date", ""))
        process_owner_name = str(context.get("process_owner_name", ""))
        process_type_name = str(context.get("process_type_name", ""))
        reminder_kind = str(context.get("reminder_kind", "due_soon"))
        reference_date = str(context.get("reference_date", ""))
        dashboard_url = str(context.get("dashboard_url", "")).strip()

        kind_label = "overdue" if reminder_kind == "overdue" else "due soon"
        subject = f"Critical reminder: {event_title} ({kind_label})"

        text_lines = [
            f"Critical reminder for: {event_title}",
            "",
            f"Status: {kind_label}",
        ]
        if event_start_date:
            text_lines.append(f"Event date: {event_start_date}")
        if process_owner_name:
            text_lines.append(f"Process owner: {process_owner_name}")
        if process_type_name:
            text_lines.append(f"Process type: {process_type_name}")
        if reference_date:
            text_lines.append(f"Reference date: {reference_date}")
        if dashboard_url:
            text_lines.extend(["", f"Open dashboard: {dashboard_url}"])

        body_rows = [
            f"<p style=\"margin:0 0 6px;\"><strong>Status:</strong> {escape(kind_label)}</p>",
        ]
        if event_start_date:
            body_rows.append(f"<p style=\"margin:0 0 6px;\"><strong>Event date:</strong> {escape(event_start_date)}</p>")
        if process_owner_name:
            body_rows.append(f"<p style=\"margin:0 0 6px;\"><strong>Process owner:</strong> {escape(process_owner_name)}</p>")
        if process_type_name:
            body_rows.append(f"<p style=\"margin:0 0 6px;\"><strong>Process type:</strong> {escape(process_type_name)}</p>")
        if reference_date:
            body_rows.append(f"<p style=\"margin:0 0 6px;\"><strong>Reference date:</strong> {escape(reference_date)}</p>")

        html = self._base_html(
            heading=f"Critical reminder: {event_title}",
            intro=f"This event is marked as {kind_label}.",
            body_html="".join(body_rows),
            cta_url=dashboard_url or None,
            cta_label="Open dashboard",
        )
        return RenderedEmailTemplate(subject=subject, text="\n".join(text_lines), html=html)

    def _render_generic_alert(self, context: dict) -> RenderedEmailTemplate:
        headline = str(context.get("headline", "Budget calendar alert"))
        message = str(context.get("message", "There is an update in your budget process calendar."))
        dashboard_url = str(context.get("dashboard_url", "")).strip()

        text_lines = [headline, "", message]
        if dashboard_url:
            text_lines.extend(["", f"Open dashboard: {dashboard_url}"])

        html = self._base_html(
            heading=headline,
            intro=message,
            body_html="",
            cta_url=dashboard_url or None,
            cta_label="Open dashboard",
        )
        return RenderedEmailTemplate(subject="Budget calendar alert", text="\n".join(text_lines), html=html)

    def _render_user_invite(self, context: dict) -> RenderedEmailTemplate:
        invite_link = str(context.get("invite_link", "")).strip()
        invited_by = str(context.get("invited_by", "")).strip()
        invitee_email = str(context.get("invitee_email", "")).strip()

        subject = "You have been invited to Budget Process Calendar"
        text_lines = [
            "You have been invited to Budget Process Calendar.",
            "",
            "Authentication: Windows network sign-in.",
            "You must be connected to the organization network to continue.",
        ]
        if invited_by:
            text_lines.append(f"Invited by: {invited_by}")
        if invitee_email:
            text_lines.append(f"Account: {invitee_email}")
        if invite_link:
            text_lines.extend(["", f"Open invitation: {invite_link}"])

        body_rows = [
            "<p style=\"margin:0 0 10px;\">You were added as a user in Budget Process Calendar.</p>",
            "<p style=\"margin:0 0 10px;\">Authentication is handled through Windows network sign-in.</p>",
            "<p style=\"margin:0 0 10px;\">Please connect to the organization network before opening the link.</p>",
        ]
        if invited_by:
            body_rows.append(f"<p style=\"margin:0 0 6px;\"><strong>Invited by:</strong> {escape(invited_by)}</p>")
        if invitee_email:
            body_rows.append(f"<p style=\"margin:0 0 6px;\"><strong>Account:</strong> {escape(invitee_email)}</p>")

        html = self._base_html(
            heading="You're invited to Budget Process Calendar",
            intro="Use your Windows network account to access the platform.",
            body_html="".join(body_rows),
            cta_url=invite_link or None,
            cta_label="Open invitation",
        )
        return RenderedEmailTemplate(subject=subject, text="\n".join(text_lines), html=html)

    @staticmethod
    def _format_date(value) -> str:
        if isinstance(value, date):
            return value.isoformat()
        return str(value)

    def _event_list_html(self, events: list) -> str:
        if not events:
            return '<p style="margin:0;color:#64748b;">None</p>'

        rows: list[str] = ['<ul style="margin:0;padding-left:20px;color:#1e293b;">']
        for event in events[:10]:
            rows.append(
                "<li style=\"margin:0 0 6px;\">"
                f"{escape(self._format_date(event.start_date))}: "
                f"{escape(str(event.title))} ({escape(str(event.process_owner.name))})"
                "</li>"
            )
        rows.append("</ul>")
        return "".join(rows)

    def render(self, *, template_type: str, context: dict) -> RenderedEmailTemplate:
        if template_type == "NOTIFICATION_DIGEST":
            return self._render_notification_digest(context)
        if template_type == "APPROVAL_STATUS_UPDATE":
            return self._render_approval_status_update(context)
        if template_type == "INTEGRATION_STATUS_ALERT":
            return self._render_integration_status_alert(context)
        if template_type == "EVENT_CHANGE_ALERT":
            return self._render_event_change_alert(context)
        if template_type == "CRITICAL_REMINDER_ALERT":
            return self._render_critical_reminder_alert(context)
        if template_type == "USER_INVITE":
            return self._render_user_invite(context)
        return self._render_generic_alert(context)


EmailTemplateServiceInstance = EmailTemplateService()
