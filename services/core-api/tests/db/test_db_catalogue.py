"""Catalogue search against the real database (SCRUM-118): what is never shown."""

import pytest

SEATED_YOGA = "e1000000-0000-0000-0000-000000000001"  # tagged Sport and fitness only
GARDEN = "e1000000-0000-0000-0000-000000000002"  # consented and running
POTTERY_TASTER = "e1000000-0000-0000-0000-000000000011"  # provider hasn't consented
BEACH_WALK = "e1000000-0000-0000-0000-000000000012"  # archived in October


def search(api, headers, who: str) -> list[str]:
    """The ids a plain search (no filters) returns."""
    r = api.get("/activities/search", headers=headers(who))
    assert r.status_code == 200, r.text
    return [a["activity_id"] for a in r.json()]


@pytest.mark.parametrize("who", ["will", "cora"])
def test_search_leaves_out_archived_and_non_consented(api, headers, who):
    found = search(api, headers, who)
    assert GARDEN in found  # control: the search does return activities
    assert POTTERY_TASTER not in found
    assert BEACH_WALK not in found


@pytest.mark.parametrize("path", ["/activities", "/activities/search"])
def test_catalogue_rows_have_sessions_and_levels(api, headers, path):
    # SCRUM-129 fix 06: the list and the search both send what a catalogue row shows
    r = api.get(path, headers=headers("will"))
    assert r.status_code == 200, r.text
    garden = next(a for a in r.json() if a["activity_id"] == GARDEN)
    assert garden["sessions"], "the catalogue seed gives the garden working bee a session"
    for field in ("physical_demand", "sensory_load", "checked_at", "transport_options"):
        assert field in garden


# SCRUM-169: each word is only in one place for the garden working bee, never its name
@pytest.mark.parametrize(
    "q",
    [
        "volunteering",  # one of its tags
        "harvesting",  # its description
        "trust",  # its provider, Island Bay Community Garden Trust
    ],
)
def test_search_words_are_found_beyond_the_name(api, headers, q):
    r = api.get("/activities/search", params={"q": q}, headers=headers("will"))
    assert r.status_code == 200, r.text
    found = [a["activity_id"] for a in r.json()]
    assert GARDEN in found
    assert SEATED_YOGA not in found  # control: the words don't just match everything
