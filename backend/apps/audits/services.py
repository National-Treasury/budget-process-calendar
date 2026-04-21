from .models import AuditLog


def create_audit_log(user, action, obj, metadata=None):
    AuditLog.objects.create(
        action=action,
        entity_type=obj.__class__.__name__,
        entity_id=str(obj.pk),
        user=user if getattr(user, "is_authenticated", False) else None,
        metadata=metadata or {},
    )
