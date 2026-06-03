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
            'style="display:inline-block;background:#8C1603;color:#ffffff;text-decoration:none;'
            'padding:10px 14px;border-radius:8px;font-weight:600;">'
            f"{escape(cta_label)}</a></p>"
            if cta_url
            else ""
        )
        return (
            '<!doctype html><html><body style="margin:0;background:#f3f0e6;color:#17231a;'
            'font-family:Arial,sans-serif;">'
            '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" '
            'style="max-width:680px;margin:0 auto;padding:24px;">'
            '<tr><td style="background:#07170c;border-radius:12px 12px 0 0;padding:14px 24px;'
            'color:#ffffff;font-weight:700;">National Treasury</td></tr>'
            '<tr><td style="background:#ffffff;border:1px solid #bed6b4;border-top:0;'
            'border-radius:0 0 12px 12px;padding:24px;">'
            f'<h1 style="margin:0 0 12px;font-size:20px;color:#17231a;">{escape(heading)}</h1>'
            f'<p style="margin:0 0 20px;color:#254a25;">{escape(intro)}</p>'
            f"{body_html}"
            f"{cta_html}"
            '<p style="margin:24px 0 0;font-size:12px;color:#64748b;border-top:1px solid #ddebd7;'
            'padding-top:12px;">Budget Process Calendar</p>'
            "</td></tr></table></body></html>"
        )

    def _render_notification_digest(self, context: dict) -> RenderedEmailTemplate:
        digest_label = str(context.get("digest_label", "Realtime")).strip() or "Realtime"
        reference_date = str(context.get("reference_date", ""))
        due_soon_events = list(context.get("due_soon_events", []))
        today_events = list(context.get("today_events", []))
        upcoming_events = list(context.get("upcoming_events", []))
        dashboard_url = str(context.get("dashboard_url", "")).strip()

        if not today_events and not upcoming_events:
            today_events = [event for event in due_soon_events if getattr(event, "reminder_days", 0) == 0]
            upcoming_events = [event for event in due_soon_events if getattr(event, "reminder_days", 0) > 0]

        total_processes = len(today_events) + len(upcoming_events)
        subject = f"{digest_label} budget calendar digest ({total_processes} processes)"

        text_lines = [f"{digest_label} digest for {reference_date}", ""]
        if today_events:
            text_lines.append("Today's Processes:")
            for event in today_events[:10]:
                text_lines.append(f"- {self._format_date(event.start_date)}: {event.title} ({event.process_owner.name})")
        if upcoming_events:
            if today_events:
                text_lines.append("")
            text_lines.append("Upcoming Processes:")
            for event in upcoming_events[:10]:
                text_lines.append(f"- {self._format_date(event.start_date)}: {event.title} ({event.process_owner.name})")
        if not today_events and not upcoming_events:
            text_lines.append("Upcoming Processes:")
            text_lines.append("- none")

        if dashboard_url:
            text_lines.append("")
            text_lines.append(f"Open dashboard: {dashboard_url}")

        body_sections: list[str] = []
        if today_events:
            body_sections.append('<h2 style="margin:0 0 8px;font-size:16px;">Today\'s Processes</h2>')
            body_sections.append(self._event_list_html(today_events))
        if upcoming_events:
            heading_margin = "20px" if today_events else "0"
            body_sections.append(f'<h2 style="margin:{heading_margin} 0 8px;font-size:16px;">Upcoming Processes</h2>')
            body_sections.append(self._event_list_html(upcoming_events))
        if not body_sections:
            body_sections.append('<h2 style="margin:0 0 8px;font-size:16px;">Upcoming Processes</h2>')
            body_sections.append(self._event_list_html([]))

        html = self._base_html(
            heading=f"{digest_label} budget calendar digest",
            intro=f"Date: {reference_date}",
            body_html="".join(body_sections),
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
        include_changed_by = bool(context.get("include_changed_by", True))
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
                old_value = str(item.get("old_value", "")) or "No previous value"
                new_value = str(item.get("new_value", "")) or "No new value"
                text_lines.append(f"- {field_label}")
                text_lines.append(f"  Previous value: {old_value}")
                text_lines.append(f"  New value: {new_value}")
        if include_changed_by and changed_by_email:
            text_lines.append(f"Changed by: {changed_by_email}")
        if dashboard_url:
            text_lines.extend(["", f"Open dashboard: {dashboard_url}"])

        body_rows = []
        if changed_fields:
            body_rows.append(f"<p style=\"margin:0 0 6px;\"><strong>Changed fields:</strong> {escape(', '.join(changed_fields))}</p>")
        if change_items:
            detail_lines = ['<div style="margin:8px 0 0;">']
            for item in change_items:
                field_label = str(item.get("field_label", item.get("field_name", "Field")))
                old_value = str(item.get("old_value", "")) or "No previous value"
                new_value = str(item.get("new_value", "")) or "No new value"
                detail_lines.append(
                    '<div style="margin:0 0 10px;padding:10px 12px;border:1px solid #ddebd7;'
                    'border-left:4px solid #8C1603;border-radius:8px;background:#f7f4ea;">'
                    f'<p style="margin:0 0 6px;font-weight:700;color:#17231a;">{escape(field_label)}</p>'
                    f'<p style="margin:0 0 4px;color:#334155;"><strong>Previous value:</strong> {escape(old_value)}</p>'
                    f'<p style="margin:0;color:#334155;"><strong>New value:</strong> {escape(new_value)}</p>'
                    "</div>"
                )
            detail_lines.append("</div>")
            body_rows.append('<p style="margin:12px 0 6px;"><strong>Detailed changes:</strong></p>')
            body_rows.append("".join(detail_lines))
        if include_changed_by and changed_by_email:
            body_rows.append(f"<p style=\"margin:0 0 6px;\"><strong>Changed by:</strong> {escape(changed_by_email)}</p>")

        html = self._base_html(
            heading=f"Significant update: {event_title}",
            intro="One or more important event fields were updated.",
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

    def _render_default_password(self, context: dict) -> RenderedEmailTemplate:
        login_url = str(context.get("login_url", "")).strip()
        recipient_email = str(context.get("recipient_email", "")).strip()
        default_password = str(context.get("default_password", "")).strip()
        requested_by = str(context.get("requested_by", "")).strip()

        subject = "Your Budget Process Calendar password"
        text_lines = [
            "Your Budget Process Calendar account is ready.",
            "",
            f"Email: {recipient_email}",
            f"Temporary password: {default_password}",
            "",
            "You will be asked to create a new password after signing in.",
        ]
        if requested_by:
            text_lines.append(f"Requested by: {requested_by}")
        if login_url:
            text_lines.extend(["", f"Sign in: {login_url}"])

        body_rows = [
            "<p style=\"margin:0 0 10px;\">Your account is ready.</p>",
            f"<p style=\"margin:0 0 6px;\"><strong>Email:</strong> {escape(recipient_email)}</p>",
            f"<p style=\"margin:0 0 10px;\"><strong>Temporary password:</strong> {escape(default_password)}</p>",
            "<p style=\"margin:0 0 10px;\">You will be asked to create a new password after signing in.</p>",
        ]
        if requested_by:
            body_rows.append(f"<p style=\"margin:0 0 6px;\"><strong>Requested by:</strong> {escape(requested_by)}</p>")

        html = self._base_html(
            heading="Your Budget Process Calendar password",
            intro="Use this temporary password to sign in.",
            body_html="".join(body_rows),
            cta_url=login_url or None,
            cta_label="Sign in",
        )
        return RenderedEmailTemplate(subject=subject, text="\n".join(text_lines), html=html)

    def _render_email_verification_code(self, context: dict) -> RenderedEmailTemplate:
        recipient_email = str(context.get("recipient_email", "")).strip()
        first_name = str(context.get("first_name", "")).strip()
        verification_code = str(context.get("verification_code", "")).strip()
        verify_url = str(context.get("verify_url", "")).strip()
        greeting_name = first_name or recipient_email or "there"

        subject = "Verify your Budget Process Calendar email"
        text_lines = [
            f"Hello {greeting_name},",
            "",
            "Use this verification code to complete your registration:",
            verification_code,
            "",
            "The code expires in 15 minutes.",
        ]
        if verify_url:
            text_lines.extend(["", f"Complete verification: {verify_url}"])

        body_rows = [
            f"<p style=\"margin:0 0 10px;\">Hello {escape(greeting_name)},</p>",
            "<p style=\"margin:0 0 10px;\">Use this verification code to complete your registration:</p>",
            f"<p style=\"margin:0 0 14px;font-size:28px;font-weight:700;letter-spacing:0.18em;\">{escape(verification_code)}</p>",
            "<p style=\"margin:0 0 10px;\">This code expires in 15 minutes.</p>",
        ]

        html = self._base_html(
            heading="Verify your email address",
            intro="Enter this code in the Budget Process Calendar verification screen.",
            body_html="".join(body_rows),
            cta_url=verify_url or None,
            cta_label="Verify email",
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

        rows: list[str] = ['<ul style="margin:0;padding-left:20px;color:#17231a;">']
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
        if template_type == "DEFAULT_PASSWORD":
            return self._render_default_password(context)
        if template_type == "EMAIL_VERIFICATION_CODE":
            return self._render_email_verification_code(context)
        return self._render_generic_alert(context)


EmailTemplateServiceInstance = EmailTemplateService()
