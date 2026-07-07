import re

from django.db.models import Q

from apps.calendar_master.models import ProcessOwner, ProcessType


def _normalize_spaces(value: str) -> str:
    return " ".join(str(value or "").split()).strip()


def _process_admin_owner_name_candidates(user) -> set[str]:
    candidates: set[str] = set()

    full_name = _normalize_spaces(f"{getattr(user, 'first_name', '')} {getattr(user, 'last_name', '')}")
    if full_name:
        candidates.add(full_name)

    email = str(getattr(user, "email", "") or "").strip().lower()
    local_part = email.split("@", 1)[0]
    if local_part:
        local_part_name = _normalize_spaces(re.sub(r"[._-]+", " ", local_part))
        if local_part_name:
            candidates.add(local_part_name)

    return candidates


def get_effective_process_type_ids(user) -> set[int]:
    if not user or not getattr(user, "is_authenticated", False):
        return set()

    cached_ids = getattr(user, "_effective_assigned_process_type_ids", None)
    if cached_ids is not None:
        return set(cached_ids)

    assigned_ids = set(user.assigned_process_types.values_list("id", flat=True))
    if getattr(user, "role", "") != "PROCESS_ADMIN":
        user._effective_assigned_process_type_ids = set(assigned_ids)
        return assigned_ids

    owner_name_candidates = _process_admin_owner_name_candidates(user)
    if not owner_name_candidates:
        user._effective_assigned_process_type_ids = set(assigned_ids)
        return assigned_ids

    owner_filter = Q()
    for owner_name in owner_name_candidates:
        owner_filter |= Q(name__iexact=owner_name)

    inferred_ids: set[int] = set()
    matching_owners = ProcessOwner.objects.filter(owner_filter).prefetch_related("process_types")
    for process_owner in matching_owners:
        inferred_ids.update(process_owner.process_types.values_list("id", flat=True))

    missing_ids = inferred_ids - assigned_ids
    if missing_ids:
        user.assigned_process_types.add(*ProcessType.objects.filter(id__in=missing_ids))
        assigned_ids.update(missing_ids)
        prefetched_cache = getattr(user, "_prefetched_objects_cache", None)
        if prefetched_cache is not None:
            prefetched_cache.pop("assigned_process_types", None)

    effective_ids = assigned_ids | inferred_ids
    user._effective_assigned_process_type_ids = set(effective_ids)
    return effective_ids
