from apps.calendar_master.models import ProcessOwner


def get_effective_process_type_ids(user) -> set[int]:
    if not user or not getattr(user, "is_authenticated", False):
        return set()

    cached_ids = getattr(user, "_effective_assigned_process_type_ids", None)
    if cached_ids is not None:
        return set(cached_ids)

    assigned_ids = set(user.assigned_process_types.values_list("id", flat=True))
    linked_owner_type_ids = set(
        ProcessOwner.objects.filter(
            responsible_users=user,
            is_active=True,
        ).values_list("process_types__id", flat=True)
    )
    effective_ids = assigned_ids | {process_type_id for process_type_id in linked_owner_type_ids if process_type_id}
    user._effective_assigned_process_type_ids = set(effective_ids)
    return effective_ids
