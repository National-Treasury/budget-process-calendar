from __future__ import annotations

from difflib import SequenceMatcher

from apps.accounts.models import User


def normalize_owner_user_name(value: str) -> str:
    return " ".join(str(value or "").replace("\n", " ").split()).strip()


def split_owner_name_into_user_names(owner_name: str) -> list[str]:
    normalized = normalize_owner_user_name(owner_name)
    if not normalized:
        return []
    return [part for part in (normalize_owner_user_name(part) for part in normalized.split("/")) if part]


def _name_tokens(value: str) -> list[str]:
    return [token for token in normalize_owner_user_name(value).lower().split(" ") if token]


def _similarity(left: str, right: str) -> float:
    return SequenceMatcher(None, normalize_owner_user_name(left).lower(), normalize_owner_user_name(right).lower()).ratio()


def find_users_for_owner_name(*, owner_name: str, include_inactive: bool = False) -> tuple[list[User], list[str]]:
    name_parts = split_owner_name_into_user_names(owner_name)
    if not name_parts:
        return [], []

    users_qs = User.objects.all()
    if not include_inactive:
        users_qs = users_qs.filter(is_active=True)

    users = [user for user in users_qs if normalize_owner_user_name(user.get_full_name())]
    users_by_full_name = {
        normalize_owner_user_name(user.get_full_name()).lower(): user
        for user in users
    }
    users_by_first_name: dict[str, list[User]] = {}
    for user in users:
        first_name = normalize_owner_user_name(user.first_name).lower()
        if first_name:
            users_by_first_name.setdefault(first_name, []).append(user)

    matched_users: list[User] = []
    unresolved_names: list[str] = []
    seen_user_ids: set[int] = set()

    for name_part in name_parts:
        normalized_name_part = normalize_owner_user_name(name_part)
        lowered_name_part = normalized_name_part.lower()

        matched_user = users_by_full_name.get(lowered_name_part)

        if matched_user is None:
            target_tokens = _name_tokens(normalized_name_part)
            exact_token_matches = []
            for user in users:
                full_name = normalize_owner_user_name(user.get_full_name())
                full_name_tokens = _name_tokens(full_name)
                if target_tokens and all(token in full_name_tokens for token in target_tokens):
                    exact_token_matches.append(user)
            if len(exact_token_matches) == 1:
                matched_user = exact_token_matches[0]

        if matched_user is None:
            target_tokens = _name_tokens(normalized_name_part)
            if target_tokens:
                first_name_matches = users_by_first_name.get(target_tokens[0], [])
                if len(first_name_matches) == 1:
                    matched_user = first_name_matches[0]

        if matched_user is None:
            fuzzy_matches = []
            for user in users:
                full_name = normalize_owner_user_name(user.get_full_name())
                score = _similarity(normalized_name_part, full_name)
                if score >= 0.9:
                    fuzzy_matches.append((score, user))
            fuzzy_matches.sort(key=lambda item: item[0], reverse=True)
            if len(fuzzy_matches) == 1:
                matched_user = fuzzy_matches[0][1]
            elif len(fuzzy_matches) > 1 and fuzzy_matches[0][0] > fuzzy_matches[1][0]:
                matched_user = fuzzy_matches[0][1]

        if matched_user is None:
            unresolved_names.append(name_part)
            continue
        if matched_user.id in seen_user_ids:
            continue
        seen_user_ids.add(matched_user.id)
        matched_users.append(matched_user)

    return matched_users, unresolved_names
